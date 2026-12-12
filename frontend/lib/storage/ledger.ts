import { STORAGE_SCOPE } from "../config";

/**
 * Local operation ledger: remembers which writes THIS browser sent, with the exact transaction hash,
 * so a reload/tab close never loses the link between an operation and its transaction, and so the UI
 * can refuse to resubmit while a previous attempt is unresolved.
 * It stores no keys/secrets. Review text is NOT stored (only its SHA-256), the chain keeps the text.
 */
export type LedgerKind = "submit" | "evaluate";
export type LedgerStage = "awaiting_wallet" | "submitted" | "rejected_in_wallet" | "send_failed";

export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  owner: string;
  nonce: string;
  subject?: string;
  textSha256?: string;
  /** exact transaction hash returned by the SDK after submission */
  txHash?: string;
  stage: LedgerStage;
  /** true when the wallet may have broadcast a transaction whose hash we never received */
  ambiguous?: boolean;
  error?: string;
  /** last terminal outcome seen for this tx (TxPhaseKind) */
  outcome?: string;
  createdAt: number;
  updatedAt: number;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;
const STAGES: LedgerStage[] = ["awaiting_wallet", "submitted", "rejected_in_wallet", "send_failed"];
const MAX_ENTRIES = 200;

function isEntry(v: unknown): v is LedgerEntry {
  if (typeof v !== "object" || v === null) return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    (e.kind === "submit" || e.kind === "evaluate") &&
    typeof e.owner === "string" &&
    typeof e.nonce === "string" &&
    typeof e.stage === "string" &&
    STAGES.includes(e.stage as LedgerStage) &&
    typeof e.createdAt === "number" &&
    typeof e.updatedAt === "number" &&
    (e.txHash === undefined || (typeof e.txHash === "string" && /^0x[0-9a-fA-F]{64}$/.test(e.txHash)))
  );
}

function newId(): string {
  const b = new Uint8Array(8);
  globalThis.crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function createLedger(storage: StorageLike | null, key = `rg:ledger:v1:${STORAGE_SCOPE}`) {
  let entries: LedgerEntry[] = [];
  let persistent = !!storage;
  const listeners = new Set<() => void>();

  const load = () => {
    if (!storage) return;
    try {
      const raw = storage.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      entries = Array.isArray(parsed) ? parsed.filter(isEntry) : [];
    } catch {
      entries = [];
    }
  };
  const save = () => {
    entries = entries.slice(-MAX_ENTRIES);
    if (storage) {
      try {
        storage.setItem(key, JSON.stringify(entries));
        persistent = true;
      } catch {
        persistent = false; // quota / private mode: keep working in memory, tell the UI
      }
    }
    listeners.forEach((l) => l());
  };
  const patch = (id: string, p: Partial<LedgerEntry>) => {
    entries = entries.map((e) => (e.id === id ? { ...e, ...p, updatedAt: Date.now() } : e));
    save();
  };
  load();

  return {
    /** stable reference until something changes (required by useSyncExternalStore) */
    getSnapshot: () => entries,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    reload() {
      load();
      listeners.forEach((l) => l());
    },
    isPersistent: () => persistent,
    /** Records the intent BEFORE the wallet is invoked. */
    createIntent(i: Pick<LedgerEntry, "kind" | "owner" | "nonce" | "subject" | "textSha256">): LedgerEntry {
      const now = Date.now();
      const entry: LedgerEntry = { id: newId(), ...i, stage: "awaiting_wallet", createdAt: now, updatedAt: now };
      entries = [...entries, entry];
      save();
      return entry;
    },
    /** Called immediately when the SDK returns the hash. */
    attachHash(id: string, txHash: string) {
      patch(id, { txHash, stage: "submitted", ambiguous: false, error: undefined });
    },
    fail(id: string, stage: "rejected_in_wallet" | "send_failed", error: string, ambiguous = false) {
      patch(id, { stage, error, ambiguous });
    },
    setOutcome(id: string, outcome: string) {
      const cur = entries.find((e) => e.id === id);
      if (cur && cur.outcome !== outcome) patch(id, { outcome });
    },
    remove(id: string) {
      entries = entries.filter((e) => e.id !== id);
      save();
    },
    forRecord(owner: string, nonce: string) {
      return entries.filter((e) => e.owner.toLowerCase() === owner.toLowerCase() && e.nonce === nonce);
    },
    /** An unresolved attempt of the same kind for the same record: must block a new submission. */
    findBlocking(kind: LedgerKind, owner: string, nonce: string): LedgerEntry | undefined {
      return entries.find(
        (e) =>
          e.kind === kind &&
          e.owner.toLowerCase() === owner.toLowerCase() &&
          e.nonce === nonce &&
          ((e.stage === "awaiting_wallet") || (e.stage === "send_failed" && e.ambiguous === true) || (e.stage === "submitted" && !e.outcome)),
      );
    },
  };
}

function browserStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    const s = window.localStorage;
    s.getItem("rg:probe");
    return s;
  } catch {
    return null;
  }
}

export const ledger = createLedger(browserStorage());

if (typeof window !== "undefined") {
  window.addEventListener("storage", (ev) => {
    if (ev.key && ev.key.startsWith("rg:ledger:")) ledger.reload();
  });
}
