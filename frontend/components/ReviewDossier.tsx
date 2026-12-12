"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { shortAddress } from "@/lib/format";
import { useWallet } from "@/lib/genlayer/WalletProvider";
import { useLedgerEntries } from "@/lib/hooks/useLedger";
import { useReview, useTx, type FinalityBadge } from "@/lib/hooks/useReview";
import { useWriteFlow } from "@/lib/hooks/useWriteFlow";
import { classifyClientError } from "@/lib/reviewguard/errors";
import { verifyRecordIntegrity } from "@/lib/reviewguard/evidence";
import { checkEvaluate, checkSubmit } from "@/lib/reviewguard/identity";
import { CLASSIFICATION_INFO, STATE_LABEL, reasonLabel } from "@/lib/reviewguard/labels";
import type { ReviewRecord } from "@/lib/reviewguard/types";
import type { LedgerEntry } from "@/lib/storage/ledger";
import { CopyText } from "./CopyText";
import { EvidenceText } from "./EvidenceText";
import { TxStatusCard } from "./TxStatusCard";
import { WriteDialog } from "./WriteDialog";

const BADGE: Record<FinalityBadge, { text: string; cls: string; title: string } | null> = {
  none: null,
  final: { text: "Finalized", cls: "pill-ok", title: "The finalized-state read matches the latest read." },
  provisional: { text: "Provisional", cls: "pill-warn", title: "Visible in the latest state, not yet in the finalized one. It can change." },
  unverified: { text: "Finality unverified", cls: "pill-muted", title: "The finalized state could not be read." },
};

function Check({ ok, label }: { ok: boolean | null; label: string }) {
  if (ok === null) return null;
  return (
    <li className={ok ? "text-ok" : "text-bad"}>
      <span aria-hidden>{ok ? "✓" : "✗"}</span> <span className="text-ink">{label}</span>
      <span className="sr-only">{ok ? " (correct)" : " (does not match)"}</span>
    </li>
  );
}

function SubmitNote({ entry, record }: { entry: LedgerEntry; record: ReturnType<typeof useReview>["nonfinal"]["data"] }) {
  const tx = useTx(entry.txHash);
  const c = checkSubmit(entry, tx.data?.phase, record);
  const map: Partial<Record<typeof c, [string, string]>> = {
    confirmed: ["note-ok", "Registration confirmed: the text stored on-chain matches the SHA-256 fingerprint of what you submitted from this browser."],
    success_not_visible: ["note-warn", "The transaction was accepted, but the record cannot be read yet. This will update on its own."],
    success_but_different: ["note-bad", "The transaction was accepted, but the stored record does NOT match the text you submitted. Do not trust it."],
    failed_existing_other: ["note-bad", "This transaction failed. The record that exists under this nonce is a different one: it was not created by this transaction."],
    failed_existing_same: ["note-warn", "This transaction failed, but a record with the same text already exists under this nonce (from an earlier submission)."],
  };
  const m = map[c];
  return m ? <p className={`note ${m[0]}`}>{m[1]}</p> : null;
}

