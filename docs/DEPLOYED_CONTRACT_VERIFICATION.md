# Deployed contract verification

Configured address: `0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09` (Studio).

## Verified (public Studio explorer page, fetched during the build)
- The address exists as a contract on `explorer-studio.genlayer.com`.
- A single transaction: the **deployment** `0xee8009807a858e07400450260e41fb39d2722349452babcce43024508d732e86`, type Deploy, status **FINALIZED**, GenVM result **SUCCESS**, consensus **Accepted**.
- Creator `0xf5cd45cc3bfA5f9f4F5c2e1166634f754A3BE79B`; created 2026-12-11.
- Consequence: **no records exist yet**; every read returns `found: false` until someone registers a review.

## NOT verified
- That the deployed code is byte-for-byte `ReviewGuard.py` (the transaction page renders client-side and showed no code).
- That the four methods respond on the network (no network access from the build environment: `studio.genlayer.com` does not resolve).
- No real write (needs your authorization and a wallet with Studio GEN).

## How to close this (30 s, with network)
1. `npm run dev`, open `/policy`: if it loads policy `RG-POLICY-1` and the limits, the contract responds and the schema is as expected.
2. Optional: call `get_policy` from the contract tab in Studio.
