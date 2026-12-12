import { describe, expect, it } from "vitest";
import { classifyTransaction } from "@/lib/genlayer/tx";

const tx = (statusName?: string, exec?: string, extra: Record<string, unknown> = {}) =>
  ({ statusName, txExecutionResultName: exec, ...extra }) as any;

describe("classifyTransaction: success requires status ACCEPTED|FINALIZED AND FINISHED_WITH_RETURN", () => {
  it("null/undefined -> unavailable, never success", () => {
    expect(classifyTransaction(null)).toMatchObject({ kind: "unavailable", success: false, terminal: false });
    expect(classifyTransaction(undefined).success).toBe(false);
  });
  it.each([
    ["PENDING", "queued"], ["UNINITIALIZED", "queued"], ["PROPOSING", "processing"], ["COMMITTING", "processing"],
    ["REVEALING", "processing"], ["LEADER_REVEALING", "processing"], ["APPEAL_COMMITTING", "appeal"], ["APPEAL_REVEALING", "appeal"],
    ["LEADER_TIMEOUT", "leader_timeout"], ["VALIDATORS_TIMEOUT", "leader_timeout"],
  ])("%s -> %s (not success, not terminal)", (s, kind) => {
    expect(classifyTransaction(tx(s, "FINISHED_WITH_RETURN"))).toMatchObject({ kind, success: false, terminal: false });
  });
  it("ACCEPTED + FINISHED_WITH_RETURN -> accepted_ok: success but PROVISIONAL (not final, not terminal)", () => {
    expect(classifyTransaction(tx("ACCEPTED", "FINISHED_WITH_RETURN"))).toMatchObject({ kind: "accepted_ok", success: true, final: false, terminal: false });
  });
  it("FINALIZED + FINISHED_WITH_RETURN -> finalized_ok: final and terminal", () => {
    expect(classifyTransaction(tx("FINALIZED", "FINISHED_WITH_RETURN"))).toMatchObject({ kind: "finalized_ok", success: true, final: true, terminal: true });
  });
  it("ACCEPTED/FINALIZED + FINISHED_WITH_ERROR -> failed_execution, NEVER success", () => {
    for (const s of ["ACCEPTED", "FINALIZED"]) {
      expect(classifyTransaction(tx(s, "FINISHED_WITH_ERROR"))).toMatchObject({ kind: "failed_execution", success: false, terminal: true });
    }
  });
  it.each(["NONDET_DISAGREE", "DETERMINISTIC_VIOLATION", "TIMEOUT"])("execution %s -> consensus_rejected", (e) => {
    expect(classifyTransaction(tx("ACCEPTED", e))).toMatchObject({ kind: "consensus_rejected", success: false });
  });
  it("result MAJORITY_DISAGREE with finished execution is still not a success", () => {
    const p = classifyTransaction(tx("ACCEPTED", "FINISHED_WITH_ERROR", { resultName: "MAJORITY_DISAGREE" }));
    expect(p).toMatchObject({ kind: "consensus_rejected", success: false });
  });
  it("UNDETERMINED and CANCELED are terminal failures", () => {
    expect(classifyTransaction(tx("UNDETERMINED"))).toMatchObject({ kind: "undetermined", success: false, terminal: true });
    expect(classifyTransaction(tx("CANCELED"))).toMatchObject({ kind: "canceled", success: false, terminal: true });
  });
  it("decided but execution result missing -> unknown (no guessing), keeps polling", () => {
    expect(classifyTransaction(tx("ACCEPTED", undefined))).toMatchObject({ kind: "unknown", success: false, terminal: false });
  });
  it("NOT_VOTED execution on an accepted tx is not a success", () => {
    expect(classifyTransaction(tx("ACCEPTED", "NOT_VOTED")).success).toBe(false);
  });
  it("numeric status/result codes are mapped through the SDK tables", () => {
    const p = classifyTransaction({ status: 7, txExecutionResult: 1 } as any); // 7 = FINALIZED, 1 = FINISHED_WITH_RETURN
    expect(p).toMatchObject({ kind: "finalized_ok", success: true });
  });
  it("extracts the contract revert code from the leader receipt of a failed tx", () => {
    const p = classifyTransaction(tx("ACCEPTED", "FINISHED_WITH_ERROR", { consensus_data: { leader_receipt: [{ error: "UserError: [EXPECTED] NONCE_USED", result: "" }] } }));
    expect(p.detail).toEqual({ source: "EXPECTED", code: "NONCE_USED" });
  });
  it("extracts an LLM_ERROR code too", () => {
    const p = classifyTransaction(tx("ACCEPTED", "FINISHED_WITH_ERROR", { consensus_data: { leader_receipt: [{ error: null, result: "[LLM_ERROR] QUOTE_NOT_IN_SOURCE" }] } }));
    expect(p.detail).toEqual({ source: "LLM_ERROR", code: "QUOTE_NOT_IN_SOURCE" });
  });
});
