"use client";
import { useSyncExternalStore } from "react";
import { ledger, type LedgerEntry } from "../storage/ledger";

const EMPTY: LedgerEntry[] = [];

export function useLedgerEntries(): LedgerEntry[] {
  return useSyncExternalStore(ledger.subscribe, ledger.getSnapshot, () => EMPTY);
}
