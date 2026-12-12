import { describe, expect, it } from "vitest";
import { classifyClientError, describeContractError, extractContractError } from "@/lib/reviewguard/errors";

describe("classifyClientError", () => {
  it("EIP-1193 user rejection (4001)", () => expect(classifyClientError({ code: 4001, message: "User rejected the request." }).kind).toBe("user_rejected"));
  it("pending wallet request (-32002)", () => expect(classifyClientError({ code: -32002, message: "Request already pending" }).kind).toBe("wallet_pending"));
  it("SDK chain mismatch", () => expect(classifyClientError(new Error("Wallet is on chain 1, expected 61999")).kind).toBe("wrong_network"));
  it("insufficient funds", () => expect(classifyClientError(new Error("insufficient funds for gas")).kind).toBe("insufficient_funds"));
  it("fee errors keep the on-chain name", () => {
    const e = classifyClientError(new Error("execution reverted (FeesDistributionMissing)"));
    expect(e.kind).toBe("fees");
    expect(e.message).toContain("FeesDistributionMissing");
  });
  it("contract revert from nested cause", () => {
    const e = classifyClientError({ message: "x", cause: { message: "UserError: [EXPECTED] NOT_OWNER" } });
    expect(e).toMatchObject({ kind: "contract", contract: { source: "EXPECTED", code: "NOT_OWNER" } });
  });
  it("network + timeout", () => {
    expect(classifyClientError(new TypeError("Failed to fetch")).kind).toBe("network");
    expect(classifyClientError(new Error("request timed out")).kind).toBe("timeout");
  });
  it("unknown stays unknown and keeps technical detail", () => {
    const e = classifyClientError(new Error("???"));
    expect(e.kind).toBe("unknown");
    expect(e.technical).toContain("???");
  });
});

describe("contract error codes", () => {
  it("finds the code in plain, hex and base64 payloads", () => {
    const s = "[EXPECTED] ALREADY_EVALUATED";
    expect(extractContractError(s)?.code).toBe("ALREADY_EVALUATED");
    expect(extractContractError("0x" + Buffer.from(s).toString("hex"))?.code).toBe("ALREADY_EVALUATED");
    expect(extractContractError(Buffer.from(s).toString("base64"))?.code).toBe("ALREADY_EVALUATED");
  });
  it("returns null when absent", () => expect(extractContractError("nothing here", null, undefined)).toBeNull());
  it("explains NONCE_USED and LLM_ERROR without inventing semantics", () => {
    expect(describeContractError({ source: "EXPECTED", code: "NONCE_USED" })).toMatch(/already exists/);
    expect(describeContractError({ source: "LLM_ERROR", code: "NOT_JSON" })).toMatch(/still SUBMITTED/);
    expect(describeContractError({ source: "EXPECTED", code: "SOMETHING_NEW" })).toContain("SOMETHING_NEW");
  });
});
