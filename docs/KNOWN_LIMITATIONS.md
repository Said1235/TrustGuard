# Known limitations

**Not verified live (no network/wallet in the build environment)**
1. No read against the real Studio RPC, no signing with a real wallet, no real transaction. Tests use simulated clients and wallets; **they do not prove real consensus**.
2. That the code deployed at `0x4D0B…4C09` is identical to the local file (see DEPLOYED_CONTRACT_VERIFICATION.md).
3. The exact shape of a failed transaction's receipt on Studio: the contract code (`[EXPECTED] …`) is extracted from the leader receipt with a tolerant search (text/hex/base64). If it is not found, a generic failure is shown without inventing a cause.
4. That the hash returned by the SDK is the one the explorer indexes (the `/tx/<hash>` URL pattern was observed on the explorer's own links; the link is labelled "Look up on the explorer").
5. Visual rendering and responsive layout in a real browser: none was available (no screenshots). Prerendering (HTTP 200, HTML, headers) and jsdom DOM tests were verified, not the look at 375/768/1280/1440/1920 px. The design uses grid/flex with `overflow-wrap` and panels sized with `min(…, 94vw)`, but **please review it visually**.

**From the contract / network (not modified)**
6. Records cannot be listed or searched: "My records" is the browser's local memory (lost if you clear data); to see someone else's record you need the owner and nonce.
7. Only the owner can evaluate. An evaluated record is immutable.
8. The fee estimate for `evaluate_review` simulates the call (it can be slow or fail); the app then offers to send "without an estimate".
9. Studio is a development environment; its state can be reset.

**From the app**
10. If the SDK throws after the wallet broadcast the tx but before returning the hash, the hash is lost; resending is blocked and the UI explains how to check.
11. Several wallets: `window.ethereum` is used (no EIP-6963). The GenLayer Snap is not installed.
12. Tracking never gives up: it keeps polling while the tab is open and resumes on return.
13. Transaction Kit not evaluated. No browser E2E tests.
14. The CSP allows `'unsafe-inline'` for scripts/styles because Next.js needs it to hydrate.
