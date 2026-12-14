import { describe, expect, it } from "vitest";
import { formatGen } from "@/lib/genlayer/fees";

describe("fee display never invents or hides amounts", () => {
  it.each([
    [0n, "0 GEN"],
    [1n, "< 0.000001 GEN"],
    [999_999_999_999n, "< 0.000001 GEN"],
    [1_000_000_000_000n, "0.000001 GEN"],
    [1_500_000_000_000_000_000n, "1.5 GEN"],
    [2_000_000_000_000_000_000n, "2 GEN"],
    [123_456_789_000_000_000n, "0.123456 GEN"],
  ])("%s wei -> %s", (wei, out) => expect(formatGen(wei)).toBe(out));
});
