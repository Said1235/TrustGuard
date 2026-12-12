import { describe, expect, it } from "vitest";
import { checkEvaluate, checkSubmit } from "@/lib/reviewguard/identity";
import { classifyTransaction } from "@/lib/genlayer/tx";
import type { ReviewReadResult } from "@/lib/reviewguard/types";

const phase = (s: string, e?: string) => classifyTransaction({ statusName: s, txExecutionResultName: e } as any);
const rec = (sha: string, state: "SUBMITTED" | "EVALUATED" = "SUBMITTED"): ReviewReadResult => ({
  found: true, key: "k", owner: "o", nonce: "n", subject: "s", text: "t", sourceSha256: sha, policyVersion: "p", state,
  assessmentState: "", classification: "", findings: [], resultHash: "", notice: "",
});
const missing: ReviewReadResult = { found: false, key: "k", notice: "" };
const mine = { textSha256: "aaaa" };

describe("LOG/false-success: a record on-chain is never shown as the result of a tx that did not create it", () => {
  it("submit OK + same hash -> confirmed", () => expect(checkSubmit(mine, phase("ACCEPTED", "FINISHED_WITH_RETURN"), rec("aaaa"))).toBe("confirmed"));
  it("submit OK + different stored hash -> success_but_different", () => expect(checkSubmit(mine, phase("FINALIZED", "FINISHED_WITH_RETURN"), rec("bbbb"))).toBe("success_but_different"));
  it("submit OK but record not visible yet -> success_not_visible", () => expect(checkSubmit(mine, phase("ACCEPTED", "FINISHED_WITH_RETURN"), missing)).toBe("success_not_visible"));
  it("submit FAILED (NONCE_USED) + a record exists with another text -> failed_existing_other", () => {
    expect(checkSubmit(mine, phase("ACCEPTED", "FINISHED_WITH_ERROR"), rec("bbbb"))).toBe("failed_existing_other");
  });
  it("submit FAILED + record with same text -> failed_existing_same (not 'confirmed')", () => {
    expect(checkSubmit(mine, phase("ACCEPTED", "FINISHED_WITH_ERROR"), rec("aaaa"))).toBe("failed_existing_same");
  });
  it("submit FAILED + nothing stored -> failed", () => expect(checkSubmit(mine, phase("FINALIZED", "FINISHED_WITH_ERROR"), missing)).toBe("failed"));
  it("without an own text hash a matching record can never be 'confirmed'", () => expect(checkSubmit({}, phase("ACCEPTED", "FINISHED_WITH_RETURN"), rec("aaaa"))).toBe("success_but_different"));
  it("pending phases never confirm anything", () => {
    expect(checkSubmit(mine, undefined, rec("aaaa"))).toBe("pending");
    expect(checkSubmit(mine, phase("PROPOSING"), rec("aaaa"))).toBe("pending");
  });
  it("evaluate OK only counts when the record reads EVALUATED", () => {
    expect(checkEvaluate(phase("ACCEPTED", "FINISHED_WITH_RETURN"), rec("x", "EVALUATED"))).toBe("confirmed");
    expect(checkEvaluate(phase("ACCEPTED", "FINISHED_WITH_RETURN"), rec("x", "SUBMITTED"))).toBe("success_not_visible");
  });
  it("evaluate FAILED + record EVALUATED -> not attributed to this tx", () => {
    expect(checkEvaluate(phase("FINALIZED", "FINISHED_WITH_ERROR"), rec("x", "EVALUATED"))).toBe("failed_but_evaluated");
    expect(checkEvaluate(phase("FINALIZED", "FINISHED_WITH_ERROR"), rec("x", "SUBMITTED"))).toBe("failed");
  });
});
