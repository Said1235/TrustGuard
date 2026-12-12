import { formatEther } from "viem";
import type { GenLayerReadClient } from "./clients";
import { CONTRACT_ADDRESS } from "../config";

export interface FeeQuote {
  /** deposit (wei of GEN) that will be attached; `0n` on a gasless Studio */
  feeValue: bigint;
  /** from the network's current policy; false means Studio is currently not charging fees */
  charging: boolean;
  /** exactly what must be passed to writeContract({ fees }) */
  fees: { distribution: unknown; feeValue: bigint; messageAllocations?: unknown[] };
}

/**
 * Official estimator (genlayer-js 2.x): simulates the write and prices it with current network caps.
 * It is an ESTIMATE with headroom, not a guaranteed cost; unused budget is refunded at finalization.
 */
export async function estimateWriteFees(
  client: GenLayerReadClient,
  req: { functionName: string; args: string[]; account: `0x${string}` },
): Promise<FeeQuote> {
  const est = await client.estimateTransactionFeesForWrite({
    address: CONTRACT_ADDRESS,
    functionName: req.functionName,
    args: req.args,
    value: 0n,
    account: req.account as never,
  });
  return {
    feeValue: est.feeValue,
    charging: est.policy?.enabled ?? true,
    fees: {
      distribution: est.distribution,
      feeValue: est.feeValue,
      ...(est.messageAllocations ? { messageAllocations: est.messageAllocations } : {}),
    },
  };
}

/** Human GEN amount. Never rounds a non-zero amount down to "0 GEN". */
export function formatGen(wei: bigint): string {
  if (wei === 0n) return "0 GEN";
  if (wei < 1_000_000_000_000n) return "< 0.000001 GEN"; // below 1e-6 GEN
  const [i, d = ""] = formatEther(wei).split(".");
  const frac = d.slice(0, 6).replace(/0+$/, "");
  return `${i}${frac ? "." + frac : ""} GEN`;
}
