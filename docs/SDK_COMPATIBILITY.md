# SDK compatibility

## Installed versions (checked with `npm ls`)
`genlayer-js 2.0.0` · `viem 2.58.13` · `next 16.5.1` · `react 19.3.1` · `typescript 5.9.3` · `@tanstack/react-query 5.108.7` · `vitest 5.1.2`.

## Decisions
- **genlayer-js 2.0.0** (not the template's 1.x): the official 2026-11-23 notice says Studio v0.123 requires genlayer-js 2.0.0 for deploys/writes (older SDKs can only read). 2.1.0 and 2.2.0 exist (published 11-25 and 11-26); they were **not** adopted because the Studio notice names 2.0.0 and their compatibility was not verified. Upgrading is a one-line change when you decide.
- `viem` moves to `^2.29` because genlayer-js requires it.

## What was verified by reading the installed SDK (not only the docs)
- Exist and are used: `createClient`, `readContract` (`transactionHashVariant` option), `writeContract` (accepts `fees`), `estimateTransactionFeesForWrite`, `getTransaction`, `isSuccessful`, `transactionsStatusNumberToName` / `executionResultNumberToName`.
- `readContract` returns `jsonSafeReturn` by default: `Map` → object and integers ≤2^53−1 → `number` (larger → `string`). Parsing is strict about this.
- **The default read snapshot is `latest-nonfinal`** (provisional). The app always picks the snapshot explicitly (see READ_INTEGRATION.md).
- With `account` as an address, the SDK routes signing to `window.ethereum` and checks the wallet is on the right chain; otherwise it throws "Wallet is on chain…".
- On Studio, `writeContract` returns the hash after waiting for the EVM envelope receipt, and computes fees itself if none are passed; the app estimates them first and shows them.
- `client.connect('studionet')` is **not used**: it adds the network and also asks to install GenLayer's MetaMask *Snap*, which is unnecessary to operate. The app does its own add/switch with the SDK/project values.

## Transaction Kit
**Not evaluated or installed.** The official native flow of genlayer-js 2.0.0 was used (estimate → show → `writeContract({fees})`), which covers what is needed. Whether Transaction Kit supports Studio, and its presets, were not verified; it remains an optional improvement.
