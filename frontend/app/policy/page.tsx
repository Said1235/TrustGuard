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
    <>
      <div className="wrap page-head">
        <h1 className="h1" style={{ maxWidth: "16ch" }}>Clear rules. Inspectable evaluations.</h1>
        <p className="lede muted" style={{ marginTop: "1rem" }}>
          Every evaluation runs against the same fixed policy, stored in the contract and read live from {NETWORK.name}.
        </p>
        {p && <p style={{ marginTop: "1rem" }}><span className="chip chip-info">Policy version <span className="mono">{p.policyVersion}</span></span></p>}
      </div>

      <div className="wrap" style={{ paddingBottom: "1rem" }}>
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
          <div className="stack" style={{ ["--gap" as string]: "3.5rem" }}>
            <section aria-labelledby="cats-h">
              <h2 id="cats-h" className="h2">What the policy looks for</h2>
              <p className="muted measure" style={{ marginTop: ".4rem" }}>An evaluation can quote text that fits one of these categories. Each category is marked in the text the way it appears here.</p>
              <dl className="defs" style={{ marginTop: "1.5rem" }}>
                {p.reasonCodes.map((c) => (
                  <div key={c}>
                    <dt>
                      <span className="h3 doc" style={{ whiteSpace: "normal" }}><span className={markClass(c)} style={{ animation: "none" }}>{REASON_INFO[c]?.label ?? c}</span></span>
                      <span className="mono muted" style={{ display: "block", marginTop: ".5rem" }}>{c}</span>
                    </dt>
                    <dd className="muted measure" style={{ margin: 0 }}>{REASON_INFO[c]?.definition ?? "No description for this code in this version of the app."}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="class-h">
              <h2 id="class-h" className="h2">How a result is classified</h2>
              <p className="muted measure" style={{ marginTop: ".4rem" }}>The model never chooses the classification. The contract derives it from the findings.</p>
              <ul className="divide" style={{ listStyle: "none", padding: 0, margin: "1.25rem 0 0", borderTop: "1px solid var(--rule)", borderBottom: "1px solid var(--rule)" }}>
                {p.classifications.map((c) => (
                  <li key={c} style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: ".25rem 1rem", paddingBlock: "1.1rem", alignItems: "start" }}>
                    <ClassIcon kind={c} size={28} />
                    <div>
                      <p className="h3">{CLASSIFICATION_INFO[c]?.label ?? c}</p>
                      <p className="muted measure">{CLASSIFICATION_INFO[c]?.meaning ?? ""}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="limits-h2">
              <h2 id="limits-h2" className="h2">Limits</h2>
              <dl className="spec" style={{ marginTop: "1rem" }}>
                {limits.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><span className="lead" aria-hidden /><dd>{v}</dd></div>
                ))}
              </dl>
            </section>
          </div>
        )}
      </div>

      <div style={{ marginTop: "3.5rem" }}><LimitationsBand /></div>

      <section className="wrap section" aria-labelledby="contract-h" style={{ paddingBlock: "2rem 1rem" }}>
        <h2 id="contract-h" className="h3">Contract</h2>
        <p className="small" style={{ marginTop: ".5rem" }}><CopyText value={CONTRACT_ADDRESS} label="contract address" /></p>
        <p className="small" style={{ marginTop: ".35rem" }}><a href={contractExplorerUrl} target="_blank" rel="noopener noreferrer">View on the Studio explorer</a></p>
      </section>
    </>
  );
}
