"use client";
import { useState } from "react";
import { shortAddress } from "@/lib/format";
import { useWallet } from "@/lib/genlayer/WalletProvider";
import { NETWORK } from "@/lib/config";

export function WalletButton() {
  const w = useWallet();
  const [open, setOpen] = useState(false);

  if (w.status === "unavailable") {
    return (
      <a className="btn" href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer">
        Install a wallet
      </a>
    );
  }
  if (w.status !== "connected" || !w.address) {
    return (
      <button type="button" className="btn btn-primary" onClick={w.connect} disabled={w.status === "connecting"}>
        {w.status === "connecting" ? "Waiting for your wallet…" : "Connect wallet"}
      </button>
    );
  }
  return (
    <div className="relative">
      <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={`inline-block h-2 w-2 rounded-full ${w.onStudio ? "bg-ok" : "bg-bad"}`} aria-hidden />
        <span className="mono !text-[.85rem]">{shortAddress(w.address)}</span>
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-[min(22rem,90vw)] rounded border border-line bg-surface p-4 text-sm" role="dialog" aria-label="Connected account">
          <p className="label">Connected account</p>
          <p className="mono">{w.address}</p>
          <p className="mt-3 label">Wallet network</p>
          <p>{w.onStudio ? `${NETWORK.name} (${NETWORK.chainId})` : `Chain ${w.chainId ?? "unknown"}: not ${NETWORK.name}`}</p>
          <p className="hint mt-3">Connecting your wallet does not sign or send any transaction. “Disconnect” only makes this app forget the account; to revoke the permission, use your wallet.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn" onClick={() => { w.disconnect(); setOpen(false); }}>Disconnect</button>
            <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
