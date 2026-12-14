"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CONFIG_ISSUES, CONTRACT_ADDRESS, NETWORK, contractExplorerUrl } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { useWallet } from "@/lib/genlayer/WalletProvider";
import { Wordmark } from "./Logo";
import { WalletButton } from "./WalletButton";

function NetworkNotice() {
  const w = useWallet();
  if (w.status !== "connected" || w.onStudio) return null;
  return (
    <div className="wrap" style={{ paddingBlock: ".75rem" }}>
      <div className="notice is-bad" role="alert">
        <strong>Your wallet is on a different network.</strong> TrustGuard works on {NETWORK.name} (chain {NETWORK.chainId}); your wallet is on chain {w.chainId ?? "unknown"}. You can still read, but you cannot send transactions.{" "}
        <button type="button" className="btn btn-sm" style={{ marginLeft: ".5rem" }} onClick={w.switchNetwork}>Switch to {NETWORK.name}</button>
        {w.error && <p className="err">{w.error.message}</p>}
      </div>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const w = useWallet();
  const edge = path.startsWith("/policy") ? "wrap-5xl" : "wrap"; // header and footer share the page's content width
  const nav = [
    { href: "/", label: "Examine", active: path === "/" || path.startsWith("/review") },
    { href: "/policy", label: "Policy", active: path.startsWith("/policy") },
  ];
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <header className="site-header">
        <div className={`${edge} bar`}>
          <Link href="/" aria-label="TrustGuard home" className="brand-link"><Wordmark /></Link>
          <nav aria-label="Main" className="nav">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={n.active ? "page" : undefined}>{n.label}</Link>
            ))}
          </nav>
          <span className="net" title={`RPC ${NETWORK.rpcUrl}`}>
            {w.status === "connected" && (
              <>
                <span className={`dot ${w.onStudio ? "" : "off"}`} aria-hidden />
                <span className="sr-only-ok">{w.onStudio ? "Wallet is on this network" : "Wallet is on a different network"}</span>
              </>
            )}
            <span>Network <b>Studio {NETWORK.chainId}</b></span>
          </span>
          <div className="wallet-slot"><WalletButton /></div>
        </div>
        <NetworkNotice />
      </header>

      {CONFIG_ISSUES.length > 0 && (
        <div className="wrap" style={{ marginTop: "1rem" }}>
          <div className="notice is-bad" role="alert">
            <strong>Invalid configuration.</strong>
            <ul style={{ listStyle: "disc", paddingLeft: "1.25rem" }}>{CONFIG_ISSUES.map((i) => <li key={i.code}>{i.message}</li>)}</ul>
          </div>
        </div>
      )}

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className={`${edge} bar-row`}>
          <span>TrustGuard runs on GenLayer Studio.</span>
          <Link href="/policy">Policy</Link>
          <a href={contractExplorerUrl} target="_blank" rel="noopener noreferrer" style={{ marginLeft: "auto" }}>
            Contract {shortAddress(CONTRACT_ADDRESS)} on the explorer
          </a>
        </div>
      </footer>
    </div>
  );
}
