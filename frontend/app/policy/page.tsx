"use client";
import { CONTRACT_ADDRESS, NETWORK, contractExplorerUrl } from "@/lib/config";
import { usePolicy } from "@/lib/hooks/useReview";
import { classifyClientError } from "@/lib/reviewguard/errors";
import { CLASSIFICATION_INFO, REASON_INFO } from "@/lib/reviewguard/labels";
import { CopyText } from "@/components/CopyText";

export default function PolicyPage() {
  const q = usePolicy();
  const err = q.error ? classifyClientError(q.error) : null;
  const p = q.data;
  const limits: [string, number][] = p
    ? [
        ["Characters per review", p.maxReviewChars], ["UTF-8 bytes per review", p.maxReviewBytes], ["Subject characters", p.maxSubjectChars],
        ["Nonce characters", p.maxNonceChars], ["Findings per evaluation", p.maxFindings], ["Quote: minimum characters", p.minQuoteChars], ["Quote: maximum characters", p.maxQuoteChars],
      ]
    : [];

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <h1 className="text-4xl">The policy is fixed and public</h1>
        <p className="mt-2 text-muted">The rules live inside the contract; nobody can change them on their own. Everything below is read live from {NETWORK.name}.</p>
      </header>

      {q.isLoading && <p className="pulse">Reading the policy from the contract…</p>}
      {err && (
        <div className="note note-bad" role="alert">
          <strong>Could not read the policy.</strong> {err.message}
          <details className="mt-1"><summary className="cursor-pointer text-xs">Technical details</summary><p className="mono">{err.technical}</p></details>
          <button type="button" className="btn mt-2 !min-h-0 !py-1" onClick={() => q.refetch()}>Retry</button>
        </div>
      )}

      {p && (
        <>
          <section>
            <h2 className="text-xl">Version and limits</h2>
            <p className="mt-1 text-sm">Policy version: <span className="mono">{p.policyVersion}</span></p>
            <dl className="mt-3 divide-y divide-line border-y border-line text-sm">
              {limits.map(([k, v]) => (
                <div key={k} className="flex justify-between py-2"><dt>{k}</dt><dd className="mono">{v}</dd></div>
              ))}
            </dl>
          </section>

          <section>
            <h2 className="text-xl">What it can flag</h2>
            <p className="mt-1 text-sm text-muted">The descriptions summarize the contract&apos;s policy text (ReviewGuard.py). The codes returned by the contract are:</p>
            <dl className="mt-3 space-y-4">
              {p.reasonCodes.map((c) => (
                <div key={c}>
                  <dt className="font-bold">{REASON_INFO[c]?.label ?? c} <span className="mono font-normal text-muted">{c}</span></dt>
                  <dd className="text-sm text-muted">{REASON_INFO[c]?.definition ?? "No description for this code in this version of the app."}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2 className="text-xl">Possible classifications</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {p.classifications.map((c) => (
                <li key={c}><strong>{CLASSIFICATION_INFO[c]?.label ?? c}</strong> — {CLASSIFICATION_INFO[c]?.meaning ?? ""}</li>
              ))}
            </ul>
            <p className="hint mt-2">The classification is never decided by the model: the contract derives it from the findings.</p>
          </section>

          <p className="note note-info text-sm">{p.notice}</p>
        </>
      )}

      <section>
        <h2 className="text-xl">Contract</h2>
        <p className="mt-1 text-sm">Address: <CopyText value={CONTRACT_ADDRESS} label="contract address" /></p>
        <p className="text-sm"><a href={contractExplorerUrl} target="_blank" rel="noopener noreferrer">View on the Studio explorer</a></p>
      </section>
    </div>
  );
}
