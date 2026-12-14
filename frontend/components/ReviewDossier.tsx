"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { shortAddress } from "@/lib/format";
import { useWallet } from "@/lib/genlayer/WalletProvider";
import { useLedgerEntries } from "@/lib/hooks/useLedger";
import { useReview, useTx } from "@/lib/hooks/useReview";
import { useWriteFlow } from "@/lib/hooks/useWriteFlow";
import { classifyClientError } from "@/lib/reviewguard/errors";
import { verifyRecordIntegrity } from "@/lib/reviewguard/evidence";
import { checkEvaluate, checkSubmit } from "@/lib/reviewguard/identity";
import { STATE_LABEL } from "@/lib/reviewguard/labels";
import type { ReviewRecord } from "@/lib/reviewguard/types";
import type { LedgerEntry } from "@/lib/storage/ledger";
import { FinalityChip, RecordExhibit } from "./RecordExhibit";
import { TxStatusCard } from "./TxStatusCard";
import { WriteDialog } from "./WriteDialog";

type ReadData = ReturnType<typeof useReview>["nonfinal"]["data"];

function SubmitNote({ entry, record }: { entry: LedgerEntry; record: ReadData }) {
  const tx = useTx(entry.txHash);
  const c = checkSubmit(entry, tx.data?.phase, record);
  const map: Partial<Record<typeof c, [string, string]>> = {
    confirmed: ["is-ok", "Review registered: the text stored on-chain matches the SHA-256 fingerprint of what you submitted from this browser."],
    success_not_visible: ["is-warn", "The transaction was accepted, but the record cannot be read yet. This will update on its own."],
    success_but_different: ["is-bad", "The transaction was accepted, but the stored record does NOT match the text you submitted. Do not trust it."],
    failed_existing_other: ["is-bad", "This transaction failed. The record that exists under this nonce is a different one: it was not created by this transaction."],
    failed_existing_same: ["is-warn", "This transaction failed, but a record with the same text already exists under this nonce (from an earlier submission)."],
  };
  const m = map[c];
  return m ? <p className={`notice ${m[0]}`}>{m[1]}</p> : null;
}

function EvaluateNote({ entry, record }: { entry: LedgerEntry; record: ReadData }) {
  const tx = useTx(entry.txHash);
  const c = checkEvaluate(tx.data?.phase, record);
  if (c === "failed_but_evaluated") return <p className="notice is-warn">This evaluation failed. The record shows as evaluated, but not because of this transaction.</p>;
  if (c === "success_not_visible") return <p className="notice is-warn">The evaluation was accepted, but the record does not read as evaluated yet. This will update on its own.</p>;
  return null;
}

