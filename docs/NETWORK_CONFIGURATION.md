# Network configuration

**GenLayer Studio** (`studionet`) only. Centralized in `lib/config.ts`.

| Parameter | Value | Source |
|---|---|---|
| Chain ID | `61999` (`0xf22f`) | Project network notes + SDK `studionet.id` (they match; a test enforces it) |
| RPC | `https://studio.genlayer.com/api` | Project notes + SDK (match) |
| Explorer | `https://explorer-studio.genlayer.com` | Project notes. **The SDK ships a different, stale one** (`genlayer-explorer.vercel.app`): overridden |
| Currency | GEN (18 decimals) | SDK |
| Consensus contract | taken from the SDK chain definition (`sdkChain`), never hard-coded | SDK |

- `.env` variables: `NEXT_PUBLIC_CONTRACT_ADDRESS`, `NEXT_PUBLIC_GENLAYER_RPC_URL`, `NEXT_PUBLIC_EXPLORER_URL`, `NEXT_PUBLIC_GENLAYER_CHAIN_ID` (guard only: if it is not 61999 the app shows a configuration error). All are public; there are no secrets or keys.
- Validation: valid address, `https` RPC/explorer (`http` RPC only on localhost).
- **Not** used: Bradbury (4221, different RPC), Studio Next/Dev (61997), Localnet.
- Reads and fee estimates go through the SDK to the RPC (`gen_*`); the wallet signs via `eth_*`. No generic EVM provider is used for GenLayer-specific calls.
- Studio is a development environment; do not present its state as production. Studio v0.123 (live since 2026-11-23) requires fees on deploy/write and chain ID 61999.
- Wallet note: the app adds/switches to Studio with `wallet_addEthereumChain`/`wallet_switchEthereumChain`. If your wallet already has a "Studio" network with old values, replace them: a matching chain ID does not guarantee a correct RPC.
