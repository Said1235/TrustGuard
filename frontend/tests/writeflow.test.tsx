import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  wallet: { status: "connected", address: "0xaBC0000000000000000000000000000000000001", chainId: 61999, onStudio: true } as any,
  client: { estimateTransactionFeesForWrite: vi.fn(), writeContract: vi.fn() },
}));
vi.mock("@/lib/genlayer/WalletProvider", () => ({ useWallet: () => h.wallet }));
vi.mock("@/lib/genlayer/clients", () => ({ createWriteClient: () => h.client, getReadClient: () => ({}) }));

import { useWriteFlow, type WriteParams } from "@/lib/hooks/useWriteFlow";
import { CONTRACT_ADDRESS } from "@/lib/config";
import { ledger } from "@/lib/storage/ledger";

const OWNER = "0xaBC0000000000000000000000000000000000001";
const HASH = "0x" + "c".repeat(64);
const P: WriteParams = { kind: "submit", functionName: "submit_review", args: ["Subject", "n1", "Text"], owner: OWNER, nonce: "n1", subject: "Subject", textSha256: "ab".repeat(32) };
const quote = { feeValue: 123n, distribution: { d: 1 }, policy: { enabled: true } };

const reset = () => { ledger.getSnapshot().forEach((e) => ledger.remove(e.id)); };
beforeEach(() => {
  reset();
  h.wallet = { status: "connected", address: OWNER, chainId: 61999, onStudio: true };
  h.client.estimateTransactionFeesForWrite.mockReset().mockResolvedValue(quote);
  h.client.writeContract.mockReset().mockResolvedValue(HASH);
});

