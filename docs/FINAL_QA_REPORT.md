# Final QA report

## Adversarial review (second pass)
| Finding | Status |
|---|---|
| The "Finalized" badge could go stale: polling stopped when the tx resolved, leaving a final-snapshot read older than finalization | **Fixed**: one last read of both snapshots when the last active tx resolves |
| A double click could reach `confirm` twice (only the ledger stopped it, as a side effect) | **Fixed**: explicit synchronous lock + test |
| `formatGen` showed "0 GEN" for tiny non-zero amounts | **Fixed** (`< 0.000001 GEN`) + tests |
| `NEXT_PUBLIC_EXPLORER_URL` was unvalidated (`javascript:` in an href) | **Fixed**: https only |
| A malformed `%` in the URL produced **HTTP 500** from the Next router (before any app code) | **Fixed** with `proxy.ts` → 400; verified with `next start` |
| The SDK's explorer for studionet is stale | Overridden with the project's explorer |
| `readContract` defaults to non-final | The snapshot is always requested explicitly |
| `client.connect()` installs a Snap | Not used; own add/switch |
| UI and docs were first delivered in Spanish by mistake | **Fixed**: everything is now English |

## Not fixable without changing the contract or infrastructure
- No transaction identifier inside the record; no record listing (see EXACT_RECORD_IDENTITY.md and KNOWN_LIMITATIONS.md).
- Possible loss of the hash if the SDK throws after the wallet broadcasts (mitigated by blocking and explaining).

## Acceptance criteria
| # | Criterion | Status |
|---|---|---|
| 1–2 | Repo and contract inspected/understood | ✔ (local contract = repo `main`, SHA-256 matches) |
| 3 | Deployed contract verified as far as possible | ◐ exists and deployed successfully; code/methods **not** verified |
| 4 | Real contract interface | ✔ 4 methods, signatures checked against the source |
| 5–6 | Correct network and SDK | ✔ Studio 61999, genlayer-js 2.0.0 read from the installed package |
| 7 | Wallet | ✔ logic tested with simulations; **no real wallet** |
| 8 | Reads with real data | ◐ implemented; **no real read** (no network) |
| 9–10 | Writes and tx tracked by exact hash | ✔ implemented and tested with simulations |
| 11–14 | Accepted≠finalized, no false success, exact identity, concurrency | ✔ tested |
| 15 | Loading/error/empty/success states | ✔ |
| 16–17 | Responsive and polished design | ✔ inspected in headless Chrome at 3 widths and overflow-checked at 8 (TRUSTGUARD_VISUAL_QA.md); Safari/Firefox not checked |
| 18 | Tests and build run | ✔ (186 tests, tsc, build, `next start`) |
| 19–20 | Limitations documented, independent review | ✔ |