export function ReviewDossier({ owner, nonce }: { owner: string; nonce: string }) {
  const wallet = useWallet();
  const entries = useLedgerEntries();
  const mine = useMemo(
    () => entries.filter((e) => e.owner.toLowerCase() === owner.toLowerCase() && e.nonce === nonce).sort((a, b) => b.createdAt - a.createdAt),
    [entries, owner, nonce],
  );
  const active = mine.some((e) => e.stage === "submitted" && !e.outcome);
  const { nonfinal, final, badge } = useReview(owner, nonce, { poll: active });
  const flow = useWriteFlow();

  // When the last in-flight tx settles, polling stops: take one final read of both snapshots so the
  // record and the finality badge reflect the settled state instead of a stale poll.
  const wasActive = useRef(false);
  useEffect(() => {
    if (wasActive.current && !active) {
      nonfinal.refetch();
      final.refetch();
    }
    wasActive.current = active;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const record: ReviewRecord | null = nonfinal.data?.found ? nonfinal.data : null;
  const integrity = useMemo(() => (record ? verifyRecordIntegrity(record) : null), [record]);
  const err = nonfinal.error ? classifyClientError(nonfinal.error) : null;
  const isOwner = wallet.address?.toLowerCase() === owner.toLowerCase();

  const evaluatePanel = record && record.state === "SUBMITTED" && (
    <section className="sheet pad" aria-labelledby="eval-h">
      <h2 id="eval-h" className="h3">Evaluate this review</h2>
      <p className="muted small measure" style={{ marginTop: ".4rem" }}>
        Validators run the model-based examination against the policy. It can take a few minutes and uses fees. An evaluated record can’t be changed.
      </p>
      {wallet.status !== "connected" ? (
        <button type="button" className="btn btn-primary" style={{ marginTop: "1rem" }} onClick={wallet.connect}>Connect wallet</button>
      ) : !isOwner ? (
        <p className="notice is-info small" style={{ marginTop: "1rem" }}>Only the owner ({shortAddress(owner)}) can evaluate this record. You are connected as {shortAddress(wallet.address!)}.</p>
      ) : (
        <button type="button" className="btn btn-primary" style={{ marginTop: "1rem" }} disabled={flow.stage !== "idle" && flow.stage !== "submitted"}
          onClick={() => flow.prepare({ kind: "evaluate", functionName: "evaluate_review", args: [record.owner, record.nonce], owner: record.owner, nonce: record.nonce })}>
          Evaluate review
        </button>
      )}
    </section>
  );

  return (
    <div className="wrap" style={{ paddingBottom: "2rem" }}>
      <header className="page-head">
        <Link href="/" className="small">Back to Examine</Link>
        <h1 className="h1" style={{ marginTop: ".75rem", overflowWrap: "anywhere" }}>{record ? record.subject : "Record"}</h1>
        <div className="meta">
          {record && <span className={`chip ${record.state === "EVALUATED" ? "chip-ok" : "chip-info"}`}>{STATE_LABEL[record.state]}</span>}
          <FinalityChip badge={badge} />
          <span>Owner <b className="mono" title={owner}>{shortAddress(owner)}</b></span>
          <span>Nonce <b className="mono">{nonce}</b></span>
          <button type="button" className="link-btn" onClick={() => { nonfinal.refetch(); final.refetch(); }} disabled={nonfinal.isFetching}>
            {nonfinal.isFetching ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {nonfinal.isLoading && (
        <div className="stack" style={{ ["--gap" as string]: ".75rem" }} aria-busy="true">
          <p className="working">Reading the contract…</p>
          <div className="skeleton" style={{ width: "60%" }} /><div className="skeleton" style={{ width: "85%" }} /><div className="skeleton" style={{ width: "40%" }} />
        </div>
      )}

      {err && (
        <div className="notice is-bad" role="alert">
          <strong>Could not read the record.</strong> {err.message}
          <details style={{ marginTop: ".4rem" }}><summary style={{ cursor: "pointer" }}>Technical details</summary><p className="mono">{err.technical}</p></details>
          <button type="button" className="btn btn-sm" style={{ marginTop: ".6rem" }} onClick={() => nonfinal.refetch()}>Retry</button>
        </div>
      )}

      {nonfinal.data && !nonfinal.data.found && (
        <div className="notice is-warn">
          <strong>No record exists (yet) for that owner and nonce.</strong>
          <p>{mine.some((e) => e.kind === "submit" && e.stage === "submitted" && !e.outcome)
            ? "Your registration transaction is still in progress; the record will appear once it is accepted."
            : "Check the address and the nonce. A record only exists if a registration transaction was accepted successfully."}</p>
        </div>
      )}

      {record && integrity && <RecordExhibit record={record} integrity={integrity} aside={evaluatePanel} />}

      {record && <p className="notice is-info small" style={{ marginTop: "2rem" }}>{record.notice}</p>}

      {mine.length > 0 && (
        <section aria-labelledby="tx-h" className="stack" style={{ marginTop: "2.5rem", ["--gap" as string]: ".9rem" }}>
          <h2 id="tx-h" className="h2">Transactions</h2>
          <p className="muted small">Each one is tied to its exact hash, saved in this browser when it was sent.</p>
          {mine.map((e) => (
            <div key={e.id} className="stack" style={{ ["--gap" as string]: ".5rem" }}>
              <TxStatusCard entry={e} />
              {e.stage === "submitted" && e.txHash && (e.kind === "submit"
                ? <SubmitNote entry={e} record={nonfinal.data} />
                : <EvaluateNote entry={e} record={nonfinal.data} />)}
            </div>
          ))}
        </section>
      )}

      <WriteDialog flow={flow} title="Evaluate review" what="Runs the evaluation on the contract. The record only changes if the transaction is accepted successfully." confirmLabel="Sign and evaluate">
        <p>Record <span className="mono">{nonce}</span> of <span className="mono">{shortAddress(owner)}</span>.</p>
      </WriteDialog>
    </div>
  );
}
