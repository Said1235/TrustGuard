"use client";
import { useQuery } from "@tanstack/react-query";
import { getReadClient } from "../genlayer/clients";
import { fetchTransaction, readPolicy, readReview } from "../reviewguard/contract";
import { classifyTransaction, type TxPhase } from "../genlayer/tx";
import type { ReviewReadResult } from "../reviewguard/types";

export type FinalityBadge = "final" | "provisional" | "unverified" | "none";

/**
 * Two independent reads of the same record: the non-final snapshot (what is visible now) and the
 * final snapshot (durable). The badge only says "final" when BOTH agree on the record's state and result.
 */
export function useReview(owner: string | null, nonce: string | null, opts: { poll?: boolean } = {}) {
  const enabled = !!owner && !!nonce;
  const refetchInterval = opts.poll ? 4000 : false;
  const nonfinal = useQuery({
    queryKey: ["review", "nonfinal", owner?.toLowerCase(), nonce],
    queryFn: () => readReview(getReadClient(), owner!, nonce!, "nonfinal"),
    enabled,
    refetchInterval,
    staleTime: 2000,
    retry: 1,
  });
  const final = useQuery({
    queryKey: ["review", "final", owner?.toLowerCase(), nonce],
    queryFn: () => readReview(getReadClient(), owner!, nonce!, "final"),
    enabled,
    refetchInterval,
    staleTime: 2000,
    retry: 1,
  });
  return { nonfinal, final, badge: finalityBadge(nonfinal.data, final.data, !!final.error) };
}

export function finalityBadge(nonfinal: ReviewReadResult | undefined, final: ReviewReadResult | undefined, finalErrored: boolean): FinalityBadge {
  if (!nonfinal) return "none";
  if (!nonfinal.found) return "none";
  if (finalErrored || !final) return "unverified";
  if (!final.found) return "provisional";
  const same = final.state === nonfinal.state && final.resultHash === nonfinal.resultHash && final.sourceSha256 === nonfinal.sourceSha256;
  return same ? "final" : "provisional";
}

export function usePolicy() {
  return useQuery({
    queryKey: ["policy"],
    queryFn: () => readPolicy(getReadClient(), "nonfinal"),
    staleTime: 60_000,
    retry: 1,
  });
}

/** Tracks one exact transaction hash until it is terminal. Keeps the last known phase if a poll fails. */
export function useTx(hash: string | undefined) {
  return useQuery({
    queryKey: ["tx", hash],
    enabled: !!hash,
    queryFn: async (): Promise<{ phase: TxPhase; fetchedAt: number }> => {
      const tx = await fetchTransaction(getReadClient(), hash!);
      return { phase: classifyTransaction(tx), fetchedAt: Date.now() };
    },
    refetchInterval: (q) => {
      const phase = q.state.data?.phase;
      if (phase?.terminal) return false;
      if (phase?.kind === "accepted_ok") return 8000;
      return q.state.status === "error" ? 8000 : 3000;
    },
    retry: 2,
    staleTime: 0,
  });
}
