# TrustGuard: visual QA

## Method
Real headless Chrome 158 (`@sparticuz/chromium` through puppeteer-core) against the production build (`next start`). The Studio RPC and the wallet were **simulated for QA only**: a local interceptor answered `gen_call` with calldata-encoded fixtures decoded by the real genlayer-js 2.0.0 code path, and a stub `window.ethereum` stood in for a wallet. The sample review in the screenshots is a fixture whose hashes were computed with the contract's own Python functions. **None of it is real blockchain data.**

## Coverage
- Horizontal overflow and console errors: 4 pages × 8 widths (375, 390, 430, 768, 1024, 1280, 1440, 1920) = 35 loads (home, policy, evaluated and submitted records), no overflow, no unexpected console errors. (One expected console error comes from the fixture server not implementing fee configuration.)
- Screenshots inspected by eye: Examine at 1440, 768 and 390; register form and dialog; wrong-network state; Policy at 1440 and 390; evaluated record at 1440, 1024 and 390; submitted record at 1440; record not found. Saved in `docs/screenshots/`.
- Widths 375, 430, 1280 and 1920 were checked for overflow only, not inspected visually.

## Defects found by inspection and fixed
- Hydration mismatch on Examine (React 418).
- Headline took four lines and the hero was tall: recomposed (two-line headline, horizontal steps).
- Side column heading sat on the cobalt band edge with poor contrast: offset below the band.
- Three-row mobile header: now a two-row grid.
- Steps stacked at tablet width: row from 736px.
- Duplicate limitation text on the policy page, and a technical remark on every finding: removed.

## Not covered
Safari and Firefox rendering, real wallet extensions, real chain data, visual regression tooling, zoom and high-contrast modes.
