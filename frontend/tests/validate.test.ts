import { describe, expect, it } from "vitest";
import { byteCount, charCount, hasForbiddenChars, suggestNonce, validateSubmission } from "@/lib/reviewguard/validate";

const ok = { subject: "Aura X1 headphones", nonce: "rg-1", text: "Good sound, decent battery." };

describe("validateSubmission (mirror of the contract pre-checks)", () => {
  it("accepts a normal submission", () => expect(validateSubmission(ok)).toEqual({}));
  it("nonce: empty, too long, bad chars, dot", () => {
    expect(validateSubmission({ ...ok, nonce: "" }).nonce).toBeTruthy();
    expect(validateSubmission({ ...ok, nonce: "a".repeat(65) }).nonce).toBeTruthy();
    expect(validateSubmission({ ...ok, nonce: "a b" }).nonce).toBeTruthy();
    expect(validateSubmission({ ...ok, nonce: "a.b" }).nonce).toBeTruthy();
    expect(validateSubmission({ ...ok, nonce: "a".repeat(64) }).nonce).toBeUndefined();
    expect(validateSubmission({ ...ok, nonce: "Az09_-" }).nonce).toBeUndefined();
  });
  it("subject: bounds are in code points", () => {
    expect(validateSubmission({ ...ok, subject: "ab" }).subject).toBeTruthy();
    expect(validateSubmission({ ...ok, subject: "   " }).subject).toBeTruthy();
    expect(validateSubmission({ ...ok, subject: "😀".repeat(120) }).subject).toBeUndefined(); // 120 chars, 240 UTF-16 units
    expect(validateSubmission({ ...ok, subject: "😀".repeat(121) }).subject).toBeTruthy();
  });
  it("text: 2000 code points allowed, 2001 rejected, empty/blank rejected", () => {
    expect(validateSubmission({ ...ok, text: "a".repeat(2000) }).text).toBeUndefined();
    expect(validateSubmission({ ...ok, text: "a".repeat(2001) }).text).toBeTruthy();
    expect(validateSubmission({ ...ok, text: "" }).text).toBeTruthy();
    expect(validateSubmission({ ...ok, text: " \n\t " }).text).toBeTruthy();
  });
  it("text: byte limit applies even under the char limit", () => {
    const t = "€".repeat(1400); // 1400 chars, 4200 bytes
    expect(charCount(t)).toBe(1400);
    expect(byteCount(t)).toBe(4200);
    expect(validateSubmission({ ...ok, text: t }).text).toMatch(/bytes/);
  });
  it("text: allows \\n \\r \\t, rejects other controls / bidi / zero-width / tags / BOM / noncharacters", () => {
    expect(hasForbiddenChars("a\nb\r\tc", true)).toBe(false);
    for (const bad of ["\u0000", "\u0007", "\u007f", "\u0085", "\u202e", "\u2066", "\u200b", "\u2028", "\ufeff", "\u{e0041}", "\ufdd0", "\uffff"]) {
      expect(hasForbiddenChars("x" + bad + "y", true), JSON.stringify(bad)).toBe(true);
    }
    expect(hasForbiddenChars("👩‍💻 ZWJ ok \u200c", true)).toBe(false); // ZWJ/ZWNJ stay allowed, like the contract
  });
  it("subject: newlines are NOT allowed (only text may contain whitespace controls)", () => {
    expect(validateSubmission({ ...ok, subject: "linea\nuno" }).subject).toBeTruthy();
  });
  it("lone surrogates are rejected (TextEncoder would silently change them to U+FFFD)", () => {
    expect(validateSubmission({ ...ok, text: "hola \ud83d mundo" }).text).toBeTruthy();
  });
  it("suggested nonce is always valid and unique", () => {
    const a = suggestNonce();
    const b = suggestNonce();
    expect(a).not.toBe(b);
    expect(validateSubmission({ ...ok, nonce: a }).nonce).toBeUndefined();
  });
});
