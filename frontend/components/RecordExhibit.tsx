"use client";
import { useState, type ReactNode } from "react";
import type { FinalityBadge } from "@/lib/hooks/useReview";
import type { IntegrityReport } from "@/lib/reviewguard/evidence";
import { CLASSIFICATION_INFO, reasonLabel } from "@/lib/reviewguard/labels";
import type { ReviewRecord } from "@/lib/reviewguard/types";
import { CopyText } from "./CopyText";
import { EvidenceText } from "./EvidenceText";

/** Classification glyphs are neutral shapes on purpose: no red/green verdict colors. */
export function ClassIcon({ kind, size = 40 }: { kind: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 40 40", "aria-hidden": true, focusable: false } as const;
  if (kind === "SUSPICIOUS_INDICATORS")
    return (<svg {...common}><circle cx="20" cy="20" r="17" fill="none" stroke="var(--ink)" strokeWidth="3" /><path d="M20 3a17 17 0 0 1 0 34z" fill="var(--ink)" /></svg>);
  if (kind === "INSUFFICIENT_CONTEXT")
    return (<svg {...common}><circle cx="20" cy="20" r="17" fill="none" stroke="var(--ink)" strokeWidth="3" strokeDasharray="5 5" /></svg>);
  return (<svg {...common}><circle cx="20" cy="20" r="17" fill="none" stroke="var(--ink)" strokeWidth="3" /></svg>);
}

const FINALITY: Record<FinalityBadge, { text: string; cls: string; title: string } | null> = {
  none: null,
  final: { text: "Finalized", cls: "chip-ok", title: "The finalized-state read matches the latest read." },
  provisional: { text: "Provisional", cls: "chip-warn", title: "Visible in the latest state, not yet in the finalized one. It can change." },
  unverified: { text: "Finality unverified", cls: "", title: "The finalized state could not be read." },
};
export function FinalityChip({ badge }: { badge: FinalityBadge }) {
  const b = FINALITY[badge];
  return b ? <span className={`chip ${b.cls}`} title={b.title}>{b.text}</span> : null;
}

function Mark({ ok }: { ok: boolean }) {
  return ok ? (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><circle cx="9" cy="9" r="9" fill="var(--ok)" /><path d="M5 9.3l2.6 2.6L13 6.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><circle cx="9" cy="9" r="9" fill="var(--bad)" /><path d="M6 6l6 6M12 6l-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></svg>
  );
}

export function RecordExhibit({ record, integrity, aside }: { record: ReviewRecord; integrity: IntegrityReport; aside?: ReactNode }) {
  const [active, setActive] = useState<number | null>(null);
  const info = record.classification ? CLASSIFICATION_INFO[record.classification] : undefined;
  const checks = [
    { ok: integrity.sourceHash, label: "The text matches its SHA-256 fingerprint" },
    { ok: integrity.evidence, label: "Each quote is the exact text at its position" },
    { ok: integrity.classification, label: "The classification derives from the findings" },
    { ok: integrity.resultHash, label: "The result hash reproduces" },
  ].filter((c): c is { ok: boolean; label: string } => c.ok !== null);
  const failed = checks.filter((c) => !c.ok).length;

  return (
    <div>
      {record.state === "EVALUATED" && (
        <div className="verdict">
          <ClassIcon kind={record.classification} />
          <div>
            <h2 className="h1" style={{ fontSize: "clamp(1.8rem, 1.2rem + 2.4vw, 2.9rem)" }}>{info?.label ?? record.classification}</h2>
            <p className="lede muted" style={{ marginTop: ".4rem" }}>{info?.meaning}</p>
          </div>
        </div>
      )}

      <div className="exhibit-grid">
        <section className="sheet exhibit-text" aria-labelledby="text-h">
          <h2 id="text-h" className="h3" style={{ marginBottom: "1rem" }}>Review text</h2>
          <EvidenceText text={record.text} findings={record.findings} activeIndex={active} />
        </section>

        <div className="stack" style={{ ["--gap" as string]: "2rem" }}>
          {aside}

          {record.state === "EVALUATED" && (
            <section aria-labelledby="findings-h">
              <h2 id="findings-h" className="h3">Findings ({record.findings.length})</h2>
              {record.findings.length === 0 ? (
                <p className="muted small" style={{ marginTop: ".5rem" }}>The policy found nothing to quote.</p>
              ) : (
                <ol style={{ listStyle: "none", padding: 0, margin: ".5rem 0 0" }}>
                  {record.findings.map((f, i) => (
                    <li key={i} className="finding" data-active={active === i} tabIndex={0}
                      onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                      <span className="n" aria-hidden>{i + 1}</span>
                      <strong>{reasonLabel(f.reasonCode)}</strong>
                      <blockquote>“{f.quote}”</blockquote>
                      <span className="hint" style={{ margin: 0 }}>Characters {f.startOffset} to {f.endOffset}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}

          <details className="disclosure" open={failed > 0}>
            <summary>
              <span>Integrity checks</span>
              <span className={`chip ${failed ? "chip-bad" : "chip-ok"}`}>{failed ? `${failed} of ${checks.length} failed` : `${checks.length} of ${checks.length} passed`}</span>
            </summary>
            <div className="small">
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {checks.map((c) => (
                  <li key={c.label} className="check"><Mark ok={c.ok} /><span>{c.label}<span className="sr-only-ok">{c.ok ? " (passed)" : " (failed)"}</span></span></li>
                ))}
              </ul>
              {failed > 0 && <p className="notice is-bad" style={{ marginTop: ".75rem" }}>At least one check does not match. Treat this result with caution and review the contract on the explorer.</p>}
              <dl style={{ marginTop: "1rem", display: "grid", gap: ".6rem" }}>
                <div><dt className="muted">Text fingerprint (SHA-256)</dt><dd><CopyText value={record.sourceSha256} display={`${record.sourceSha256.slice(0, 20)}…`} label="text fingerprint" /></dd></div>
                {record.resultHash && <div><dt className="muted">Result hash</dt><dd><CopyText value={record.resultHash} display={`${record.resultHash.slice(0, 20)}…`} label="result hash" /></dd></div>}
                <div><dt className="muted">Policy version</dt><dd className="mono">{record.policyVersion}</dd></div>
              </dl>
              <p className="hint" style={{ marginTop: ".9rem" }}>
                A matching fingerprint shows the text is unchanged since it was registered. It says nothing about whether the review is true, who wrote it, or whether a purchase happened.
              </p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
