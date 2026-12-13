"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { shortAddress, timeAgo } from "@/lib/format";
import { useLedgerEntries } from "@/lib/hooks/useLedger";
import { PHASE_LABEL, type TxPhaseKind } from "@/lib/genlayer/tx";
import { ledger, type LedgerEntry } from "@/lib/storage/ledger";

function statusOf(e: LedgerEntry): { text: string; cls: string } {
  if (e.stage === "awaiting_wallet") return { text: "Waiting for wallet", cls: "chip-warn" };
  if (e.stage === "rejected_in_wallet") return { text: "Rejected in wallet", cls: "" };
  if (e.stage === "send_failed") return { text: "Not sent", cls: "chip-bad" };
  if (!e.outcome) return { text: "In progress", cls: "chip-info" };
  return { text: PHASE_LABEL[e.outcome as TxPhaseKind] ?? e.outcome, cls: e.outcome === "finalized_ok" ? "chip-ok" : "chip-bad" };
}

export function MyRecords() {
  const all = useLedgerEntries();
  // storage availability is only knowable in the browser: decide after mount to avoid a hydration mismatch
  const [persistent, setPersistent] = useState(true);
  useEffect(() => setPersistent(ledger.isPersistent()), [all]);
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
      <h2 id="mine-h" className="h3">Submitted from this browser</h2>
      {rows.length === 0 ? (
        <p className="muted small" style={{ marginTop: ".5rem" }}>Reviews you register here will be listed so you can come back to them.</p>
      ) : (
        <ul className="rows">
          {rows.map((e) => {
            const s = statusOf(e);
            return (
              <li key={e.id}>
                <div className="row-top">
                  <Link href={`/review/${e.owner}/${encodeURIComponent(e.nonce)}`} className="row-title">{e.subject || e.nonce}</Link>
                  <span className={`chip ${s.cls}`}>{s.text}</span>
                </div>
                <div className="hint" style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: ".25rem .9rem" }}>
                  <span className="mono">{e.nonce}</span>
                  <span>{shortAddress(e.owner)}</span>
                  <span>{timeAgo(e.createdAt)}</span>
                  <button type="button" className="link-btn small" aria-label={`Remove ${e.nonce} from the list`} onClick={() => ledger.remove(e.id)}>Remove</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hint">
        {persistent ? "This list is kept in your browser only. " : "Your browser blocks storage, so this list disappears when you close the tab. "}
        The contract cannot list records.
      </p>
    </section>
  );
}
