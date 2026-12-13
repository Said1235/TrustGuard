"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getReadClient } from "@/lib/genlayer/clients";
import { useWallet } from "@/lib/genlayer/WalletProvider";
import { usePolicy } from "@/lib/hooks/useReview";
import { useWriteFlow } from "@/lib/hooks/useWriteFlow";
import { readReview } from "@/lib/reviewguard/contract";
import { sha256Hex } from "@/lib/reviewguard/evidence";
import { byteCount, charCount, DEFAULT_LIMITS, suggestNonce, validateSubmission, type FieldErrors, type Limits } from "@/lib/reviewguard/validate";
import { shortAddress } from "@/lib/format";
import { TxStatusCard } from "./TxStatusCard";
import { WriteDialog } from "./WriteDialog";

export function SubmitForm() {
  const wallet = useWallet();
  const policy = usePolicy();
  const flow = useWriteFlow();
  const [subject, setSubject] = useState("");
  const [nonce, setNonce] = useState("");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [checking, setChecking] = useState(false);
  const [formNote, setFormNote] = useState<string | null>(null);

  useEffect(() => setNonce(suggestNonce()), []); // client-only (crypto + time)

  const limits: Limits = useMemo(
    () => ({
      ...DEFAULT_LIMITS,
      ...(policy.data
        ? { maxReviewChars: policy.data.maxReviewChars, maxReviewBytes: policy.data.maxReviewBytes, maxSubjectChars: policy.data.maxSubjectChars, maxNonceChars: policy.data.maxNonceChars }
        : {}),
    }),
    [policy.data],
  );
  const chars = charCount(text);
  const bytes = byteCount(text);
  const overChars = chars > limits.maxReviewChars;
  const overBytes = bytes > limits.maxReviewBytes;
  const pct = Math.min(100, Math.max((chars / limits.maxReviewChars) * 100, (bytes / limits.maxReviewBytes) * 100));
  const connected = wallet.status === "connected" && !!wallet.address;

  async function review() {
    setFormNote(null);
    const errs = validateSubmission({ subject, nonce, text }, limits);
    setErrors(errs);
    if (Object.keys(errs).length || !wallet.address) return;

    // Best-effort pre-check so nobody pays for a nonce that is already taken.
    setChecking(true);
    try {
      const existing = await readReview(getReadClient(), wallet.address, nonce, "nonfinal");
      if (existing.found) {
        setErrors({ nonce: "You already have a record with this nonce. Choose another." });
        return;
      }
    } catch {
      setFormNote("Could not check whether the nonce is free (read failed). The contract will reject it if it already exists.");
    } finally {
      setChecking(false);
    }
    await flow.prepare({
      kind: "submit",
      functionName: "submit_review",
      args: [subject, nonce, text],
      owner: wallet.address,
      nonce,
      subject,
      textSha256: sha256Hex(text),
    });
  }

  const submitted = flow.stage === "submitted" ? flow.entry : null;

  return (
    <section aria-labelledby="register-h" className="sheet pad">
      <h2 id="register-h" className="h2">Register a review</h2>
      <p className="muted measure" style={{ marginTop: ".4rem" }}>
        This records the exact text under your address. Evaluating it is a separate request you make afterwards.
      </p>

      <div style={{ marginTop: "1.75rem" }}>
        <div className="field">
          <label className="label" htmlFor="rg-subject">Review subject</label>
          <input id="rg-subject" className="input" value={subject} maxLength={600} onChange={(e) => setSubject(e.target.value)}
            aria-invalid={!!errors.subject} aria-describedby="rg-subject-h" placeholder="Aura X1 wireless headphones" autoComplete="off" />
          <p id="rg-subject-h" className="hint">The product or service the review is about, {limits.minSubjectChars} to {limits.maxSubjectChars} characters.</p>
          {errors.subject && <p className="err" role="alert">{errors.subject}</p>}
        </div>

        <div className="field">
          <label className="label" htmlFor="rg-text">Review text</label>
          <textarea id="rg-text" className="input is-doc" value={text} onChange={(e) => setText(e.target.value)}
            aria-invalid={!!errors.text} aria-describedby="rg-text-h" placeholder="Paste the review exactly as it was written." />
          <div className={`meter ${overChars || overBytes ? "is-over" : ""}`} aria-hidden><i style={{ width: `${pct}%` }} /></div>
          <div id="rg-text-h" className="counts">
            <span className={overChars ? "over" : ""}>{chars} / {limits.maxReviewChars} characters</span>
            <span className={overBytes ? "over" : ""}>{bytes} / {limits.maxReviewBytes} UTF-8 bytes</span>
          </div>
          {errors.text && <p className="err" role="alert">{errors.text}</p>}
        </div>

        <div className="field">
          <label className="label" htmlFor="rg-nonce">Nonce</label>
          <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
            <input id="rg-nonce" className="input is-mono" style={{ flex: "1 1 14rem", width: "auto" }} value={nonce} onChange={(e) => setNonce(e.target.value)}
              aria-invalid={!!errors.nonce} aria-describedby="rg-nonce-h" autoComplete="off" spellCheck={false} />
            <button type="button" className="btn" onClick={() => setNonce(suggestNonce())}>New nonce</button>
          </div>
          <p id="rg-nonce-h" className="hint">A unique tag for this review. Together with your address it identifies the record, and it can’t be reused.</p>
          {errors.nonce && <p className="err" role="alert">{errors.nonce}</p>}
        </div>

        {formNote && <p className="notice is-warn" style={{ marginTop: "1.25rem" }}>{formNote}</p>}

        <div style={{ marginTop: "1.75rem", display: "flex", flexWrap: "wrap", alignItems: "center", gap: ".75rem 1.25rem" }}>
          {!connected ? (
            <button type="button" className="btn btn-primary" onClick={wallet.connect} disabled={wallet.status === "connecting" || wallet.status === "unavailable"}>
              {wallet.status === "unavailable" ? "Install a wallet to register" : "Connect your wallet to register"}
            </button>
          ) : !wallet.onStudio ? (
            <button type="button" className="btn btn-primary" onClick={wallet.switchNetwork}>Switch your wallet to GenLayer Studio</button>
          ) : (
            <>
              <button type="button" className="btn btn-primary" onClick={review} disabled={checking || (flow.stage !== "idle" && flow.stage !== "submitted")}>
                {checking ? "Checking nonce…" : "Register review"}
              </button>
              <span className="hint" style={{ margin: 0 }}>Registering as <span className="mono">{shortAddress(wallet.address!)}</span></span>
            </>
          )}
        </div>
      </div>

      {submitted && (
        <div className="stack" style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px solid var(--rule)", ["--gap" as string]: ".9rem" }}>
          <TxStatusCard entry={submitted} />
          <p>
            <Link href={`/review/${submitted.owner}/${encodeURIComponent(submitted.nonce)}`} className="h3">Open the record</Link>
            <span className="muted"> to follow it and request the evaluation once it is registered.</span>
          </p>
          <button type="button" className="link-btn small" onClick={() => { flow.reset(); setSubject(""); setText(""); setNonce(suggestNonce()); }}>
            Register another review
          </button>
        </div>
      )}

      <WriteDialog flow={flow} title="Register review" what="Records the exact text on-chain under your address. The record exists only once the transaction is accepted." confirmLabel="Sign and register">
        <dl className="small" style={{ display: "grid", gridTemplateColumns: "6.5rem 1fr", gap: ".35rem .75rem" }}>
          <dt className="muted">Subject</dt><dd style={{ overflowWrap: "anywhere" }}>{subject}</dd>
          <dt className="muted">Nonce</dt><dd className="mono">{nonce}</dd>
          <dt className="muted">Text</dt><dd>{chars} characters, {bytes} bytes</dd>
          <dt className="muted">Fingerprint</dt><dd className="mono">{flow.params?.textSha256?.slice(0, 20)}…</dd>
        </dl>
        <p className="hint">The text becomes public and permanent on the chain.</p>
      </WriteDialog>
    </section>
  );
}