function EvaluateNote({ entry, record }: { entry: LedgerEntry; record: ReturnType<typeof useReview>["nonfinal"]["data"] }) {
  const tx = useTx(entry.txHash);
  const c = checkEvaluate(tx.data?.phase, record);
  if (c === "failed_but_evaluated") return <p className="note note-warn">This evaluation failed. The record shows as evaluated, but not because of this transaction.</p>;
  if (c === "success_not_visible") return <p className="note note-warn">The evaluation was accepted, but the record does not read as evaluated yet. This will update on its own.</p>;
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
  // record and the Provisional/Finalizado badge reflect the settled state instead of a stale poll.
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
  const b = BADGE[badge];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm">← Back</Link>
        <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-2">
          <h1 className="text-3xl sm:text-4xl">{record ? record.subject : "Dossier"}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {record && <span className={`pill ${record.state === "EVALUATED" ? "pill-ok" : "pill-muted"}`}>{STATE_LABEL[record.state]}</span>}
            {b && <span className={`pill ${b.cls}`} title={b.title}>{b.text}</span>}
          </div>
        </div>
        <p className="mt-1 text-sm text-muted">
          Owner <span className="mono" title={owner}>{shortAddress(owner)}</span> · nonce <span className="mono">{nonce}</span>{" "}
          <button type="button" className="btn btn-quiet !min-h-0 !p-0 text-xs" onClick={() => { nonfinal.refetch(); final.refetch(); }} disabled={nonfinal.isFetching}>
            {nonfinal.isFetching ? "Refreshing…" : "Refresh"}
          </button>
        </p>
      </div>

      {nonfinal.isLoading && <p className="pulse">Reading the contract…</p>}

      {err && (
        <div className="note note-bad" role="alert">
          <strong>Could not read the record.</strong> {err.message}
          <details className="mt-1"><summary className="cursor-pointer text-xs">Technical details</summary><p className="mono">{err.technical}</p></details>
          <button type="button" className="btn mt-2 !min-h-0 !py-1" onClick={() => nonfinal.refetch()}>Retry</button>
        </div>
      )}

      {nonfinal.data && !nonfinal.data.found && (
        <div className="note note-warn">
          <strong>No record exists (yet) for that owner and nonce.</strong>
          <p>{mine.some((e) => e.kind === "submit" && e.stage === "submitted" && !e.outcome)
            ? "Your registration transaction is still in progress; the dossier will appear once it is accepted."
            : "Check the address and the nonce. A record only exists if a registration transaction was accepted successfully."}</p>
        </div>
      )}

      {record && integrity && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section aria-labelledby="specimen-h" className="rounded border border-line bg-surface p-5 sm:p-7">
            <h2 id="specimen-h" className="mb-4 text-sm text-muted">Examined text</h2>
            <EvidenceText text={record.text} findings={record.findings} />
          </section>

          <section aria-labelledby="verdict-h" className="space-y-5">
            <div>
              <h2 id="verdict-h" className="text-sm text-muted">Verdict</h2>
              {record.state === "EVALUATED" && record.classification ? (() => {
                const info = CLASSIFICATION_INFO[record.classification];
                return (
                  <div className="mt-1">
                    <p className={`text-2xl font-bold ${info?.tone === "ok" ? "text-ok" : info?.tone === "warn" ? "text-warn" : "text-ink"}`}>{info?.label ?? record.classification}</p>
                    <p className="text-sm text-muted">{info?.meaning}</p>
                  </div>
                );
              })() : (
                <p className="mt-1 text-lg font-bold">Not evaluated yet</p>
              )}
            </div>

            {record.state === "EVALUATED" && (
              <div>
                <h3 className="text-base">Findings ({record.findings.length})</h3>
                {record.findings.length === 0 ? (
                  <p className="text-sm text-muted">None. There are no quotes to show.</p>
                ) : (
                  <ol className="mt-2 space-y-3">
                    {record.findings.map((f, i) => (
                      <li key={i} className="border-l-2 border-line pl-3 text-sm">
                        <p><span className="fn !text-[.75rem] !align-baseline">{i + 1}</span> <strong>{reasonLabel(f.reasonCode)}</strong></p>
                        <blockquote className="specimen !text-base my-1">“{f.quote}”</blockquote>
                        <p className="hint">Characters {f.startOffset}–{f.endOffset} (Unicode code points)</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            <div>
              <h3 className="text-base">Verification in your browser</h3>
              <ul className="mt-1 space-y-0.5 text-sm">
                <Check ok={integrity.sourceHash} label="The text matches its SHA-256 fingerprint" />
                <Check ok={integrity.evidence} label="Each quote is the exact text at its position" />
                <Check ok={integrity.classification} label="The classification derives from the findings" />
                <Check ok={integrity.resultHash} label="The result hash reproduces" />
              </ul>
              {!integrity.ok && <p className="note note-bad mt-2">At least one check does not match. Treat this result with caution and review the contract on the explorer.</p>}
              <dl className="mt-3 space-y-1 text-xs">
                <div><dt className="inline text-muted">Text fingerprint: </dt><dd className="inline"><CopyText value={record.sourceSha256} display={`${record.sourceSha256.slice(0, 16)}…`} label="text fingerprint" /></dd></div>
                {record.resultHash && <div><dt className="inline text-muted">Result hash: </dt><dd className="inline"><CopyText value={record.resultHash} display={`${record.resultHash.slice(0, 16)}…`} label="result hash" /></dd></div>}
                <div><dt className="inline text-muted">Policy: </dt><dd className="inline mono">{record.policyVersion}</dd></div>
              </dl>
            </div>

            {record.state === "SUBMITTED" && (
              <div className="rounded border border-line bg-surface p-4 text-sm">
                <h3 className="text-base">Evaluate</h3>
                <p className="mt-1 text-muted">A leader validator runs a language model with the fixed policy and the other validators cross-check it. It can take several minutes and costs fees. Once evaluated, the review is immutable.</p>
                {wallet.status !== "connected" ? (
                  <button type="button" className="btn btn-primary mt-3" onClick={wallet.connect}>Connect wallet</button>
                ) : !isOwner ? (
                  <p className="note note-info mt-3">Only the owner ({shortAddress(owner)}) can evaluate this record. You are connected as {shortAddress(wallet.address!)}.</p>
                ) : (
                  <button type="button" className="btn btn-primary mt-3" disabled={flow.stage !== "idle" && flow.stage !== "submitted"}
                    onClick={() => flow.prepare({ kind: "evaluate", functionName: "evaluate_review", args: [record.owner, record.nonce], owner: record.owner, nonce: record.nonce })}>
                    Evaluate with the validators
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {record && <p className="note note-info text-sm">{record.notice}</p>}

      {mine.length > 0 && (
        <section aria-labelledby="tx-h" className="space-y-3">
          <h2 id="tx-h" className="text-xl">Transactions for this record</h2>
          <p className="hint">Each one is tied to its exact hash, saved in this browser when it was sent.</p>
          {mine.map((e) => (
            <div key={e.id} className="space-y-2">
              <TxStatusCard entry={e} />
              {e.stage === "submitted" && e.txHash && (e.kind === "submit"
                ? <SubmitNote entry={e} record={nonfinal.data} />
                : <EvaluateNote entry={e} record={nonfinal.data} />)}
            </div>
          ))}
        </section>
      )}

      <WriteDialog flow={flow} title="Evaluate the review" what="Runs evaluate_review on the contract. The record only changes if the transaction is accepted successfully." confirmLabel="Confirm and sign">
        <p>Record <span className="mono">{nonce}</span> of <span className="mono">{shortAddress(owner)}</span>.</p>
      </WriteDialog>
    </div>
  );
}
