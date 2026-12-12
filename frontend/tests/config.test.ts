import { describe, expect, it } from "vitest";
import { DEFAULT_CONTRACT_ADDRESS, DEFAULT_EXPLORER_URL, DEFAULT_RPC_URL, STUDIO_CHAIN_ID, resolveConfig } from "@/lib/config";
import * as cfg from "@/lib/config";

describe("NET: network configuration is Studio (61999) and nothing else", () => {
  it("defaults match the official Studio values", () => {
    expect(cfg.NETWORK.chainId).toBe(61999);
    expect(cfg.NETWORK.chainIdHex).toBe("0xf22f");
    expect(cfg.NETWORK.rpcUrl).toBe("https://studio.genlayer.com/api");
    expect(cfg.NETWORK.explorerUrl).toBe("https://explorer-studio.genlayer.com");
    expect(cfg.NETWORK.currency.symbol).toBe("GEN");
    expect(cfg.CONTRACT_ADDRESS).toBe("0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09");
    expect(cfg.contractExplorerUrl).toBe("https://explorer-studio.genlayer.com/address/0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09");
    expect(cfg.NETWORK.sdkChain.id).toBe(61999); // SDK chain definition agrees with our constants
    expect(cfg.CONFIG_ISSUES).toEqual([]);
  });
  it("storage scope is namespaced by chain and contract", () => {
    expect(cfg.STORAGE_SCOPE).toBe(`61999:${cfg.CONTRACT_ADDRESS.toLowerCase()}`);
  });
  it("rejects a Bradbury / Studio-dev chain id (4221, 61997)", () => {
    for (const id of ["4221", "61997"]) {
      expect(resolveConfig({ NEXT_PUBLIC_GENLAYER_CHAIN_ID: id }).issues.map((i) => i.code)).toContain("WRONG_CHAIN_ID");
    }
    expect(resolveConfig({ NEXT_PUBLIC_GENLAYER_CHAIN_ID: String(STUDIO_CHAIN_ID) }).issues).toEqual([]);
  });
  it("rejects invalid contract address and non-https RPC", () => {
    expect(resolveConfig({ NEXT_PUBLIC_CONTRACT_ADDRESS: "0x123" }).issues.map((i) => i.code)).toContain("BAD_CONTRACT_ADDRESS");
    expect(resolveConfig({ NEXT_PUBLIC_GENLAYER_RPC_URL: "http://evil.example/api" }).issues.map((i) => i.code)).toContain("BAD_RPC_URL");
    expect(resolveConfig({ NEXT_PUBLIC_GENLAYER_RPC_URL: "javascript:alert(1)" }).issues.map((i) => i.code)).toContain("BAD_RPC_URL");
    expect(resolveConfig({ NEXT_PUBLIC_GENLAYER_RPC_URL: "http://localhost:4000/api" }).issues).toEqual([]);
  });
  it("falls back to defaults when env is empty", () => {
    const r = resolveConfig({});
    expect(r.rpcUrl).toBe(DEFAULT_RPC_URL);
    expect(r.explorerUrl).toBe(DEFAULT_EXPLORER_URL);
    expect(r.contractAddress).toBe(DEFAULT_CONTRACT_ADDRESS);
  });
});

describe("NET: explorer URL", () => {
  it("rejects non-https explorer links (no javascript:/http: hrefs)", () => {
    for (const bad of ["javascript:alert(1)", "http://explorer.example", "not a url"]) {
      const r = resolveConfig({ NEXT_PUBLIC_EXPLORER_URL: bad });
      expect(r.issues.map((i) => i.code)).toContain("BAD_EXPLORER_URL");
      expect(r.explorerUrl).toBe(DEFAULT_EXPLORER_URL);
    }
    expect(resolveConfig({ NEXT_PUBLIC_EXPLORER_URL: "https://explorer-studio.genlayer.com/" }).explorerUrl).toBe("https://explorer-studio.genlayer.com");
  });
});

describe("NET: explorer links", () => {
  it("tx link follows the explorer's /tx/<hash> pattern", () => {
    expect(cfg.txExplorerUrl("0xabc")).toBe("https://explorer-studio.genlayer.com/tx/0xabc");
  });
});
