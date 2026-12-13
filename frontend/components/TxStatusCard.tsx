"use client";
import { useEffect } from "react";
import { txExplorerUrl } from "@/lib/config";
import { shortHash, timeAgo } from "@/lib/format";
import { useTx } from "@/lib/hooks/useReview";
import { PHASE_LABEL, type TxPhase, type TxPhaseKind } from "@/lib/genlayer/tx";
import { describeContractError } from "@/lib/reviewguard/errors";
import { ledger, type LedgerEntry } from "@/lib/storage/ledger";
import { CopyText } from "./CopyText";

const KIND_TITLE = { submit: "Registration", evaluate: "Evaluation" } as const;

type Tone = "ok" | "warn" | "bad" | "info";
const TONE: Record<TxPhaseKind, Tone> = {
  unavailable: "warn", queued: "info", processing: "info", appeal: "warn", leader_timeout: "warn",
  accepted_ok: "warn", finalized_ok: "ok", failed_execution: "bad", consensus_rejected: "bad",
  undetermined: "bad", canceled: "bad", unknown: "warn",
};

function explain(p: TxPhase, kind: LedgerEntry["kind"]): string {
  switch (p.kind) {
    case "queued": return "The transaction reached the network and is waiting its turn.";
    case "processing": return kind === "evaluate"
      ? "The leader and validators are running the model and voting. This can take several minutes."
      : "Validators are executing and voting on the transaction.";
    case "appeal": return "The result is being appealed or recomputed. It can still change.";
    case "leader_timeout": return "The leader or validators did not respond in time; the protocol may rotate the leader and retry.";
    case "accepted_ok": return "The result was accepted and execution finished without error, but it is still provisional: it can be appealed or recomputed until it is finalized.";
    case "finalized_ok": return "The transaction reached finality and execution finished successfully. The result is durable.";
    case "failed_execution": return p.detail
      ? describeContractError(p.detail)
      : "The transaction was processed, but the contract execution ended with an error. The change was not applied.";
    case "consensus_rejected": return "Validators did not accept the leader's result. The change was not applied.";
    case "undetermined": return "The network did not reach consensus on this transaction. The change was not applied; you can try again.";
    case "canceled": return "The transaction was canceled.";
    case "unavailable": return "The transaction status could not be queried. We keep trying; do not resend it.";
    default: return "The network does not report a clear status yet. We will keep checking.";
  }
}

export function TxStatusCard({ entry }: { entry: LedgerEntry }) {
  const q = useTx(entry.stage === "submitted" ? entry.txHash : undefined);
  const phase = q.data?.phase;

  useEffect(() => {
    if (phase?.terminal) ledger.setOutcome(entry.id, phase.kind);
  }, [phase?.terminal, phase?.kind, entry.id]);

  const title = KIND_TITLE[entry.kind];
  const discard = <button type="button" className="link-btn small" onClick={() => ledger.remove(entry.id)}>Discard</button>;
  const head = (right?: React.ReactNode) => (
    <div className="row-top"><strong>{title}</strong><span style={{ display: "flex", gap: ".75rem", alignItems: "baseline" }}>{right}</span></div>
  );

  if (entry.stage === "awaiting_wallet") {
    return (
      <article className="notice is-warn" aria-live="polite">
        {head(discard)}
        <p>Waiting for your confirmation in the wallet. If this screen was reloaded, no hash was saved: check your wallet and the record’s status before sending again.</p>
        <p className="hint">{timeAgo(entry.createdAt)}</p>
      </article>
    );
  }
  if (entry.stage === "rejected_in_wallet" || entry.stage === "send_failed") {
    return (
      <article className={`notice ${entry.ambiguous ? "is-warn" : "is-bad"}`}>
        <div className="row-top"><strong>{title}: not sent</strong>{discard}</div>
        <p>{entry.error}</p>
        {entry.ambiguous && <p>The wallet may have sent the transaction even though we never received its hash. Before retrying, check your wallet and the record: the contract rejects repeated nonces and duplicate evaluations.</p>}
        <p className="hint">{timeAgo(entry.updatedAt)}</p>
      </article>
    );
  }

  const tone: Tone = phase ? TONE[phase.kind] : "info";
  return (
    <article className={`notice is-${tone}`} aria-live="polite">
      {head(<>
        {phase && !phase.terminal && <span className="small working">checking…</span>}
        {phase?.terminal && discard}
      </>)}
      <p style={{ fontWeight: 700, marginTop: ".25rem" }}>{phase ? PHASE_LABEL[phase.kind] : q.isError ? PHASE_LABEL.unavailable : "Checking status…"}</p>
      <p>{phase ? explain(phase, entry.kind) : q.isError ? explain({ kind: "unavailable" } as TxPhase, entry.kind) : "Looking for the transaction on the network."}</p>
      {q.isError && phase && <p className="hint">The last status check failed; showing the last known status.</p>}
      {phase?.kind === "accepted_ok" && <p className="hint">We keep checking until the transaction is finalized.</p>}
      {phase && <p className="hint">Status {phase.statusName ?? "unknown"}, execution {phase.executionResultName ?? "unknown"}</p>}
      <p className="small" style={{ marginTop: ".5rem", display: "flex", flexWrap: "wrap", gap: ".25rem 1rem" }}>
        <span>Hash <CopyText value={entry.txHash!} display={shortHash(entry.txHash!)} label="transaction hash" /></span>
        <a href={txExplorerUrl(entry.txHash!)} target="_blank" rel="noopener noreferrer">Look up on the explorer</a>
      </p>
      {q.isError && <button type="button" className="btn btn-sm" style={{ marginTop: ".6rem" }} onClick={() => q.refetch()}>Retry status check</button>}
    </article>
  );
}
