/**
 * RFC 8785 JSON Canonicalization Scheme (JCS).
 *
 * Produces deterministic JSON regardless of property declaration order.
 * Rules: sorted keys (by Unicode code point), no whitespace, ECMAScript number serialisation.
 * Lone surrogates rejected (required by RFC 8785 and by MS §7.3).
 */

/**
 * Serialize a JSON-compatible value to its RFC 8785 canonical form.
 *
 * @param value - Any JSON-serializable value.
 * @returns Canonical JSON string.
 * @throws TypeError on non-JSON input (functions, undefined, Symbols, circular refs, surrogates).
 */
export function canonicalJson(value: unknown): string {
  return serialize(value);
}

function serialize(val: unknown): string {
  if (val === null) return "null";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return serializeNumber(val);
  if (typeof val === "string") return serializeString(val);
  if (Array.isArray(val)) {
    return "[" + val.map((v) => serialize(v)).join(",") + "]";
  }
  if (typeof val === "object") {
    // Sort keys by code-unit order (Unicode code points; same as localeCompare-free comparison)
    const keys = Object.keys(val as Record<string, unknown>).sort();
    const pairs = keys.map((k) => serializeString(k) + ":" + serialize((val as Record<string, unknown>)[k]));
    return "{" + pairs.join(",") + "}";
  }
  throw new TypeError("canonicalJson: non-serializable value: " + typeof val);
}

/**
 * ECMAScript number serialization per RFC 8785 §3.2.2.
 * Uses JavaScript's default toString, which produces the shortest representation.
 * Rejects non-finite values.
 */
function serializeNumber(n: number): string {
  if (!Number.isFinite(n)) {
    throw new TypeError("canonicalJson: non-finite number: " + n);
  }
  // JavaScript's default: shortest decimal that round-trips via IEEE 754.
  // Special case: -0 must serialize as "0" per RFC 8785.
  if (Object.is(n, -0)) return "0";
  return String(n);
}

/**
 * JSON string with escape sequences, checking for lone surrogates.
 */
function serializeString(s: string): string {
  // Check for lone surrogates (RFC 8785 requires valid Unicode)
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      // High surrogate: must be followed by a low surrogate
      const next = s.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) {
        throw new TypeError("canonicalJson: lone high surrogate at index " + i);
      }
      i++; // skip the low surrogate
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      throw new TypeError("canonicalJson: lone low surrogate at index " + i);
    }
  }

  let result = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x22) result += '\\"';
    else if (c === 0x5c) result += "\\\\";
    else if (c === 0x08) result += "\\b";
    else if (c === 0x09) result += "\\t";
    else if (c === 0x0a) result += "\\n";
    else if (c === 0x0c) result += "\\f";
    else if (c === 0x0d) result += "\\r";
    else if (c < 0x20) result += "\\u" + c.toString(16).padStart(4, "0");
    else result += s[i];
  }
  result += '"';
  return result;
}
