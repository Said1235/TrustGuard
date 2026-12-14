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
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title className="h2">{title}</Dialog.Title>
          <Dialog.Description className="muted small" style={{ marginTop: ".4rem" }}>{what}</Dialog.Description>

          {stage !== "failed" && (
            <div className="stack small" style={{ marginTop: "1.25rem", ["--gap" as string]: ".9rem" }}>
              {children}
              <dl style={{ display: "grid", gridTemplateColumns: "6.5rem 1fr", gap: ".35rem .75rem", borderTop: "1px solid var(--rule)", paddingTop: ".9rem" }}>
                <dt className="muted">Contract</dt><dd className="mono">{shortAddress(CONTRACT_ADDRESS)}</dd>
                <dt className="muted">Network</dt><dd>{NETWORK.name}, chain {NETWORK.chainId}</dd>
                <dt className="muted">Value sent</dt><dd>0 GEN (the fee deposit is separate)</dd>
                <dt className="muted">Fees</dt>
                <dd>
                  {stage === "estimating" && <span className="working">Estimating…</span>}
                  {stage !== "estimating" && quote && (quote.charging
                    ? <>about <strong>{formatGen(quote.feeValue)}</strong> deposit</>
                    : <>Studio is not charging fees right now ({formatGen(quote.feeValue)})</>)}
                  {stage !== "estimating" && !quote && quoteError && <span style={{ color: "var(--warn)", fontWeight: 700 }}>Unavailable</span>}
                </dd>
              </dl>
              {quote?.charging && (
                <p className="hint">This is an estimate with headroom from the network’s current caps, not a guaranteed cost. Whatever is not used is refunded when the transaction is finalized.</p>
              )}
              {!quote && quoteError && stage !== "estimating" && (
                <div className="notice is-warn">
                  Could not estimate the cost: {quoteError.message} If you continue, the SDK will compute the deposit itself and your wallet will show the amount before you sign.
                  <details style={{ marginTop: ".4rem" }}><summary style={{ cursor: "pointer" }}>Technical details</summary><p className="mono">{quoteError.technical}</p></details>
                </div>
              )}
              {stage === "awaiting_wallet" && <div className="notice is-info working">Confirm the request in your wallet. Do not close this window.</div>}
            </div>
          )}

          {stage === "failed" && error && (
            <div className="stack small" style={{ marginTop: "1.25rem", ["--gap" as string]: ".75rem" }}>
              <div className="notice is-bad" role="alert">{error.message}</div>
              {error.kind === "wrong_network" && <p className="hint">Use “Switch to GenLayer Studio” in the header.</p>}
              <details><summary style={{ cursor: "pointer" }}>Technical details</summary><p className="mono">{error.technical}</p></details>
            </div>
          )}

          <div style={{ marginTop: "1.5rem", display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: ".6rem" }}>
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
