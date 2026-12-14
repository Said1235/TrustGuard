/** Error vocabulary: contract codes (from ReviewGuard.py / SPEC.md §8) and client/wallet/RPC failures. */

export const CONTRACT_ERRORS: Record<string, string> = {
  BAD_NONCE: "The nonce is not valid (1 to 64 characters of A-Z, a-z, 0-9, _ or -).",
  BAD_SUBJECT: "The subject is not valid (3 to 120 characters, no control or invisible characters).",
  TEXT_TOO_LONG: "The review exceeds the maximum number of characters.",
  TEXT_EMPTY: "The review is empty or only whitespace.",
  TEXT_BAD_ENCODING: "The review has an invalid text encoding.",
  TEXT_TOO_LARGE: "The review exceeds the maximum number of UTF-8 bytes.",
  TEXT_FORBIDDEN_CHARS: "The review contains disallowed control, bidirectional or invisible characters.",
  NONCE_USED: "That nonce already exists for your account. Nonces cannot be reused or overwritten.",
  BAD_OWNER: "The owner address is not valid.",
  NOT_OWNER: "Only the record owner can evaluate it.",
  NOT_FOUND: "No record exists for that owner and nonce.",
  RECORD_INCONSISTENT: "The contract detected that the stored record is inconsistent and refused to return it.",
  ALREADY_EVALUATED: "This record has already been evaluated; an evaluated record is immutable.",
  POLICY_UNSUPPORTED: "The record uses a policy version this contract no longer supports.",
  SOURCE_MISMATCH: "The stored text does not match its SHA-256 fingerprint.",
  EVALUATION_UNUSABLE: "The result agreed by consensus did not pass the contract's post-validation.",
};

export interface ContractErrorInfo {
  source: "EXPECTED" | "LLM_ERROR";
  code: string;
}

export function extractContractError(...inputs: unknown[]): ContractErrorInfo | null {
  for (const input of inputs) {
    const text = collectText(input);
    const m = /\[(EXPECTED|LLM_ERROR)\]\s*([A-Z][A-Z0-9_]*)/.exec(text);
    if (m) return { source: m[1] as "EXPECTED" | "LLM_ERROR", code: m[2] };
    const decoded = tryDecode(text);
    if (decoded) {
      const m2 = /\[(EXPECTED|LLM_ERROR)\]\s*([A-Z][A-Z0-9_]*)/.exec(decoded);
      if (m2) return { source: m2[1] as "EXPECTED" | "LLM_ERROR", code: m2[2] };
    }
  }
  return null;
}

export function describeContractError(info: ContractErrorInfo): string {
  if (info.source === "LLM_ERROR") {
    return `The leader validator did not produce a valid evaluation (${info.code}). Nothing was saved: the record is still SUBMITTED and you can evaluate it again.`;
  }
  return CONTRACT_ERRORS[info.code] ?? `The contract rejected the operation (${info.code}).`;
}

function tryDecode(s: string): string | null {
  try {
    const t = s.trim();
    if (/^0x[0-9a-fA-F]+$/.test(t) && t.length % 2 === 0) {
      const bytes = new Uint8Array(t.slice(2).match(/../g)!.map((h) => parseInt(h, 16)));
      return new TextDecoder().decode(bytes);
    }
    if (/^[A-Za-z0-9+/=]{8,}$/.test(t) && t.length % 4 === 0) return atob(t);
  } catch {
    /* not decodable */
  }
  return null;
}

/** Collects the readable strings of an error-like value (message chain, details, nested data). Bounded. */
export function collectText(err: unknown, depth = 0): string {
  if (err == null || depth > 4) return "";
  if (typeof err === "string") return err.slice(0, 4000);
  if (typeof err === "number" || typeof err === "bigint") return String(err);
  if (typeof err !== "object") return "";
  const o = err as Record<string, unknown>;
  const parts: string[] = [];
  for (const k of ["message", "shortMessage", "details", "reason", "error", "result", "data", "stderr"]) {
    const v = o[k];
    if (typeof v === "string") parts.push(v.slice(0, 2000));
    else if (v && typeof v === "object") parts.push(collectText(v, depth + 1));
  }
  if (o.cause) parts.push(collectText(o.cause, depth + 1));
  return parts.filter(Boolean).join(" | ").slice(0, 6000);
}

export type ClientErrorKind =
  | "user_rejected"
  | "wallet_pending"
  | "wrong_network"
  | "insufficient_funds"
  | "fees"
  | "timeout"
  | "network"
  | "contract"
  | "unknown";

export interface ClientError {
  kind: ClientErrorKind;
  /** user-facing, Spanish */
  message: string;
  /** developer diagnostics; never contains keys or secrets (we never handle them) */
  technical: string;
  contract?: ContractErrorInfo;
}

export function classifyClientError(err: unknown): ClientError {
  const technical = collectText(err) || String(err);
  const code = (err as { code?: unknown })?.code;
  const contract = extractContractError(err);

  if (code === 4001 || /user (rejected|denied)|rejected the request|denied transaction/i.test(technical)) {
    return { kind: "user_rejected", message: "You rejected the request in your wallet. No transaction was sent.", technical };
  }
  if (code === -32002 || /already pending|request.*pending/i.test(technical)) {
    return { kind: "wallet_pending", message: "Your wallet already has a pending request. Open it and confirm or reject it.", technical };
  }
  if (/wallet is on chain|chain mismatch|wrong network|unrecognized chain|4902/i.test(technical)) {
    return { kind: "wrong_network", message: "Your wallet is not on the GenLayer Studio network. Switch networks and try again.", technical };
  }
  if (/insufficient funds|exceeds the balance|insufficient balance/i.test(technical)) {
    return { kind: "insufficient_funds", message: "Insufficient GEN balance to cover the fee deposit.", technical };
  }
  const feeName = /(FeesDistributionMissing|FeeValueMustBeNonZero|InsufficientFees|MaxPriceExceeded|ExecutionBudgetExceeded|BudgetTooLow|RollupBudgetBelowFloor)/.exec(technical);
  if (feeName) {
    return { kind: "fees", message: `The network rejected the transaction fees (${feeName[1]}). Estimate again and retry.`, technical };
  }
  if (contract) return { kind: "contract", message: describeContractError(contract), technical, contract };
  if (/timeout|timed out|AbortError/i.test(technical)) {
    return { kind: "timeout", message: "The operation took too long to respond. Do not resend it without checking its status first.", technical };
  }
  if (/failed to fetch|fetch failed|networkerror|econn|enotfound|load failed|http request failed/i.test(technical)) {
    return { kind: "network", message: "Could not reach the GenLayer Studio RPC. Check your connection and try again.", technical };
  }
  return { kind: "unknown", message: "An unexpected error occurred.", technical };
}
