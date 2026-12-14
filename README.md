# TrustGuard — AI-powered review intelligence grounded in verifiable evidence

Frontend (Next.js 16 + genlayer-js 2.0.0) for the **ReviewGuard** Intelligent Contract (the contract keeps its name and address), deployed on GenLayer Studio:
`0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09` · Studio network (chain 61999) · [explorer](https://explorer-studio.genlayer.com/address/0x4D0B31a274A3B2Aa24D6C9618372dE2d8Be84C09)

Built on `genlayer-project-boilerplate`. The contract was **not modified** (`contracts/ReviewGuard.py` is the reference copy, SHA-256 `007862c0…cd59a`).

## Run
```bash
cd frontend
npm install
cp .env.example .env.local      # public values; already point to Studio and the deployed contract
npm run dev                     # http://localhost:3000
npm test                        # 186 tests (simulated)
npm run build && npm start
```
You need an EIP-1193 wallet (e.g. MetaMask) with Studio GEN to register/evaluate. Reading dossiers and the policy needs no wallet.

## What it does
Register a review (`submit_review`) → Evaluate with the validators (`evaluate_review`, owner only) → Read the dossier (`get_review`) with marked quotes and local verification of the SHA-256 fingerprints and the `result_hash`. Results are textual indicators under a fixed policy; they do **not** prove a review is fake or authentic.

## Documentation
`docs/` — discovery, UX, contract ↔ frontend mapping, deployment verification, network, SDK, reads, wallet, transaction lifecycle, record identity, test results, limitations and the QA report.

## Honest status
Tested with simulations and a production build. **Still to verify on the real network by you**: reads against Studio, wallet signing and a register → evaluate cycle; visual/responsive review in a browser. See `docs/KNOWN_LIMITATIONS.md`.
