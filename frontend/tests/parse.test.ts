import { describe, expect, it } from "vitest";
import { parsePolicy, parseReviewResult, ParseError } from "@/lib/reviewguard/parse";

const base = {
  found: true, key: "0xAbC:n1", owner: "0xAbC", nonce: "n1", subject: "S", text: "hola", source_sha256: "a".repeat(64),
  policy_version: "RG-POLICY-1", state: "SUBMITTED", assessment_state: "", classification: "", findings: [], result_hash: "", notice: "N",
};

describe("parseReviewResult", () => {
  it("parses a submitted record", () => {
    const r = parseReviewResult(base);
    expect(r.found && r.state).toBe("SUBMITTED");
  });
  it("parses not-found without inventing fields", () => {
    expect(parseReviewResult({ found: false, key: "k", notice: "n" })).toEqual({ found: false, key: "k", notice: "n" });
  });
  it("accepts Map input (jsonSafeReturn disabled) and maps snake_case findings", () => {
    const m = new Map<string, unknown>(Object.entries({ ...base, state: "EVALUATED", assessment_state: "ASSESSABLE", classification: "SUSPICIOUS_INDICATORS", result_hash: "b".repeat(64),
      findings: [new Map(Object.entries({ reason_code: "SPAM_LIKE_CONTENT", start_offset: 1, end_offset: 3, quote: "ol" }))] }));
    const r = parseReviewResult(m);
    expect(r.found && r.findings[0]).toEqual({ reasonCode: "SPAM_LIKE_CONTENT", startOffset: 1, endOffset: 3, quote: "ol" });
  });
  it.each([
    ["not an object", 5],
    ["missing notice", { ...base, notice: undefined }],
    ["unknown state", { ...base, state: "WEIRD" }],
    ["unknown classification", { ...base, classification: "FAKE" }],
    ["findings not a list", { ...base, findings: "x" }],
    ["offset as string (unsafe bigint)", { ...base, findings: [{ reason_code: "SPAM_LIKE_CONTENT", start_offset: "9007199254740993", end_offset: 3, quote: "q" }] }],
    ["null text", { ...base, text: null }],
  ])("rejects: %s", (_n, raw) => expect(() => parseReviewResult(raw)).toThrow(ParseError));
});

describe("parsePolicy", () => {
  const pol = { policy_version: "RG-POLICY-1", reason_codes: ["A"], classifications: ["B"], max_review_chars: 2000, max_review_bytes: 4000,
    max_subject_chars: 120, max_nonce_chars: 64, max_findings: 4, min_quote_chars: 8, max_quote_chars: 200, notice: "n" };
  it("parses", () => expect(parsePolicy(pol).maxReviewBytes).toBe(4000));
  it("rejects a missing number", () => expect(() => parsePolicy({ ...pol, max_findings: undefined })).toThrow(ParseError));
});
