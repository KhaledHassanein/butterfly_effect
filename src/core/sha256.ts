/**
 * Synchronous, pure-TypeScript SHA-256 (FIPS 180-4).
 *
 * Does not use WebCrypto, node:crypto, Math.random, Date, or any external APIs.
 * Verified against FIPS 180-4 test vectors in tests/core/sha256.test.ts.
 *
 * Returns a hex string (64 lowercase hex characters).
 */

/** SHA-256 initial hash values H0–H7 (fractional parts of sqrt of primes 2..19). */
const H0 = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
] as const;

/** SHA-256 round constants K0–K63 (fractional parts of cube roots of primes 2..311). */
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
] as const;

/** Rotate right 32-bit integer. */
function rotr32(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

/**
 * Compute SHA-256 hash of a UTF-8 string.
 *
 * @param message - Input string (UTF-8 encoded).
 * @returns 64-character lowercase hex string.
 */
export function sha256Hex(message: string): string {
  const bytes = utf8Encode(message);
  return bytesToHex(sha256Bytes(bytes));
}

/**
 * Compute SHA-256 hash of a byte array.
 *
 * @param bytes - Input bytes.
 * @returns 32 bytes (256 bits) hash.
 */
export function sha256Bytes(bytes: Uint8Array): Uint8Array {
  // Pre-processing: padding
  const msgLen = bytes.length;
  const bitLen = msgLen * 8;

  // Length in bytes after padding: next multiple of 64 bytes, with at least 9 bytes padding
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[msgLen] = 0x80; // append 1 bit

  // Append original length as 64-bit big-endian (we only support 32-bit lengths here)
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, 0, false); // high 32 bits (always 0 for < 512 MB)
  view.setUint32(paddedLen - 4, bitLen >>> 0, false); // low 32 bits

  // Initial hash values (explicitly typed as number to prevent literal-type narrowing from H0)
  let h0: number = H0[0], h1: number = H0[1], h2: number = H0[2], h3: number = H0[3];
  let h4: number = H0[4], h5: number = H0[5], h6: number = H0[6], h7: number = H0[7];

  // Process each 512-bit (64-byte) block
  const w = new Uint32Array(64);
  for (let blk = 0; blk < paddedLen; blk += 64) {
    // Message schedule
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(blk + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    // Working variables
    let wa: number = h0, wb: number = h1, wc: number = h2, wd: number = h3;
    let we: number = h4, wf: number = h5, wg: number = h6, wh: number = h7;

    // 64 rounds
    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(we, 6) ^ rotr32(we, 11) ^ rotr32(we, 25);
      const ch = ((we & wf) ^ (~we & wg)) >>> 0;
      const temp1 = (wh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr32(wa, 2) ^ rotr32(wa, 13) ^ rotr32(wa, 22);
      const maj = ((wa & wb) ^ (wa & wc) ^ (wb & wc)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;
      wh = wg; wg = wf; wf = we;
      we = (wd + temp1) >>> 0;
      wd = wc; wc = wb; wb = wa;
      wa = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + wa) >>> 0; h1 = (h1 + wb) >>> 0;
    h2 = (h2 + wc) >>> 0; h3 = (h3 + wd) >>> 0;
    h4 = (h4 + we) >>> 0; h5 = (h5 + wf) >>> 0;
    h6 = (h6 + wg) >>> 0; h7 = (h7 + wh) >>> 0;
  }

  const result = new Uint8Array(32);
  const rv = new DataView(result.buffer);
  rv.setUint32(0, h0, false);  rv.setUint32(4, h1, false);
  rv.setUint32(8, h2, false);  rv.setUint32(12, h3, false);
  rv.setUint32(16, h4, false); rv.setUint32(20, h5, false);
  rv.setUint32(24, h6, false); rv.setUint32(28, h7, false);
  return result;
}

/** Convert bytes to lowercase hex. */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** UTF-8 encode a JavaScript string. */
function utf8Encode(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const cp = str.codePointAt(i)!;
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
      i++; // skip low surrogate of the pair
    }
  }
  return new Uint8Array(bytes);
}
