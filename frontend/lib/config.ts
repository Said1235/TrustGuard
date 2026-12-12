import { studionet } from "genlayer-js/chains";
import { getAddress, isAddress } from "viem";

/**
 * Central, environment-aware configuration. This build targets GenLayer Studio ("studionet",
 * chain 61999) ONLY. Studio Next/Dev (61997), Bradbury (4221) and Localnet are different networks
 * with different consensus contracts and are deliberately not selectable here.
 */
export const DEFAULT_CONTRACT_ADDRESS = "0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09";
export const STUDIO_CHAIN_ID = 61999;
export const DEFAULT_RPC_URL = "https://studio.genlayer.com/api";
// The SDK's built-in explorer URL for studionet is stale; the official Studio explorer is this one.
export const DEFAULT_EXPLORER_URL = "https://explorer-studio.genlayer.com";

export interface ConfigIssue {
  code: "BAD_CONTRACT_ADDRESS" | "BAD_RPC_URL" | "BAD_EXPLORER_URL" | "WRONG_CHAIN_ID";
  message: string;
}

export function resolveConfig(env: Record<string, string | undefined>) {
  const issues: ConfigIssue[] = [];

  const addressRaw = (env.NEXT_PUBLIC_CONTRACT_ADDRESS || DEFAULT_CONTRACT_ADDRESS).trim();
  let contractAddress = DEFAULT_CONTRACT_ADDRESS as `0x${string}`;
  if (isAddress(addressRaw, { strict: false })) {
    contractAddress = getAddress(addressRaw);
  } else {
    issues.push({
      code: "BAD_CONTRACT_ADDRESS",
      message: `NEXT_PUBLIC_CONTRACT_ADDRESS is not a valid address: "${addressRaw}".`,
    });
  }

  const rpcRaw = (env.NEXT_PUBLIC_GENLAYER_RPC_URL || DEFAULT_RPC_URL).trim();
  let rpcUrl = DEFAULT_RPC_URL;
  try {
    const u = new URL(rpcRaw);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol === "https:" || (local && u.protocol === "http:")) rpcUrl = rpcRaw;
    else throw new Error("protocol");
  } catch {
    issues.push({ code: "BAD_RPC_URL", message: `NEXT_PUBLIC_GENLAYER_RPC_URL is not a valid https URL: "${rpcRaw}".` });
  }

  const chainEnv = env.NEXT_PUBLIC_GENLAYER_CHAIN_ID?.trim();
  if (chainEnv && Number(chainEnv) !== STUDIO_CHAIN_ID) {
    issues.push({
      code: "WRONG_CHAIN_ID",
      message: `NEXT_PUBLIC_GENLAYER_CHAIN_ID=${chainEnv}, but this app is built for Studio only (${STUDIO_CHAIN_ID}).`,
    });
  }

  const explorerRaw = (env.NEXT_PUBLIC_EXPLORER_URL || DEFAULT_EXPLORER_URL).trim().replace(/\/+$/, "");
  let explorerUrl = DEFAULT_EXPLORER_URL;
  try {
    if (new URL(explorerRaw).protocol !== "https:") throw new Error("protocol");
    explorerUrl = explorerRaw;
  } catch {
    issues.push({ code: "BAD_EXPLORER_URL", message: `NEXT_PUBLIC_EXPLORER_URL is not a valid https URL: "${explorerRaw}".` });
  }

  return { contractAddress, rpcUrl, explorerUrl, issues };
}

const resolved = resolveConfig({
  NEXT_PUBLIC_CONTRACT_ADDRESS: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS,
  NEXT_PUBLIC_GENLAYER_RPC_URL: process.env.NEXT_PUBLIC_GENLAYER_RPC_URL,
  NEXT_PUBLIC_GENLAYER_CHAIN_ID: process.env.NEXT_PUBLIC_GENLAYER_CHAIN_ID,
  NEXT_PUBLIC_EXPLORER_URL: process.env.NEXT_PUBLIC_EXPLORER_URL,
});

export const CONTRACT_ADDRESS = resolved.contractAddress;
export const CONFIG_ISSUES = resolved.issues;

export const NETWORK = {
  key: "studionet" as const,
  chainId: STUDIO_CHAIN_ID,
  chainIdHex: `0x${STUDIO_CHAIN_ID.toString(16)}`,
  name: "GenLayer Studio",
  rpcUrl: resolved.rpcUrl,
  explorerUrl: resolved.explorerUrl,
  currency: { name: "GEN Token", symbol: "GEN", decimals: 18 },
  // consensus contract comes from the SDK chain definition, never hard-coded here
  sdkChain: studionet,
};

export const contractExplorerUrl = `${NETWORK.explorerUrl}/address/${CONTRACT_ADDRESS}`;

/** URL pattern observed on the Studio explorer's own links (/tx/<hash>). Whether the hash returned by the SDK is the one the explorer indexes could not be verified offline. */
export const txExplorerUrl = (hash: string) => `${NETWORK.explorerUrl}/tx/${hash}`;

/** Namespace for local persistence, so a different network/contract never mixes records. */
export const STORAGE_SCOPE = `${NETWORK.chainId}:${CONTRACT_ADDRESS.toLowerCase()}`;
