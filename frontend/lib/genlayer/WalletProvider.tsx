"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getAddress, isAddress } from "viem";
import { NETWORK } from "../config";
import { classifyClientError, type ClientError } from "../reviewguard/errors";
import { getAuthorizedAccounts, getChainId, getProvider, requestAccounts, switchToStudio } from "./wallet";

export type WalletStatus =
  | "unavailable" // no injected wallet
  | "disconnected" // wallet present, site not connected (or user disconnected in-app)
  | "connecting"
  | "connected";

export interface WalletState {
  status: WalletStatus;
  /** EIP-55 checksum address */
  address: `0x${string}` | null;
  chainId: number | null;
  onStudio: boolean;
  error: ClientError | null;
  connect: () => Promise<void>;
  /** EIP-1193 has no disconnect; this only forgets the account inside this app. */
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
}

const Ctx = createContext<WalletState | null>(null);
const FORGET_KEY = "rg:wallet:forgotten";

function safeStorage(op: () => void) {
  try {
    op();
  } catch {
    /* storage unavailable: behave as session-only */
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("disconnected");
  const [address, setAddress] = useState<`0x${string}` | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [error, setError] = useState<ClientError | null>(null);
  const forgotten = useRef(false);

  const apply = useCallback((accounts: string[]) => {
    const first = accounts[0];
    if (first && isAddress(first, { strict: false }) && !forgotten.current) {
      setAddress(getAddress(first));
      setStatus("connected");
    } else {
      setAddress(null);
      setStatus(getProvider() ? "disconnected" : "unavailable");
    }
  }, []);

  // initial detection (never prompts)
  useEffect(() => {
    const p = getProvider();
    if (!p) {
      setStatus("unavailable");
      return;
    }
    safeStorage(() => {
      forgotten.current = localStorage.getItem(FORGET_KEY) === "1";
    });
    let alive = true;
    (async () => {
      try {
        const [accounts, id] = await Promise.all([getAuthorizedAccounts(p), getChainId(p)]);
        if (!alive) return;
        setChainId(id);
        apply(accounts);
      } catch (e) {
        if (alive) setError(classifyClientError(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [apply]);

  // account / network / disconnect events
  useEffect(() => {
    const p = getProvider();
    if (!p?.on) return;
    const onAccounts = (accounts: string[]) => apply(Array.isArray(accounts) ? accounts : []);
    const onChain = (id: string) => setChainId(typeof id === "string" ? parseInt(id, 16) : null);
    const onDisconnect = () => {
      setAddress(null);
      setStatus("disconnected");
    };
    p.on("accountsChanged", onAccounts);
    p.on("chainChanged", onChain);
    p.on("disconnect", onDisconnect);
    return () => {
      p.removeListener?.("accountsChanged", onAccounts);
      p.removeListener?.("chainChanged", onChain);
      p.removeListener?.("disconnect", onDisconnect);
    };
  }, [apply]);

  const connect = useCallback(async () => {
    const p = getProvider();
    if (!p) {
      setStatus("unavailable");
      return;
    }
    setError(null);
    setStatus("connecting");
    forgotten.current = false;
    safeStorage(() => localStorage.removeItem(FORGET_KEY));
    try {
      const accounts = await requestAccounts(p);
      setChainId(await getChainId(p));
      apply(accounts);
    } catch (e) {
      setError(classifyClientError(e));
      setStatus("disconnected");
    }
  }, [apply]);

  const disconnect = useCallback(() => {
    forgotten.current = true;
    safeStorage(() => localStorage.setItem(FORGET_KEY, "1"));
    setAddress(null);
    setStatus(getProvider() ? "disconnected" : "unavailable");
  }, []);

  const switchNetwork = useCallback(async () => {
    const p = getProvider();
    if (!p) return;
    setError(null);
    try {
      await switchToStudio(p);
      setChainId(await getChainId(p));
    } catch (e) {
      setError(classifyClientError(e));
    }
  }, []);

  const value = useMemo<WalletState>(
    () => ({ status, address, chainId, onStudio: chainId === NETWORK.chainId, error, connect, disconnect, switchNetwork }),
    [status, address, chainId, error, connect, disconnect, switchNetwork],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet(): WalletState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet must be used inside <WalletProvider>");
  return v;
}
