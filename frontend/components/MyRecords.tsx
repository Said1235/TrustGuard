"use client";
import Link from "next/link";
import { useMemo } from "react";
import { shortAddress, timeAgo } from "@/lib/format";
import { useLedgerEntries } from "@/lib/hooks/useLedger";
import { PHASE_LABEL, type TxPhaseKind } from "@/lib/genlayer/tx";
import { ledger, type LedgerEntry } from "@/lib/storage/ledger";

function statusOf(e: LedgerEntry): { text: string; cls: string } {
  if (e.stage === "awaiting_wallet") return { text: "Waiting for wallet", cls: "pill-warn" };
  if (e.stage === "rejected_in_wallet") return { text: "Rejected in wallet", cls: "pill-muted" };
  if (e.stage === "send_failed") return { text: "Not sent", cls: "pill-bad" };
  if (!e.outcome) return { text: "In progress", cls: "pill-warn" };
  const ok = e.outcome === "finalized_ok";
  return { text: PHASE_LABEL[e.outcome as TxPhaseKind] ?? e.outcome, cls: ok ? "pill-ok" : "pill-bad" };
}

export function MyRecords() {
  const all = useLedgerEntries();
  const rows = useMemo(() => {
    const seen = new Map<string, LedgerEntry>();
    for (const e of [...all].sort((a, b) => b.createdAt - a.createdAt)) {
      if (e.kind !== "submit") continue;
      const k = `${e.owner.toLowerCase()}:${e.nonce}`;
      if (!seen.has(k)) seen.set(k, e);
    }
    return [...seen.values()];
  }, [all]);

  return (
    <section aria-labelledby="mine-h">
      <h2 id="mine-h" className="text-xl">My records</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted">You have not submitted any from this browser yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {rows.map((e) => {
            const s = statusOf(e);
            return (
              <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <Link href={`/review/${e.owner}/${encodeURIComponent(e.nonce)}`} className="block truncate font-bold">{e.subject || e.nonce}</Link>
                  <span className="hint">{shortAddress(e.owner)} · <span className="mono">{e.nonce}</span> · {timeAgo(e.createdAt)}</span>
                </div>
                <span className={`pill ${s.cls}`}>{s.text}</span>
                <button type="button" className="btn btn-quiet !min-h-0 !p-0 text-xs" aria-label={`Remove ${e.nonce} from the list`} onClick={() => ledger.remove(e.id)}>Remove</button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hint mt-2">
        {ledger.isPersistent() ? "This browser remembers what you submitted from here. " : "Your browser does not allow saving data: this list will be lost when you close the tab. "}
        The contract cannot list records: to view someone else's you need their owner address and nonce.
      </p>
    </section>
  );
}
