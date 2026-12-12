import { NETWORK } from "../config";
import type { Eip1193Provider } from "./clients";

/** Thin EIP-1193 helpers. Never requests, reads or stores private keys or seed phrases. */

export function getProvider(): Eip1193Provider | null {
  if (typeof window === "undefined") return null;
  return window.ethereum ?? null;
}

export class WalletError extends Error {
  code?: number;
  constructor(message: string, code?: number) {
    super(message);
    this.name = "WalletError";
    this.code = code;
  }
}

export async function requestAccounts(p: Eip1193Provider): Promise<string[]> {
  const res = await p.request({ method: "eth_requestAccounts" });
  return Array.isArray(res) ? (res as string[]) : [];
}

/** Does not prompt the user. Empty array when the wallet is locked or the site is not authorized. */
export async function getAuthorizedAccounts(p: Eip1193Provider): Promise<string[]> {
  const res = await p.request({ method: "eth_accounts" });
  return Array.isArray(res) ? (res as string[]) : [];
}

export async function getChainId(p: Eip1193Provider): Promise<number | null> {
  const res = await p.request({ method: "eth_chainId" });
  if (typeof res === "string") return parseInt(res, 16);
  if (typeof res === "number") return res;
  return null;
}

export function chainParams() {
  return {
    chainId: NETWORK.chainIdHex,
    chainName: NETWORK.name,
    nativeCurrency: NETWORK.currency,
    rpcUrls: [NETWORK.rpcUrl],
    blockExplorerUrls: [NETWORK.explorerUrl],
  };
}

/** Switches the wallet to Studio, adding the network first if the wallet does not know it (error 4902). */
export async function switchToStudio(p: Eip1193Provider): Promise<void> {
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: NETWORK.chainIdHex }] });
  } catch (e) {
    const code = (e as { code?: number })?.code;
    if (code === 4902 || /unrecognized chain|not been added/i.test(String((e as Error)?.message))) {
      await p.request({ method: "wallet_addEthereumChain", params: [chainParams()] });
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: NETWORK.chainIdHex }] });
      return;
    }
    throw e;
  }
}
