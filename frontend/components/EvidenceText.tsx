import { Fragment, useMemo } from "react";
import { buildEvidenceLayout } from "@/lib/reviewguard/evidence";
import { reasonLabel } from "@/lib/reviewguard/labels";
import type { Finding } from "@/lib/reviewguard/types";

const KNOWN = ["PROMOTIONAL_CONTENT", "SPAM_LIKE_CONTENT", "INTERNAL_CONTRADICTION", "OFF_TOPIC_CONTENT"];
export const markClass = (code: string) => `mk mk-${KNOWN.includes(code) ? code : "UNKNOWN"}`;

/**
 * Renders contract-returned text. Everything is passed to React as text nodes (never as HTML), so
 * markup or scripts inside a review are displayed literally and cannot alter the page.
 * Highlights use the contract's code-point offsets, re-verified here against the exact text.
 */
export function EvidenceText({ text, findings, activeIndex = null }: { text: string; findings: Finding[]; activeIndex?: number | null }) {
  const { segments, unverified } = useMemo(() => buildEvidenceLayout(text, findings), [text, findings]);
  const present = [...new Set(findings.filter((_, i) => !unverified.includes(i)).map((f) => f.reasonCode))];
  let order = 0;

  return (
    <div>
      <p className="doc" data-testid="specimen">
        {segments.map((s, i) => {
          const codes = s.covers.map((c) => findings[c].reasonCode);
          const active = activeIndex !== null && s.covers.includes(activeIndex);
          const body = codes.length ? (
            <span className={codes.map(markClass).join(" ")} data-active={active} style={{ animationDelay: `${0.1 + order++ * 0.14}s` }} title={codes.map(reasonLabel).join(" + ")}>{s.text}</span>
          ) : (
            s.text
          );
          return (
            <Fragment key={i}>
              {body}
              {s.endsOf.map((n) => (
                <sup key={n} className="fn" aria-label={`Finding ${n + 1}`}>{n + 1}</sup>
              ))}
            </Fragment>
          );
        })}
      </p>
      {present.length > 0 && (
        <ul className="legend" aria-label="Mark legend" style={{ listStyle: "none", padding: 0 }}>
          {present.map((c) => (
            <li key={c}><span className={markClass(c)} style={{ animation: "none" }}>{reasonLabel(c)}</span></li>
          ))}
        </ul>
      )}
      {unverified.length > 0 && (
        <div className="notice is-bad" role="alert" style={{ marginTop: "1rem" }}>
          {unverified.length === 1 ? "One finding does not match" : `${unverified.length} findings do not match`} the exact text at the stated offsets, so {unverified.length === 1 ? "it is" : "they are"} not highlighted. Do not treat {unverified.length === 1 ? "it" : "them"} as valid evidence.
        </div>
      )}
    </div>
  );
}
