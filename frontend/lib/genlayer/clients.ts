import { createClient } from "genlayer-js";
import { CONTRACT_ADDRESS, NETWORK } from "../config";

export interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
  on?: (event: string, handler: (...args: any[]) => void) => void;
  removeListener?: (event: string, handler: (...args: any[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider & { isMetaMask?: boolean };
  }
}

export type GenLayerReadClient = ReturnType<typeof createClient>;

let readClient: GenLayerReadClient | null = null;

/** Read-only client: no account, no wallet, talks to the Studio RPC (gen_* namespace via the SDK). */
export function getReadClient(): GenLayerReadClient {
  if (!readClient) readClient = createClient({ chain: NETWORK.sdkChain, endpoint: NETWORK.rpcUrl });
  return readClient;
}

/**
 * Write client bound to the connected account. With an address (not a local account object) the SDK
 * routes eth_sendTransaction/eth_signTransaction to the EIP-1193 provider and everything else to the RPC.
 */
export function createWriteClient(address: `0x${string}`, provider?: Eip1193Provider): GenLayerReadClient {
  return createClient({
    chain: NETWORK.sdkChain,
    endpoint: NETWORK.rpcUrl,
    account: address,
    ...(provider ? { provider: provider as never } : {}),
  });
}

export const contractArgs = { address: CONTRACT_ADDRESS } as const;
