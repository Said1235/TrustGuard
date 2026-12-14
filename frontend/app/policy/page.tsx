"use client";
import { CopyText } from "@/components/CopyText";
import { markClass } from "@/components/EvidenceText";
import { LimitationsBand } from "@/components/LimitationsBand";
import { ClassIcon } from "@/components/RecordExhibit";
import { CONTRACT_ADDRESS, NETWORK, contractExplorerUrl } from "@/lib/config";
import { usePolicy } from "@/lib/hooks/useReview";
import { classifyClientError } from "@/lib/reviewguard/errors";
import { CLASSIFICATION_INFO, REASON_INFO } from "@/lib/reviewguard/labels";

export default function PolicyPage() {
  const q = usePolicy();
  const err = q.error ? classifyClientError(q.error) : null;
  const p = q.data;
  const limits: [string, number][] = p
    ? [
        ["Characters per review", p.maxReviewChars], ["UTF-8 bytes per review", p.maxReviewBytes],
        ["Characters in the subject", p.maxSubjectChars], ["Characters in the nonce", p.maxNonceChars],
        ["Findings per evaluation", p.maxFindings], ["Shortest quote, in characters", p.minQuoteChars],
        ["Longest quote, in characters", p.maxQuoteChars],
      ]
    : [];

  return (
    <div className="policy">
      <header className="wrap-5xl policy-head">
        <h1 className="h1">Clear rules.<br />Inspectable evaluations.</h1>
        <p className="lede">
          Every evaluation runs against the same fixed policy, stored in the contract and read live from {NETWORK.name}.
        </p>
        {p && <p><span className="chip chip-info">Policy version <span className="mono">{p.policyVersion}</span></span></p>}
      </header>

      <div className="wrap-5xl">
        {q.isLoading && (
          <div className="stack" style={{ ["--gap" as string]: ".75rem" }} aria-busy="true">
            <p className="working">Reading the policy from the contract…</p>
            <div className="skeleton" style={{ width: "70%" }} /><div className="skeleton" style={{ width: "90%" }} /><div className="skeleton" style={{ width: "55%" }} />
          </div>
        )}
        {err && (
          <div className="notice is-bad" role="alert">
            <strong>Could not read the policy.</strong> {err.message}
            <details style={{ marginTop: ".4rem" }}><summary style={{ cursor: "pointer" }}>Technical details</summary><p className="mono">{err.technical}</p></details>
            <button type="button" className="btn btn-sm" style={{ marginTop: ".6rem" }} onClick={() => q.refetch()}>Retry</button>
          </div>
        )}

        {p && (
          <div className="stack policy-body">
            <section aria-labelledby="cats-h">
              <div className="section-head">
                <h2 id="cats-h" className="h2">What the policy looks for</h2>
                <p>An evaluation can quote text that fits one of these categories. Each category is marked in the text the way it appears here.</p>
              </div>
              <dl className="defs">
                {p.reasonCodes.map((c) => (
                  <div key={c}>
                    <dt>
                      <span className="mark-name"><span className={markClass(c)} style={{ animation: "none" }}>{REASON_INFO[c]?.label ?? c}</span></span>
                      <span className="mono code">{c}</span>
                    </dt>
                    <dd style={{ margin: 0 }}>{REASON_INFO[c]?.definition ?? "No description for this code in this version of the app."}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="class-h">
              <div className="section-head">
                <h2 id="class-h" className="h2">How a result is classified</h2>
                <p>The model never chooses the classification. The contract derives it from the findings.</p>
              </div>
              <ul className="divide classes" style={{ listStyle: "none", padding: 0, margin: 0, borderTop: "1px solid var(--rule)", borderBottom: "1px solid var(--rule)" }}>
                {p.classifications.map((c) => (
                  <li key={c}>
                    <ClassIcon kind={c} size={28} />
                    <div>
                      <p className="h3">{CLASSIFICATION_INFO[c]?.label ?? c}</p>
                      <p>{CLASSIFICATION_INFO[c]?.meaning ?? ""}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="limits-h2">
              <div className="section-head"><h2 id="limits-h2" className="h2">Limits</h2></div>
              <dl className="spec">
                {limits.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><span className="lead" aria-hidden /><dd>{v}</dd></div>
                ))}
              </dl>
            </section>
          </div>
        )}
      </div>

      <div style={{ marginTop: "clamp(3.5rem, 7vw, 5rem)" }}><LimitationsBand narrow /></div>

      <section className="wrap-5xl policy-contract" aria-labelledby="contract-h">
        <h2 id="contract-h" className="h3">Contract</h2>
        <div className="row">
          <CopyText value={CONTRACT_ADDRESS} label="contract address" />
          <a className="small" href={contractExplorerUrl} target="_blank" rel="noopener noreferrer">View on the Studio explorer</a>
        </div>
      </section>
    </div>
  );
}
