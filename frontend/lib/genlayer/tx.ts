import { isSuccessful } from "genlayer-js";
import { executionResultNumberToName, transactionResultNumberToName, transactionsStatusNumberToName } from "genlayer-js/types";
import type { GenLayerTransaction } from "genlayer-js/types";
import { extractContractError, type ContractErrorInfo } from "../reviewguard/errors";

/**
 * Application-level reading of a GenLayer transaction.
 * Rule from the official docs: a transaction succeeded ONLY if status is ACCEPTED or FINALIZED
 * AND the execution result is FINISHED_WITH_RETURN (SDK helper `isSuccessful`).
 * ACCEPTED is provisional (can still be appealed/recomputed); FINALIZED is durable.
 */
export type TxPhaseKind =
  | "unavailable"
  | "queued"
  | "processing"
  | "appeal"
  | "leader_timeout"
  | "accepted_ok"
  | "finalized_ok"
  | "failed_execution"
  | "consensus_rejected"
  | "undetermined"
  | "canceled"
  | "unknown";

export interface TxPhase {
  kind: TxPhaseKind;
  success: boolean;
  /** durable: status FINALIZED */
  final: boolean;
  /** no further status change is expected for this attempt (polling can stop) */
  terminal: boolean;
  statusName?: string;
  executionResultName?: string;
  resultName?: string;
  detail?: ContractErrorInfo | null;
}

const PROCESSING = new Set(["UNINITIALIZED", "PENDING", "PROPOSING", "COMMITTING", "REVEALING", "LEADER_REVEALING"]);
const QUEUED = new Set(["UNINITIALIZED", "PENDING"]);
const APPEAL = new Set(["APPEAL_REVEALING", "APPEAL_COMMITTING"]);
const TIMEOUT = new Set(["LEADER_TIMEOUT", "VALIDATORS_TIMEOUT"]);
const REJECT_EXEC = new Set(["NONDET_DISAGREE", "DETERMINISTIC_VIOLATION", "TIMEOUT"]);
const REJECT_RESULT = new Set(["MAJORITY_DISAGREE", "NO_MAJORITY", "DETERMINISTIC_VIOLATION", "MAJORITY_TIMEOUT"]);

type Tx = Partial<GenLayerTransaction>;

function statusNameOf(tx: Tx): string | undefined {
  if (tx.statusName) return String(tx.statusName);
  if (typeof tx.status === "string") return tx.status;
  if (tx.status !== undefined) return (transactionsStatusNumberToName as Record<string, string>)[String(tx.status)];
  return undefined;
}
function execNameOf(tx: Tx): string | undefined {
  if (tx.txExecutionResultName) return String(tx.txExecutionResultName);
  if (tx.txExecutionResult !== undefined) return (executionResultNumberToName as Record<string, string>)[String(tx.txExecutionResult)];
  return undefined;
}
function resultNameOf(tx: Tx): string | undefined {
  if (tx.resultName) return String(tx.resultName);
  if (tx.result !== undefined) return (transactionResultNumberToName as Record<string, string>)[String(tx.result)];
  return undefined;
}

/** Looks for "[EXPECTED] CODE" / "[LLM_ERROR] CODE" in the leader receipts of a failed transaction. */
export function extractFailureDetail(tx: Tx): ContractErrorInfo | null {
  const receipts = tx.consensus_data?.leader_receipt ?? [];
  for (const r of receipts) {
    const found = extractContractError(r?.error, r?.result, r);
    if (found) return found;
  }
  return extractContractError(tx.data);
}

export function classifyTransaction(tx: Tx | null | undefined): TxPhase {
  if (!tx) return { kind: "unavailable", success: false, final: false, terminal: false };
  const statusName = statusNameOf(tx);
  const executionResultName = execNameOf(tx);
  const resultName = resultNameOf(tx);
  const base = { statusName, executionResultName, resultName };

  if (!statusName) return { kind: "unknown", success: false, final: false, terminal: false, ...base };
  if (PROCESSING.has(statusName)) {
    return { kind: QUEUED.has(statusName) ? "queued" : "processing", success: false, final: false, terminal: false, ...base };
  }
  if (APPEAL.has(statusName)) return { kind: "appeal", success: false, final: false, terminal: false, ...base };
  if (TIMEOUT.has(statusName)) return { kind: "leader_timeout", success: false, final: false, terminal: false, ...base };
  if (statusName === "CANCELED") return { kind: "canceled", success: false, final: false, terminal: true, ...base };
  if (statusName === "UNDETERMINED") return { kind: "undetermined", success: false, final: false, terminal: true, ...base };

  if (statusName === "ACCEPTED" || statusName === "FINALIZED") {
    const final = statusName === "FINALIZED";
    if (isSuccessful(tx as GenLayerTransaction)) {
      return { kind: final ? "finalized_ok" : "accepted_ok", success: true, final, terminal: final, ...base };
    }
    if (!executionResultName) {
      // decided, but the execution result is not available yet: do not guess either way
      return { kind: "unknown", success: false, final, terminal: false, ...base };
    }
    const rejected = REJECT_EXEC.has(executionResultName) || (resultName !== undefined && REJECT_RESULT.has(resultName));
    return {
      kind: rejected ? "consensus_rejected" : "failed_execution",
      success: false,
      final,
      terminal: true,
      detail: extractFailureDetail(tx),
      ...base,
    };
  }
  return { kind: "unknown", success: false, final: false, terminal: false, ...base };
}

export const PHASE_LABEL: Record<TxPhaseKind, string> = {
  unavailable: "Status unavailable",
  queued: "Queued",
  processing: "Consensus in progress",
  appeal: "Appeal in progress",
  leader_timeout: "Timed out; the protocol may rotate the leader",
  accepted_ok: "Accepted, awaiting finalization",
  finalized_ok: "Finalized successfully",
  failed_execution: "Execution failed",
  consensus_rejected: "Consensus rejected",
  undetermined: "No consensus (undetermined)",
  canceled: "Canceled",
  unknown: "Unknown status",
};
