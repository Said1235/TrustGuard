import { beforeEach, describe, expect, it } from "vitest";
import { createLedger } from "@/lib/storage/ledger";

class MemStore {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
}
const H1 = "0x" + "a".repeat(64);
const OWNER = "0xAbC0000000000000000000000000000000000001";

describe("REC: ledger persistence and recovery", () => {
  let store: MemStore;
  beforeEach(() => { store = new MemStore(); });

  it("persists the intent BEFORE the wallet is invoked, and the hash as soon as it is known", () => {
    const l = createLedger(store, "k");
    const e = l.createIntent({ kind: "submit", owner: OWNER, nonce: "n1", subject: "S", textSha256: "ff" });
    expect(JSON.parse(store.getItem("k")!)[0]).toMatchObject({ id: e.id, stage: "awaiting_wallet" });
    l.attachHash(e.id, H1);
    expect(JSON.parse(store.getItem("k")!)[0]).toMatchObject({ stage: "submitted", txHash: H1 });
  });

  it("a 'reload' (new ledger instance) recovers the exact tx hash and still blocks a duplicate submit", () => {
    const a = createLedger(store, "k");
    const e = a.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    a.attachHash(e.id, H1);
    const b = createLedger(store, "k"); // new page load
    expect(b.getSnapshot()[0].txHash).toBe(H1);
    expect(b.findBlocking("submit", OWNER.toLowerCase(), "n1")?.id).toBe(e.id);
    expect(b.findBlocking("submit", OWNER, "n2")).toBeUndefined();
    expect(b.findBlocking("evaluate", OWNER, "n1")).toBeUndefined();
  });

  it("a terminal outcome releases the block; a rejected-in-wallet attempt never blocks", () => {
    const l = createLedger(store, "k");
    const a = l.createIntent({ kind: "evaluate", owner: OWNER, nonce: "n1" });
    l.attachHash(a.id, H1);
    expect(l.findBlocking("evaluate", OWNER, "n1")).toBeTruthy();
    l.setOutcome(a.id, "failed_execution");
    expect(l.findBlocking("evaluate", OWNER, "n1")).toBeUndefined();
    const b = l.createIntent({ kind: "evaluate", owner: OWNER, nonce: "n1" });
    l.fail(b.id, "rejected_in_wallet", "rechazado");
    expect(l.findBlocking("evaluate", OWNER, "n1")).toBeUndefined();
  });

  it("an ambiguous send failure (wallet may have broadcast) keeps blocking until discarded", () => {
    const l = createLedger(store, "k");
    const a = l.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    l.fail(a.id, "send_failed", "timeout", true);
    expect(l.findBlocking("submit", OWNER, "n1")).toBeTruthy();
    l.remove(a.id);
    expect(l.findBlocking("submit", OWNER, "n1")).toBeUndefined();
  });

  it("an intent left 'awaiting_wallet' across a reload blocks a blind resend", () => {
    const a = createLedger(store, "k");
    a.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    expect(createLedger(store, "k").findBlocking("submit", OWNER, "n1")).toBeTruthy();
  });

  it("tolerates corrupted storage, drops malformed entries and bad hashes", () => {
    store.setItem("k", "{not json");
    expect(createLedger(store, "k").getSnapshot()).toEqual([]);
    store.setItem("k", JSON.stringify([{ id: "x" }, { id: "y", kind: "submit", owner: OWNER, nonce: "n", stage: "submitted", txHash: "0xZZ", createdAt: 1, updatedAt: 1 }]));
    expect(createLedger(store, "k").getSnapshot()).toEqual([]);
  });

  it("keeps working in memory (and reports it) when storage throws", () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    const l = createLedger(broken, "k");
    const e = l.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    l.attachHash(e.id, H1);
    expect(l.isPersistent()).toBe(false);
    expect(l.getSnapshot()[0].txHash).toBe(H1);
  });

  it("notifies subscribers and returns a stable snapshot between changes", () => {
    const l = createLedger(store, "k");
    let n = 0;
    const off = l.subscribe(() => n++);
    const s1 = l.getSnapshot();
    expect(l.getSnapshot()).toBe(s1);
    l.createIntent({ kind: "submit", owner: OWNER, nonce: "n1" });
    expect(n).toBe(1);
    expect(l.getSnapshot()).not.toBe(s1);
    off();
  });

  it("never stores the review text (only its hash)", () => {
    const l = createLedger(store, "k");
    l.createIntent({ kind: "submit", owner: OWNER, nonce: "n1", subject: "S", textSha256: "ab".repeat(32) });
    expect(store.getItem("k")).not.toMatch(/"text"/);
  });
});
