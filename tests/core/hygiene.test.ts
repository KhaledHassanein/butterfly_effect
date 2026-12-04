/**
 * ST §1.6 source scan: src/core/ must not use dynamic evaluation, non-deterministic
 * globals, platform-specific modules, or domain vocabulary.
 *
 * Forbidden patterns (design §8):
 *   - eval, Function constructor
 *   - Math.random, Date, performance
 *   - crypto, node:  (native crypto / Node built-ins)
 *   - DOM / React / browser globals
 */

import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const CORE_DIR = join(process.cwd(), "src", "core");

function readSourceFiles(): { name: string; src: string }[] {
  return readdirSync(CORE_DIR)
    .filter((f) => f.endsWith(".ts"))
    .map((name) => ({ name, src: readFileSync(join(CORE_DIR, name), "utf8") }));
}

// Strip single-line and multi-line comments so comment text does not trigger.
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
}

describe("hygiene: src/core source scan", () => {
  let files: { name: string; code: string }[];

  beforeAll(() => {
    files = readSourceFiles().map(({ name, src }) => ({
      name,
      code: stripComments(src),
    }));
    expect(files.length).toBeGreaterThan(0);
  });

  it("no eval()", () => {
    for (const { name, code } of files) {
      // Allow 'evaluate' (our function name) but not bare eval(
      if (/\beval\s*\(/.test(code)) {
        throw new Error(`${name}: found eval(`);
      }
    }
  });

  it("no Function constructor", () => {
    for (const { code } of files) {
      expect(code).not.toMatch(/new\s+Function\s*\(/);
    }
  });

  it("no Math.random", () => {
    for (const { code } of files) {
      expect(code).not.toMatch(/Math\.random\s*\(/);
    }
  });

  it("no Date usage", () => {
    for (const { code } of files) {
      // new Date( or Date.now( or Date.parse(
      expect(code).not.toMatch(/\bDate\s*[.([]/);
    }
  });

  it("no performance usage", () => {
    for (const { code } of files) {
      expect(code).not.toMatch(/\bperformance\s*\./);
    }
  });

  it("no crypto / node: imports", () => {
    for (const { code } of files) {
      // Must not import or require native crypto or any node: built-in
      expect(code).not.toMatch(/from\s+['"]node:/);
      expect(code).not.toMatch(/require\s*\(\s*['"]node:/);
      expect(code).not.toMatch(/from\s+['"]crypto['"]/);
      expect(code).not.toMatch(/require\s*\(\s*['"]crypto['"]\s*\)/);
    }
  });

  it("no DOM or browser globals", () => {
    const domGlobals = ["window", "document", "localStorage", "sessionStorage", "fetch", "XMLHttpRequest"];
    for (const { code } of files) {
      for (const g of domGlobals) {
        expect(code).not.toMatch(new RegExp(`\\b${g}\\s*[.\\[(]`));
      }
    }
  });

  it("no React imports", () => {
    for (const { code } of files) {
      expect(code).not.toMatch(/from\s+['"]react['"]/i);
    }
  });
});
