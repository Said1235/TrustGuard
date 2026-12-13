"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isAddress, getAddress } from "viem";
import { useWallet } from "@/lib/genlayer/WalletProvider";

const NONCE_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function LookupForm() {
  const router = useRouter();
  const wallet = useWallet();
  const [owner, setOwner] = useState("");
  const [nonce, setNonce] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function go(e: React.FormEvent) {
    e.preventDefault();
    const o = owner.trim() || wallet.address || "";
    if (!isAddress(o, { strict: false })) return setErr("Enter a valid owner address (0x…).");
    if (!NONCE_RE.test(nonce.trim())) return setErr("The nonce only allows letters, digits, hyphen and underscore (max 64).");
    setErr(null);
    router.push(`/review/${getAddress(o)}/${encodeURIComponent(nonce.trim())}`);
  }

  return (
    <section aria-labelledby="lookup-h">
      <h2 id="lookup-h" className="h3">Find a record</h2>
      <p className="muted small" style={{ marginTop: ".5rem" }}>Records are keyed by the owner’s address and the nonce used to register them.</p>
      <form onSubmit={go} style={{ marginTop: "1rem" }}>
        <div className="field">
          <label className="label" htmlFor="lk-owner">Owner address</label>
          <input id="lk-owner" className="input is-mono" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder={wallet.address ?? "0x…"} autoComplete="off" spellCheck={false} />
        </div>
        <div className="field">
          <label className="label" htmlFor="lk-nonce">Nonce</label>
          <input id="lk-nonce" className="input is-mono" value={nonce} onChange={(e) => setNonce(e.target.value)} autoComplete="off" spellCheck={false} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button type="submit" className="btn" style={{ marginTop: "1.25rem" }}>Open record</button>
      </form>
    </section>
  );
}
