import { TransactionHashVariant } from "genlayer-js/types";
import type { GenLayerTransaction } from "genlayer-js/types";
import { getAddress, isAddress } from "viem";
import { CONTRACT_ADDRESS } from "../config";
import type { GenLayerReadClient } from "../genlayer/clients";
import { parsePolicy, parseReviewResult } from "./parse";
import type { Policy, ReviewReadResult, Snapshot } from "./types";

/** Only the four public methods that exist in ReviewGuard.py are used: submit_review, evaluate_review, get_review, get_policy. */
const VARIANT: Record<Snapshot, TransactionHashVariant> = {
  final: TransactionHashVariant.LATEST_FINAL,
  nonfinal: TransactionHashVariant.LATEST_NONFINAL,
};

export class RecordMismatchError extends Error {
  constructor() {
    super("The contract returned a different record than the one requested.");
    this.name = "RecordMismatchError";
  }
}

export function normalizeOwner(owner: string): `0x${string}` {
  if (!isAddress(owner, { strict: false })) throw new Error("Invalid owner address.");
  return getAddress(owner);
}

/** get_review(owner, nonce) at an explicit snapshot. Never falls back to the other snapshot silently. */
export async function readReview(
  client: GenLayerReadClient,
  ownerInput: string,
  nonce: string,
  snapshot: Snapshot,
): Promise<ReviewReadResult> {
  const owner = normalizeOwner(ownerInput);
  const raw = await client.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_review",
    args: [owner, nonce],
    transactionHashVariant: VARIANT[snapshot],
  });
  const parsed = parseReviewResult(raw);
  if (parsed.found) {
    // exact identity: what comes back must be the (owner, nonce) we asked for
    if (parsed.owner.toLowerCase() !== owner.toLowerCase() || parsed.nonce !== nonce || parsed.key.toLowerCase() !== `${owner}:${nonce}`.toLowerCase()) {
      throw new RecordMismatchError();
    }
  }
  return parsed;
}

export async function readPolicy(client: GenLayerReadClient, snapshot: Snapshot = "nonfinal"): Promise<Policy> {
  const raw = await client.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_policy",
    args: [],
    transactionHashVariant: VARIANT[snapshot],
  });
  return parsePolicy(raw);
}

export async function fetchTransaction(client: GenLayerReadClient, hash: string): Promise<GenLayerTransaction> {
  return client.getTransaction({ hash: hash as never });
}
