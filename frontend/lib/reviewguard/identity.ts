import type { TxPhase } from "../genlayer/tx";
import type { ReviewReadResult } from "./types";

/**
 * Exact identity of a record is (owner, nonce). The nonce is chosen by the sender and the contract
 * refuses duplicates, so a record is tied to ONE submission without any list-diffing or "latest record"
 * guessing. These checks make sure a record found on-chain is never presented as the result of a
 * transaction that did not create/evaluate it.
 */
export type SubmitCheck =
  | "pending" // outcome unknown yet
  | "confirmed" // tx succeeded AND the stored text hash equals the hash of what this browser sent
  | "success_not_visible" // tx succeeded but the record is not readable yet
  | "success_but_different" // tx succeeded but the stored record has a different text hash
  | "failed" // tx failed and no record exists under that nonce
  | "failed_existing_same" // tx failed; a record with the same text hash already exists (earlier submission)
  | "failed_existing_other"; // tx failed; the nonce belongs to a DIFFERENT record: never show it as this tx's result

export function checkSubmit(entry: { textSha256?: string }, phase: TxPhase | undefined, record: ReviewReadResult | undefined): SubmitCheck {
  if (!phase) return "pending";
  if (phase.success) {
    if (!record) return "pending";
    if (!record.found) return "success_not_visible";
    return entry.textSha256 && record.sourceSha256 === entry.textSha256 ? "confirmed" : "success_but_different";
  }
  if (!phase.terminal) return "pending";
  if (!record) return "pending";
  if (!record.found) return "failed";
  return entry.textSha256 && record.sourceSha256 === entry.textSha256 ? "failed_existing_same" : "failed_existing_other";
}

export type EvaluateCheck =
  | "pending"
  | "confirmed" // tx succeeded AND the record reads as EVALUATED
  | "success_not_visible" // tx succeeded but the record still reads SUBMITTED / missing
  | "failed" // tx failed; record unchanged
  | "failed_but_evaluated"; // tx failed, record is EVALUATED anyway: NOT produced by this tx

export function checkEvaluate(phase: TxPhase | undefined, record: ReviewReadResult | undefined): EvaluateCheck {
  if (!phase) return "pending";
  if (phase.success) {
    if (!record) return "pending";
    return record.found && record.state === "EVALUATED" ? "confirmed" : "success_not_visible";
  }
  if (!phase.terminal) return "pending";
  if (!record) return "pending";
  return record.found && record.state === "EVALUATED" ? "failed_but_evaluated" : "failed";
}
