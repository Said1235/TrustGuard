"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CONFIG_ISSUES, CONTRACT_ADDRESS, NETWORK, contractExplorerUrl } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { useWallet } from "@/lib/genlayer/WalletProvider";
import { WalletButton } from "./WalletButton";

function NetworkNotice() {
  const w = useWallet();
  if (w.status !== "connected" || w.onStudio) return null;
  return (
    <div className="note note-bad mx-auto max-w-6xl" role="alert">
      <strong>Your wallet is on a different network.</strong> This app only works on {NETWORK.name} (chain {NETWORK.chainId}); your wallet is on chain {w.chainId ?? "unknown"}. Reads keep working, but you cannot send transactions.{" "}
      <button type="button" className="btn !min-h-0 !py-1 ml-1" onClick={w.switchNetwork}>Switch to {NETWORK.name}</button>
      {w.error && <p className="err">{w.error.message}</p>}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const w = useWallet();
  const nav = [
    { href: "/", label: "Examine", active: path === "/" || path.startsWith("/review") },
    { href: "/policy", label: "Policy", active: path.startsWith("/policy") },
  ];
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 no-underline text-ink">
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="6" fill="var(--brand)" /><path d="M8 11h16M8 16h9M8 21h13" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /><path d="M19 16.5h6" stroke="#f2d96a" strokeWidth="5" strokeLinecap="round" /></svg>
            <span className="text-lg font-bold tracking-tight">ReviewGuard</span>
          </Link>
          <nav aria-label="Main" className="flex gap-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={n.active ? "page" : undefined}
                className={`rounded px-3 py-1.5 text-sm font-bold no-underline ${n.active ? "bg-surface2 text-ink" : "text-muted hover:text-ink"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="pill pill-muted hidden sm:inline-flex" title={`RPC: ${NETWORK.rpcUrl}`}>
              {NETWORK.name} · {NETWORK.chainId}
            </span>
            <WalletButton />
          </div>
        </div>
        {w.status === "connected" && !w.onStudio && <div className="px-4 pb-3"><NetworkNotice /></div>}
      </header>

      {CONFIG_ISSUES.length > 0 && (
        <div className="mx-auto mt-4 w-full max-w-6xl px-4">
          <div className="note note-bad" role="alert">
            <strong>Invalid configuration.</strong>
            <ul className="list-disc pl-5">{CONFIG_ISSUES.map((i) => <li key={i.code}>{i.message}</li>)}</ul>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 py-4 text-xs text-muted">
          <span>Textual indicators under a fixed policy. They do not prove a review is fake or authentic.</span>
          <a className="ml-auto" href={contractExplorerUrl} target="_blank" rel="noopener noreferrer">
            Contract {shortAddress(CONTRACT_ADDRESS)} on the Studio explorer
          </a>
        </div>
      </footer>
    </div>
  );
}
