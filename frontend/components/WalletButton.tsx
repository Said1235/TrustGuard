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
      <a className="btn btn-sm" href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer">
        Install a wallet
      </a>
    );
  }
  if (w.status !== "connected" || !w.address) {
    return (
      <button type="button" className="btn btn-primary btn-sm" onClick={w.connect} disabled={w.status === "connecting"}>
        {w.status === "connecting" ? "Waiting for wallet…" : "Connect wallet"}
      </button>
    );
  }
  return (
    <div style={{ position: "relative" }}>
      <button type="button" className="btn btn-sm" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <span className={`dot ${w.onStudio ? "" : "off"}`} aria-hidden />
        <span className="mono">{shortAddress(w.address)}</span>
      </button>
      {open && (
        <div className="menu" role="dialog" aria-label="Connected account">
          <p className="label">Connected account</p>
          <p className="mono">{w.address}</p>
          <p className="label" style={{ marginTop: ".9rem" }}>Wallet network</p>
          <p className="small">{w.onStudio ? `${NETWORK.name}, chain ${NETWORK.chainId}` : `Chain ${w.chainId ?? "unknown"} (not ${NETWORK.name})`}</p>
          <p className="hint">Connecting does not sign or send anything. Disconnect only makes this app forget the account; revoke the permission from your wallet.</p>
          <div style={{ display: "flex", gap: ".5rem", marginTop: "1rem" }}>
            <button type="button" className="btn btn-sm" onClick={() => { w.disconnect(); setOpen(false); }}>Disconnect</button>
            <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