describe("TX: write pipeline", () => {
  it("prepare estimates fees and stops at 'review'; nothing is sent or persisted yet", async () => {
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    expect(result.current.stage).toBe("review");
    expect(result.current.quote?.feeValue).toBe(123n);
    expect(h.client.writeContract).not.toHaveBeenCalled();
    expect(ledger.getSnapshot()).toHaveLength(0);
    expect(h.client.estimateTransactionFeesForWrite).toHaveBeenCalledWith(expect.objectContaining({ address: CONTRACT_ADDRESS, functionName: "submit_review", args: P.args }));
  });

  it("confirm sends exactly the contract call with the estimated fees and persists the hash", async () => {
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    await act(() => result.current.confirm());
    expect(h.client.writeContract).toHaveBeenCalledTimes(1);
    expect(h.client.writeContract).toHaveBeenCalledWith({ address: CONTRACT_ADDRESS, functionName: "submit_review", args: P.args, value: 0n, fees: { distribution: { d: 1 }, feeValue: 123n } });
    expect(result.current.stage).toBe("submitted");
    expect(ledger.getSnapshot()[0]).toMatchObject({ kind: "submit", nonce: "n1", txHash: HASH, stage: "submitted", textSha256: P.textSha256 });
  });

  it("the intent is in the ledger BEFORE the wallet resolves", async () => {
    let release!: (v: string) => void;
    h.client.writeContract.mockImplementation(() => new Promise<string>((r) => { release = r; }));
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    let pending!: Promise<void>;
    act(() => { pending = result.current.confirm(); });
    expect(result.current.stage).toBe("awaiting_wallet");
    expect(ledger.getSnapshot()[0]).toMatchObject({ stage: "awaiting_wallet" });
    expect(ledger.getSnapshot()[0].txHash).toBeUndefined();
    await act(async () => { release(HASH); await pending; });
    expect(ledger.getSnapshot()[0].txHash).toBe(HASH);
  });

  it("a double click cannot send twice", async () => {
    let release!: (v: string) => void;
    h.client.writeContract.mockImplementation(() => new Promise<string>((r) => { release = r; }));
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    let a!: Promise<void>, b!: Promise<void>;
    act(() => { a = result.current.confirm(); b = result.current.confirm(); });
    await act(async () => { release(HASH); await Promise.all([a, b]); });
    expect(h.client.writeContract).toHaveBeenCalledTimes(1);
    expect(ledger.getSnapshot()).toHaveLength(1);
    expect(result.current.stage).toBe("submitted");
    expect(result.current.error).toBeNull(); // the ignored second click is not reported as an error
  });

  it("user rejection: no tx, ledger marks it, and a new attempt is allowed", async () => {
    h.client.writeContract.mockRejectedValue(Object.assign(new Error("User rejected the request."), { code: 4001 }));
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    await act(() => result.current.confirm());
    expect(result.current.stage).toBe("failed");
    expect(result.current.error?.kind).toBe("user_rejected");
    expect(ledger.getSnapshot()[0]).toMatchObject({ stage: "rejected_in_wallet" });
    expect(ledger.findBlocking("submit", OWNER, "n1")).toBeUndefined();
    act(() => result.current.reset());
    await act(() => result.current.prepare(P));
    expect(result.current.stage).toBe("review");
  });

  it("timeout after the wallet was invoked is AMBIGUOUS: it is never auto-retried and blocks a blind resend", async () => {
    h.client.writeContract.mockRejectedValue(new Error("request timed out"));
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    await act(() => result.current.confirm());
    expect(h.client.writeContract).toHaveBeenCalledTimes(1);
    expect(result.current.error?.kind).toBe("timeout");
    expect(ledger.getSnapshot()[0]).toMatchObject({ stage: "send_failed", ambiguous: true });
    act(() => result.current.reset());
    await act(() => result.current.prepare(P));
    expect(result.current.stage).toBe("failed");
    expect(result.current.error?.message).toMatch(/never confirmed whether it was sent/);
    expect(h.client.estimateTransactionFeesForWrite).toHaveBeenCalledTimes(1); // no new estimate, nothing new sent
  });

  it("an unresolved earlier tx for the same record blocks a second submission", async () => {
    const e = ledger.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    ledger.attachHash(e.id, HASH);
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    expect(result.current.stage).toBe("failed");
    expect(result.current.error?.message).toMatch(/unresolved transaction for this operation/);
    expect(h.client.writeContract).not.toHaveBeenCalled();
  });

  it("wrong network: nothing is estimated or sent", async () => {
    h.wallet = { ...h.wallet, chainId: 4221, onStudio: false };
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    expect(result.current.error?.kind).toBe("wrong_network");
    expect(h.client.estimateTransactionFeesForWrite).not.toHaveBeenCalled();
    expect(h.client.writeContract).not.toHaveBeenCalled();
  });

  it("disconnected wallet and non-owner are refused before any RPC", async () => {
    h.wallet = { status: "disconnected", address: null, chainId: null, onStudio: false };
    const a = renderHook(() => useWriteFlow());
    await act(() => a.result.current.prepare(P));
    expect(a.result.current.stage).toBe("failed");
    h.wallet = { status: "connected", address: "0xDEF0000000000000000000000000000000000002", chainId: 61999, onStudio: true };
    const b = renderHook(() => useWriteFlow());
    await act(() => b.result.current.prepare({ ...P, kind: "evaluate", functionName: "evaluate_review", args: [OWNER, "n1"] }));
    expect(b.result.current.error?.message).toMatch(/Only the record owner/);
    expect(h.client.writeContract).not.toHaveBeenCalled();
  });

  it("fee estimation failure: the user still decides; the SDK is called WITHOUT invented fees", async () => {
    h.client.estimateTransactionFeesForWrite.mockRejectedValue(new Error("Failed to fetch"));
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    expect(result.current.stage).toBe("review");
    expect(result.current.quote).toBeNull();
    expect(result.current.quoteError?.kind).toBe("network");
    await act(() => result.current.confirm());
    expect(h.client.writeContract.mock.calls[0][0]).not.toHaveProperty("fees");
  });

  it("a Studio that is not charging fees is reported as such", async () => {
    h.client.estimateTransactionFeesForWrite.mockResolvedValue({ feeValue: 0n, distribution: {}, policy: { enabled: false } });
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    expect(result.current.quote?.charging).toBe(false);
  });

  it("insufficient funds surfaces as such and leaves no hash", async () => {
    h.client.writeContract.mockRejectedValue(new Error("insufficient funds for transfer"));
    const { result } = renderHook(() => useWriteFlow());
    await act(() => result.current.prepare(P));
    await act(() => result.current.confirm());
    expect(result.current.error?.kind).toBe("insufficient_funds");
    expect(ledger.getSnapshot()[0].txHash).toBeUndefined();
  });
});
