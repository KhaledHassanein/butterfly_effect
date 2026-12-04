/**
 * Small text and table helpers shared by the input checks.
 *
 * Why this exists: model files arrive from outside (a file chooser, a paste box), so their text
 * must be measured and screened without trusting it, and tables keyed by a model id must not be
 * fooled by ids such as "constructor" that every ordinary JavaScript object already answers to.
 */

/**
 * Create an empty lookup table with no inherited members.
 *
 * An ordinary `{}` answers `table["constructor"]` with a built-in function, which would be read
 * as a value for a variable legitimately called `constructor`. A table without a prototype
 * returns `undefined` for every key that was never stored.
 *
 * @returns An empty record safe to index with any model id.
 */
export function emptyTable<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

/**
 * Find the first lone surrogate in a string.
 *
 * A surrogate is half of a two-part UTF-16 character. A half on its own is not valid Unicode, so
 * it cannot be written as UTF-8 and RFC 8785 canonical JSON refuses it.
 *
 * @param text - Any string.
 * @returns Index of the first lone surrogate, or -1 when the string is well formed.
 */
export function loneSurrogateIndex(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      // A high surrogate must be followed by a low one. At the end of the string there is no
      // next unit (charCodeAt gives NaN), which is also a lone surrogate.
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : -1;
      if (next < 0xdc00 || next > 0xdfff) return i;
      i++;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      return i;
    }
  }
  return -1;
}

/**
 * Count the UTF-8 bytes a well-formed string occupies, without allocating a buffer.
 *
 * @param text - Any string. A lone surrogate is counted as 3 bytes (its replacement character).
 * @returns Number of bytes in the UTF-8 encoding.
 */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit < 0x80) bytes += 1;
    else if (unit < 0x800) bytes += 2;
    else if (unit >= 0xd800 && unit <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4; // a surrogate pair is one 4-byte character
        i++;
      } else {
        bytes += 3;
      }
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Find the first control character in a piece of display text.
 *
 * Control characters (U+0000 to U+001F and U+007F) have no visible form and can corrupt a table,
 * a CSV export or a terminal. Multi-line notes may keep tab and line breaks.
 *
 * @param text - The text to screen.
 * @param allowLineBreaks - True for multi-line fields: tab, line feed and carriage return pass.
 * @returns Index of the first forbidden character, or -1 when the text is clean.
 */
export function controlCharacterIndex(text: string, allowLineBreaks: boolean): number {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    // C0 controls, DEL, and the C1 block (U+0080 to U+009F, which includes the terminal escape
    // introducer U+009B); the line and paragraph separators are treated as line breaks.
    const lineSeparator = unit === 0x2028 || unit === 0x2029;
    if (unit > 0x1f && unit !== 0x7f && !(unit >= 0x80 && unit <= 0x9f) && !lineSeparator) continue;
    if (allowLineBreaks && lineSeparator) continue;
    if (allowLineBreaks && (unit === 0x09 || unit === 0x0a || unit === 0x0d)) continue;
    return i;
  }
  return -1;
}

/**
 * Compare two strings by UTF-16 code units (never by locale), so every sort in the core gives
 * the same order on every machine.
 *
 * @returns Negative, zero or positive, as `Array.prototype.sort` expects.
 */
export function codeUnitCompare(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Find a Unicode directional embedding, override or isolate control in a text.
 *
 * Why: U+202A to U+202E and U+2066 to U+2069 can make a label display in a different order from
 * the one stored ("Trojan Source" style spoofing). Ordinary right-to-left text (Arabic, Hebrew)
 * never needs them: its direction comes from the letters themselves. The plain marks U+200E,
 * U+200F and U+061C are harmless and stay allowed.
 *
 * @param text - Any string.
 * @returns Index of the first such character, or -1 when there is none.
 */
export function directionalControlIndex(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if ((unit >= 0x202a && unit <= 0x202e) || (unit >= 0x2066 && unit <= 0x2069)) return i;
  }
  return -1;
}
