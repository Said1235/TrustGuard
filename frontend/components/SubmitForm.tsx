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
  const connected = wallet.status === "connected" && !!wallet.address;
  const canSend = connected && wallet.onStudio;

  async function review() {
    setFormNote(null);
    const errs = validateSubmission({ subject, nonce, text }, limits);
    setErrors(errs);
    if (Object.keys(errs).length || !wallet.address) return;

    // Best-effort pre-check so the user is not asked to pay for a nonce that is already taken.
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
    <section aria-labelledby="submit-h" className="rounded border border-line bg-surface p-5 sm:p-7">
      <h2 id="submit-h" className="text-2xl">Register a review</h2>
      <p className="mt-1 text-sm text-muted">Step 1 of 2. Stores the exact text in the contract. It uses no model and is deterministic.</p>

      <div className="mt-5 space-y-5">
        <div>
          <label className="label" htmlFor="rg-subject">Review subject</label>
          <input id="rg-subject" className="input" value={subject} maxLength={600} onChange={(e) => setSubject(e.target.value)}
            aria-invalid={!!errors.subject} aria-describedby="rg-subject-h" placeholder="Aura X1 headphones" autoComplete="off" />
          <p id="rg-subject-h" className="hint">What product or service is being reviewed. {limits.minSubjectChars}–{limits.maxSubjectChars} characters.</p>
          {errors.subject && <p className="err" role="alert">{errors.subject}</p>}
        </div>

        <div>
          <label className="label" htmlFor="rg-text">Review text</label>
          <textarea id="rg-text" className="input specimen !min-h-44 !text-base" value={text} onChange={(e) => setText(e.target.value)}
            aria-invalid={!!errors.text} aria-describedby="rg-text-h" placeholder="Paste the review here, exactly as written." />
          <p id="rg-text-h" className={`hint ${chars > limits.maxReviewChars || bytes > limits.maxReviewBytes ? "!text-bad" : ""}`}>
            {chars} / {limits.maxReviewChars} characters · {bytes} / {limits.maxReviewBytes} UTF-8 bytes. Stored exactly as typed, whitespace included.
          </p>
          {errors.text && <p className="err" role="alert">{errors.text}</p>}
        </div>

        <div>
          <label className="label" htmlFor="rg-nonce">Nonce</label>
          <div className="flex gap-2">
            <input id="rg-nonce" className="input mono" value={nonce} onChange={(e) => setNonce(e.target.value)}
              aria-invalid={!!errors.nonce} aria-describedby="rg-nonce-h" autoComplete="off" spellCheck={false} />
            <button type="button" className="btn" onClick={() => setNonce(suggestNonce())}>New</button>
          </div>
          <p id="rg-nonce-h" className="hint">Identifies this record together with your address. It cannot be reused or overwritten.</p>
          {errors.nonce && <p className="err" role="alert">{errors.nonce}</p>}
        </div>

        {formNote && <p className="note note-warn">{formNote}</p>}

        {!connected ? (
          <button type="button" className="btn btn-primary" onClick={wallet.connect} disabled={wallet.status === "connecting" || wallet.status === "unavailable"}>
            {wallet.status === "unavailable" ? "Install a wallet to register" : "Connect your wallet to register"}
          </button>
        ) : !wallet.onStudio ? (
          <button type="button" className="btn btn-primary" onClick={wallet.switchNetwork}>Switch your wallet to GenLayer Studio</button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={review} disabled={checking || flow.stage !== "idle" && flow.stage !== "submitted"}>
              {checking ? "Checking nonce…" : "Review and sign"}
            </button>
            <span className="hint">Owner: <span className="mono">{shortAddress(wallet.address!)}</span></span>
          </div>
        )}
        {!canSend && connected && <p className="hint">Transactions are enabled once your wallet is on Studio.</p>}
      </div>

      {submitted && (
        <div className="mt-6 space-y-3 border-t border-line pt-5">
          <TxStatusCard entry={submitted} />
          <p className="text-sm">
            <Link href={`/review/${submitted.owner}/${encodeURIComponent(submitted.nonce)}`} className="font-bold">Open the dossier</Link>
            {" "}— there you will see the record once the transaction is accepted, and you can evaluate it.
          </p>
          <button type="button" className="btn btn-quiet !min-h-0 !p-0 text-xs" onClick={() => { flow.reset(); setSubject(""); setText(""); setNonce(suggestNonce()); }}>
            Register another review
          </button>
        </div>
      )}

      <WriteDialog flow={flow} title="Register the review" what="Runs submit_review on the contract. The record only exists if the transaction is accepted successfully." confirmLabel="Confirm and sign">
        <dl className="grid grid-cols-[7rem_1fr] gap-y-1">
          <dt className="text-muted">Subject</dt><dd className="break-words">{subject}</dd>
          <dt className="text-muted">Nonce</dt><dd className="mono">{nonce}</dd>
          <dt className="text-muted">Text</dt><dd>{chars} characters, {bytes} bytes</dd>
          <dt className="text-muted">Fingerprint</dt><dd className="mono">{flow.params?.textSha256?.slice(0, 20)}…</dd>
        </dl>
        <p className="hint">The text will be public and permanent on the chain.</p>
      </WriteDialog>
    </section>
  );
}
