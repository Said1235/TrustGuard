import { describe, expect, it } from "vitest";
import fixtures from "./fixtures/pycanon.json";
import { buildEvidenceLayout, canonicalJson, deriveClassification, findFirstCodePointIndex, sha256Hex, verifyRecordIntegrity } from "@/lib/reviewguard/evidence";
import type { Finding, ReviewRecord } from "@/lib/reviewguard/types";

const toFindings = (fs: any[]): Finding[] =>
  fs.map((f) => ({ reasonCode: f.reason_code, startOffset: f.start_offset, endOffset: f.end_offset, quote: f.quote }));

const recordFrom = (fx: any, over: Partial<ReviewRecord> = {}): ReviewRecord => ({
  found: true, key: "0xAbC:n1", owner: "0xAbC", nonce: "n1", subject: "Auriculares", text: fx.text,
  sourceSha256: fx.source_sha256, policyVersion: "RG-POLICY-1", state: "EVALUATED", assessmentState: "ASSESSABLE",
  classification: fx.classification, findings: toFindings(fx.findings), resultHash: fx.result_hash, notice: "n", ...over,
});

describe("hash and canonical JSON are byte-identical to the contract (Python vectors)", () => {
  for (const fx of fixtures) {
    it(`sha256 + canonical json + result_hash: ${fx.name}`, () => {
      expect(sha256Hex(fx.text)).toBe(fx.source_sha256);
      const canon = {
        assessment_state: "ASSESSABLE",
        findings: fx.findings,
        source_sha256: fx.source_sha256,
        policy_version: "RG-POLICY-1",
      };
      expect(canonicalJson(canon)).toBe(fx.canonical_json);
      expect(sha256Hex(canonicalJson(canon))).toBe(fx.result_hash);
    });
    it(`integrity report is fully ok: ${fx.name}`, () => {
      expect(verifyRecordIntegrity(recordFrom(fx))).toMatchObject({ sourceHash: true, resultHash: true, classification: true, evidence: true, ok: true });
    });
  }
});

describe("integrity detects tampering (never reports ok on altered data)", () => {
  const fx = fixtures[1];
  it("altered text", () => expect(verifyRecordIntegrity(recordFrom(fx, { text: fx.text + "!" })).ok).toBe(false));
  it("altered quote", () => {
    const r = recordFrom(fx);
    r.findings[0] = { ...r.findings[0], quote: "otra cosa distinta" };
    expect(verifyRecordIntegrity(r).evidence).toBe(false);
  });
  it("altered offsets", () => {
    const r = recordFrom(fx);
    r.findings[0] = { ...r.findings[0], startOffset: r.findings[0].startOffset + 1, endOffset: r.findings[0].endOffset + 1 };
    expect(verifyRecordIntegrity(r).ok).toBe(false);
  });
  it("altered result hash", () => expect(verifyRecordIntegrity(recordFrom(fx, { resultHash: "0".repeat(64) })).resultHash).toBe(false));
  it("wrong classification", () => expect(verifyRecordIntegrity(recordFrom(fx, { classification: "NO_CLEAR_SIGNAL" })).classification).toBe(false));
  it("non-first-occurrence offset is rejected (canonical rule)", () => {
    const text = "aaaa bbbb aaaa bbbb";
    const r = recordFrom({ text, source_sha256: sha256Hex(text), classification: "SUSPICIOUS_INDICATORS", result_hash: "x", findings: [] }, {
      findings: [{ reasonCode: "SPAM_LIKE_CONTENT", startOffset: 10, endOffset: 19, quote: "aaaa bbbb" }],
    });
    expect(verifyRecordIntegrity(r).evidence).toBe(false);
  });
  it("a SUBMITTED record only verifies the source hash", () => {
    const r = recordFrom(fx, { state: "SUBMITTED", assessmentState: "", classification: "", findings: [], resultHash: "" });
    expect(verifyRecordIntegrity(r)).toEqual({ sourceHash: true, resultHash: null, classification: null, evidence: null, ok: true });
  });
});

describe("code-point offsets (Python) vs UTF-16 (JS)", () => {
  it("finds first occurrence in code points after astral characters", () => {
    expect(findFirstCodePointIndex("😀😀 hola", "hola")).toBe(3);
    expect("😀😀 hola".indexOf("hola")).toBe(5); // the UTF-16 index that would be WRONG for the contract
  });
  it("layout highlights the exact quote when emoji precede it", () => {
    const fx = fixtures[2];
    const { segments, unverified } = buildEvidenceLayout(fx.text, toFindings(fx.findings));
    expect(unverified).toEqual([]);
    expect(segments.map((s) => s.text).join("")).toBe(fx.text);
    const marked = segments.filter((s) => s.covers.length).map((s) => s.text);
    expect(marked).toEqual(["buy buy buy buy", "also this 𝒳 text"]);
  });
  it("handles overlapping findings without losing or duplicating text", () => {
    const fx = fixtures[3];
    const { segments } = buildEvidenceLayout(fx.text, toFindings(fx.findings));
    expect(segments.map((s) => s.text).join("")).toBe(fx.text);
    expect(segments.some((s) => s.covers.length === 2)).toBe(true);
  });
  it("flags findings that do not match the text instead of highlighting them", () => {
    const { segments, unverified } = buildEvidenceLayout("hola mundo cruel", [
      { reasonCode: "SPAM_LIKE_CONTENT", startOffset: 0, endOffset: 9, quote: "adios mundo" },
      { reasonCode: "SPAM_LIKE_CONTENT", startOffset: 5, endOffset: 500, quote: "mundo" },
    ]);
    expect(unverified).toEqual([0, 1]);
    expect(segments).toHaveLength(1);
    expect(segments[0].covers).toEqual([]);
  });
});

describe("classification derivation (mirrors the contract)", () => {
  it.each([
    ["INSUFFICIENT", 0, "INSUFFICIENT_CONTEXT"],
    ["ASSESSABLE", 0, "NO_CLEAR_SIGNAL"],
    ["ASSESSABLE", 2, "SUSPICIOUS_INDICATORS"],
  ])("%s with %i findings -> %s", (s, n, expected) => expect(deriveClassification(s, n)).toBe(expected));
});
