# Test results

Run in the build environment (Node 22, vitest 5.1.2, jsdom):

| Check | Result |
|---|---|
| `npx tsc --noEmit` | OK, 0 errors |
| `npm test` (vitest) | **15 files, 186 tests, all passing** |
| `npm run build` (Next 16.5.1) | OK. Routes: `/`, `/policy` (static), `/review/[owner]/[nonce]` (dynamic), `Proxy` |
| Production server (`next start`) + `curl` | `/`, `/policy`, `/review/<address>/<nonce>` → 200; invalid owner link → 200 with "Invalid link"; malformed `%` → **400**; CSP, X-Frame-Options, nosniff headers present |
| ESLint | **Not configured** in the project (not run) |

**All tests use simulated wallets, clients and RPC. They do not prove real consensus or the real network.** Only the canonical-hash vectors were generated with the contract's real Python functions.

## Per file
`components` 30 · `brand` 7 · `wallet` 11 · `writeflow` 12 · `evidence` 24 · `tx` 24 · `errors` 11 · `contract` 11 · `parse` 12 · `identity` 10 · `ledger` 9 · `validate` 9 · `config` 7 · `fees` 7 · `proxy` 2.

## Coverage by requested category
- **NET**: Studio values, SDK consistent with constants, chain 4221/61997 rejected, non-https RPC/explorer rejected, network switch and add in wallet, wrong-network warning. *RPC down*: covered at read/tracking level (error + retry), not as a network test.
- **WAL**: not installed, not authorized (no prompt), connect, rejection (4001), account change, chain change, `disconnect`, remembered disconnect.
- **CTR**: exact address, method, args and snapshot; owner normalized; invalid/malformed read; empty result; record of a different `(owner, nonce)` rejected.
- **READ**: final/provisional/unverified badge, two snapshots, error ≠ empty, retry. *The loading state and the Refresh button are not asserted.*
- **TX**: estimate → review → confirm, intent before wallet, hash persisted, double click, rejection, ambiguous timeout, fees unavailable, insufficient funds, wrong network, non-owner; classification of every status (accepted ≠ finalized; ACCEPTED + FINISHED_WITH_ERROR = failure; undetermined). *Appeal*: status classification only.
- **REC**: ledger reload → same hash, duplicate blocking, corrupt/full storage, card after reload queries the same hash and never writes.
- **LOG**: exact identity, concurrency with two nonces, no false success (full table).
- **UI**: validation without premature writes, code-point counters, wallet states, evidence, local verification with tampering detected. *Layout is verified separately in a real browser: see TRUSTGUARD_VISUAL_QA.md.*
- **SEC**: contract text with HTML/scripts shown literally, unknown code not trusted, no key handling, configuration URLs validated, 400 on malformed URL encoding.

## Real verification still pending (needs your authorization)
Reads against Studio (`/policy`), and one register → evaluate cycle with a wallet holding Studio GEN.
