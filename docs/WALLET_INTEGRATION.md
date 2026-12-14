# Wallet integration

Files: `lib/genlayer/{WalletProvider.tsx,wallet.ts,clients.ts}`.

- Injected EIP-1193 provider (`window.ethereum`). Private keys and seed phrases are never requested or stored (a test scans the code).
- On load, **no** permission is requested (`eth_accounts`); only "Connect wallet" calls `eth_requestAccounts`.
- States: no wallet (install link), disconnected, connecting, connected. User rejection (4001) and pending request (-32002) are shown as such.
- Events: `accountsChanged` (switches account, or disconnects on `[]`), `chainChanged`, `disconnect`.
- Network: if the chain ≠ 61999 a persistent header warning appears with a "Switch to GenLayer Studio" button (`wallet_switchEthereumChain`, plus `wallet_addEthereumChain` on error 4902). Writes are blocked; reads keep working.
- Short address in the header; full address and network in the account panel, with copy.
- "Disconnect" only makes the app forget the account (EIP-1193 has no disconnect); it is remembered across reloads and the UI says so.
- Connecting signs and sends nothing, and the UI says that too.
- Limitation: with several wallets installed, `window.ethereum` is used (no EIP-6963).
