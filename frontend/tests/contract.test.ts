import { describe, expect, it, vi } from "vitest";
import { getAddress } from "viem";
import { CONTRACT_ADDRESS } from "@/lib/config";
import { readPolicy, readReview, RecordMismatchError } from "@/lib/reviewguard/contract";
import { finalityBadge } from "@/lib/hooks/useReview";
import type { ReviewReadResult } from "@/lib/reviewguard/types";

const OWNER = getAddress("0xabc0000000000000000000000000000000000001"); // EIP-55 checksum form
const raw = (over = {}) => ({
  found: true, key: `${OWNER}:n1`, owner: OWNER, nonce: "n1", subject: "S", text: "hola", source_sha256: "a".repeat(64),
  policy_version: "RG-POLICY-1", state: "SUBMITTED", assessment_state: "", classification: "", findings: [], result_hash: "", notice: "N", ...over,
});
const fake = (impl: (a: any) => unknown) => ({ readContract: vi.fn(async (a) => impl(a)) }) as any;

describe("CTR/READ: reads use the real contract address, methods and explicit snapshots", () => {
  it("get_review: exact address, method, args and the requested snapshot", async () => {
    const c = fake(() => raw());
    await readReview(c, OWNER.toLowerCase(), "n1", "final");
    await readReview(c, OWNER, "n1", "nonfinal");
    expect(c.readContract).toHaveBeenNthCalledWith(1, { address: CONTRACT_ADDRESS, functionName: "get_review", args: [OWNER, "n1"], transactionHashVariant: "latest-final" });
    expect(c.readContract.mock.calls[1][0].transactionHashVariant).toBe("latest-nonfinal");
  });
  it("invalid owner is rejected locally, no RPC call", async () => {
    const c = fake(() => raw());
    await expect(readReview(c, "0x12", "n1", "nonfinal")).rejects.toThrow();
    expect(c.readContract).not.toHaveBeenCalled();
  });
  it("empty result: found=false is returned as not-found, not as an error or zero", async () => {
    const r = await readReview(fake(() => ({ found: false, key: "k", notice: "n" })), OWNER, "n1", "nonfinal");
    expect(r).toEqual({ found: false, key: "k", notice: "n" });
  });
  it("identity: a record for a different owner/nonce is refused (RecordMismatchError)", async () => {
    await expect(readReview(fake(() => raw({ nonce: "other", key: `${OWNER}:other` })), OWNER, "n1", "nonfinal")).rejects.toBeInstanceOf(RecordMismatchError);
    const other = getAddress("0xdef0000000000000000000000000000000000002");
    await expect(readReview(fake(() => raw({ owner: other, key: `${other}:n1` })), OWNER, "n1", "nonfinal")).rejects.toBeInstanceOf(RecordMismatchError);
  });
  it("RPC failure and malformed payload surface as errors (never as empty success)", async () => {
    await expect(readReview({ readContract: async () => { throw new TypeError("Failed to fetch"); } } as any, OWNER, "n1", "nonfinal")).rejects.toThrow("Failed to fetch");
    await expect(readReview(fake(() => "garbage"), OWNER, "n1", "nonfinal")).rejects.toThrow();
    await expect(readReview(fake(() => null), OWNER, "n1", "nonfinal")).rejects.toThrow();
  });
  it("get_policy parses the live policy", async () => {
    const c = fake(() => ({ policy_version: "RG-POLICY-1", reason_codes: ["A"], classifications: ["B"], max_review_chars: 2000, max_review_bytes: 4000, max_subject_chars: 120, max_nonce_chars: 64, max_findings: 4, min_quote_chars: 8, max_quote_chars: 200, notice: "n" }));
    expect((await readPolicy(c)).maxReviewChars).toBe(2000);
    expect(c.readContract.mock.calls[0][0]).toMatchObject({ functionName: "get_policy", args: [] });
  });
});

describe("READ: finality badge never claims 'final' without evidence", () => {
  const r = (state: "SUBMITTED" | "EVALUATED", hash = ""): ReviewReadResult => ({ found: true, key: "k", owner: "o", nonce: "n", subject: "s", text: "t", sourceSha256: "x", policyVersion: "p", state, assessmentState: "", classification: "", findings: [], resultHash: hash, notice: "" });
  const nf: ReviewReadResult = { found: false, key: "k", notice: "" };
  it("no data / not found -> none", () => { expect(finalityBadge(undefined, undefined, false)).toBe("none"); expect(finalityBadge(nf, nf, false)).toBe("none"); });
  it("final read errored or missing -> unverified", () => { expect(finalityBadge(r("SUBMITTED"), undefined, true)).toBe("unverified"); expect(finalityBadge(r("SUBMITTED"), undefined, false)).toBe("unverified"); });
  it("visible only in the non-final snapshot -> provisional", () => expect(finalityBadge(r("EVALUATED", "h"), nf, false)).toBe("provisional"));
  it("states differ between snapshots -> provisional", () => expect(finalityBadge(r("EVALUATED", "h"), r("SUBMITTED"), false)).toBe("provisional"));
  it("identical in both snapshots -> final", () => expect(finalityBadge(r("EVALUATED", "h"), r("EVALUATED", "h"), false)).toBe("final"));
});
