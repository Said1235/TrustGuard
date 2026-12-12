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
      <h2 id="lookup-h" className="text-xl">Find a record</h2>
      <form onSubmit={go} className="mt-3 space-y-3">
        <div>
          <label className="label" htmlFor="lk-owner">Owner</label>
          <input id="lk-owner" className="input mono" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder={wallet.address ?? "0x…"} autoComplete="off" spellCheck={false} />
        </div>
        <div>
          <label className="label" htmlFor="lk-nonce">Nonce</label>
          <input id="lk-nonce" className="input mono" value={nonce} onChange={(e) => setNonce(e.target.value)} autoComplete="off" spellCheck={false} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button type="submit" className="btn">Open dossier</button>
      </form>
    </section>
  );
}
