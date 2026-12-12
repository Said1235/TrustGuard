"use client";
import { useCallback, useRef, useState } from "react";
import { CONTRACT_ADDRESS } from "../config";
import { createWriteClient } from "../genlayer/clients";
import { estimateWriteFees, type FeeQuote } from "../genlayer/fees";
import { useWallet } from "../genlayer/WalletProvider";
import { classifyClientError, type ClientError } from "../reviewguard/errors";
import { ledger, type LedgerEntry, type LedgerKind } from "../storage/ledger";

export interface WriteParams {
  kind: LedgerKind;
  functionName: "submit_review" | "evaluate_review";
  args: string[];
  owner: string;
  nonce: string;
  subject?: string;
  textSha256?: string;
}

export type FlowStage = "idle" | "estimating" | "review" | "awaiting_wallet" | "submitted" | "failed";

/**
 * submit/evaluate pipeline:
 * prepare (guards + fee estimate) -> user reviews -> confirm -> intent persisted -> wallet -> hash persisted -> tracked elsewhere.
 * Nothing is sent automatically, and a timeout is never retried here.
 */
export function useWriteFlow() {
  const wallet = useWallet();
  const [stage, setStage] = useState<FlowStage>("idle");
  const [params, setParams] = useState<WriteParams | null>(null);
  const [quote, setQuote] = useState<FeeQuote | null>(null);
  const [quoteError, setQuoteError] = useState<ClientError | null>(null);
  const [error, setError] = useState<ClientError | null>(null);
  const [entry, setEntry] = useState<LedgerEntry | null>(null);
  /** synchronous lock: a double click must never reach the wallet twice */
  const sending = useRef(false);

  const reset = useCallback(() => {
    setStage("idle");
    setParams(null);
    setQuote(null);
    setQuoteError(null);
    setError(null);
    setEntry(null);
  }, []);

  const guard = useCallback(
    (p: WriteParams): ClientError | null => {
      if (wallet.status !== "connected" || !wallet.address) {
        return { kind: "unknown", message: "Connect your wallet to continue.", technical: "wallet not connected" };
      }
      if (!wallet.onStudio) {
        return { kind: "wrong_network", message: "Your wallet is not on GenLayer Studio (61999). Switch networks.", technical: `chain ${wallet.chainId}` };
      }
      if (wallet.address.toLowerCase() !== p.owner.toLowerCase()) {
        return { kind: "contract", message: "Only the record owner can perform this operation with their account.", technical: "owner != sender" };
      }
      const blocking = ledger.findBlocking(p.kind, p.owner, p.nonce);
      if (blocking) {
        return {
          kind: "unknown",
          message:
            blocking.stage === "submitted"
              ? "There is already an unresolved transaction for this operation. Wait for it to finish (or discard it if you know it is no longer in progress) before sending again."
              : "A previous request never confirmed whether it was sent. Check your wallet and the record's status before sending again, or discard it.",
          technical: `blocking ledger entry ${blocking.id} (${blocking.stage})`,
        };
      }
      return null;
    },
    [wallet.status, wallet.address, wallet.onStudio, wallet.chainId],
  );

  const prepare = useCallback(
    async (p: WriteParams) => {
      setParams(p);
      setError(null);
      setQuote(null);
      setQuoteError(null);
      const g = guard(p);
      if (g) {
        setError(g);
        setStage("failed");
        return;
      }
      setStage("estimating");
      try {
        const client = createWriteClient(wallet.address!);
        setQuote(await estimateWriteFees(client, { functionName: p.functionName, args: p.args, account: wallet.address! }));
      } catch (e) {
        // estimate unavailable: the user can still decide; the SDK will compute the deposit itself on Studio
        setQuoteError(classifyClientError(e));
      }
      setStage("review");
    },
    [guard, wallet.address],
  );

  const confirm = useCallback(async () => {
    if (!params || stage !== "review" || sending.current) return;
    sending.current = true;
    const g = guard(params);
    if (g) {
      sending.current = false;
      setError(g);
      setStage("failed");
      return;
    }
    setError(null);
    const intent = ledger.createIntent({ kind: params.kind, owner: params.owner, nonce: params.nonce, subject: params.subject, textSha256: params.textSha256 });
    setEntry(intent);
    setStage("awaiting_wallet");
    try {
      const client = createWriteClient(wallet.address!);
      const hash = (await client.writeContract({
        address: CONTRACT_ADDRESS,
        functionName: params.functionName,
        args: params.args,
        value: 0n,
        ...(quote ? { fees: quote.fees as never } : {}),
      })) as string;
      ledger.attachHash(intent.id, hash); // persisted synchronously, before anything else
      setEntry(ledger.getSnapshot().find((e) => e.id === intent.id) ?? intent);
      setStage("submitted");
    } catch (e) {
      const ce = classifyClientError(e);
      if (ce.kind === "user_rejected") {
        ledger.fail(intent.id, "rejected_in_wallet", ce.message, false);
      } else {
        // the wallet may have broadcast the tx even though the SDK threw before returning a hash
        const ambiguous = ce.kind === "timeout" || ce.kind === "network" || ce.kind === "unknown";
        ledger.fail(intent.id, "send_failed", ce.message, ambiguous);
      }
      setError(ce);
      setStage("failed");
    } finally {
      sending.current = false;
    }
  }, [params, stage, guard, wallet.address, quote]);

  return { stage, params, quote, quoteError, error, entry, prepare, confirm, reset };
}
