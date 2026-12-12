"use client";
import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { CONTRACT_ADDRESS, NETWORK } from "@/lib/config";
import { formatGen } from "@/lib/genlayer/fees";
import { shortAddress } from "@/lib/format";
import type { useWriteFlow } from "@/lib/hooks/useWriteFlow";

type Flow = ReturnType<typeof useWriteFlow>;

export function WriteDialog({ flow, title, what, children, confirmLabel }: { flow: Flow; title: string; what: string; children?: ReactNode; confirmLabel: string }) {
  const { stage, quote, quoteError, error } = flow;
  const open = stage === "estimating" || stage === "review" || stage === "awaiting_wallet" || stage === "failed";
  const busy = stage === "estimating" || stage === "awaiting_wallet";

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o && !busy) flow.reset(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92dvh] w-[min(34rem,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded border border-line bg-surface p-5">
          <Dialog.Title className="text-xl">{title}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">{what}</Dialog.Description>

          {stage !== "failed" && (
            <div className="mt-4 space-y-3 text-sm">
              {children}
              <dl className="grid grid-cols-[7rem_1fr] gap-y-1 border-t border-line pt-3">
                <dt className="text-muted">Contract</dt><dd className="mono">{shortAddress(CONTRACT_ADDRESS)}</dd>
                <dt className="text-muted">Network</dt><dd>{NETWORK.name} ({NETWORK.chainId})</dd>
                <dt className="text-muted">Value sent</dt><dd>0 GEN (the fee deposit is separate)</dd>
                <dt className="text-muted">Fees</dt>
                <dd>
                  {stage === "estimating" && <span className="pulse">Estimating…</span>}
                  {stage !== "estimating" && quote && (quote.charging
                    ? <>≈ <strong>{formatGen(quote.feeValue)}</strong> deposit</>
                    : <>Studio is not charging fees right now ({formatGen(quote.feeValue)})</>)}
                  {stage !== "estimating" && !quote && quoteError && <span className="text-warn">Unavailable</span>}
                </dd>
              </dl>
              {quote?.charging && (
                <p className="hint">This is an estimate with headroom, computed from the network's current caps, not a guaranteed cost. Whatever is not used is refunded when the transaction is finalized.</p>
              )}
              {!quote && quoteError && stage !== "estimating" && (
                <div className="note note-warn">
                  Could not estimate the cost: {quoteError.message} If you continue, the SDK will compute the deposit itself and your wallet will show the amount before you sign.
                  <details className="mt-1"><summary className="cursor-pointer text-xs">Technical details</summary><p className="mono">{quoteError.technical}</p></details>
                </div>
              )}
              {stage === "awaiting_wallet" && <div className="note note-info pulse">Confirm the request in your wallet. Do not close this window.</div>}
            </div>
          )}

          {stage === "failed" && error && (
            <div className="mt-4 space-y-2 text-sm">
              <div className="note note-bad" role="alert">{error.message}</div>
              {error.kind === "wrong_network" && <p className="hint">Use “Switch to GenLayer Studio” in the header.</p>}
              <details><summary className="cursor-pointer text-xs">Technical details</summary><p className="mono">{error.technical}</p></details>
            </div>
          )}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={flow.reset} disabled={busy}>{stage === "failed" ? "Close" : "Cancel"}</button>
            {stage !== "failed" && (
              <button type="button" className="btn btn-primary" onClick={flow.confirm} disabled={stage !== "review"}>
                {stage === "awaiting_wallet" ? "Waiting for wallet…" : quote || stage === "estimating" ? confirmLabel : `${confirmLabel} without an estimate`}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
