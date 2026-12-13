# TrustGuard: audit of the previous UI

## Architecture (unchanged by the redesign)
Next.js 16 App Router, React 19, Tailwind 4, TanStack Query, Radix Dialog, genlayer-js 2.0.0, viem. Routes: `/` (Examine), `/policy`, `/review/[owner]/[nonce]`. Blockchain logic lives in `lib/` (config, genlayer clients, wallet provider, write flow, ledger, parsing, verification) and is independent of presentation.

## Problems in the previous interface
- Weak identity: a pale grey-blue "proofing desk" with a generic logo; nothing a visitor would remember.
- No hierarchy on Examine: a small headline, a two-column form beside a text list, equal visual weight for everything.
- The sequence register → evaluate → inspect was explained in prose and in a tiny aside, not as a structure.
- Technical noise in the main flow (a line saying registration "uses no model", counters in one run-on string, code-point remarks on every finding, a long storage disclaimer).
- Evidence and verification were all shown at once: four integrity checks with fingerprints competed with the findings.
- Policy page read like raw documentation: a flat list, identical rows for limits, the limitation notice reduced to a small note.
- Mobile: a three-row header and a dense footer line.
- Hydration bug found during this work: the "kept in your browser" text differed between server and client (React error 418).

## Reused as is
`lib/**` (all contract, wallet, fee, transaction, ledger, identity and verification logic), `EvidenceText` segmentation, `TxStatusCard` state machine, `WriteDialog` flow, all tests of that logic.

## Redesigned
Shell, wallet menu, Examine page, register form, "Submitted from this browser", lookup, "How an evaluation works", limitations band, record page (new `RecordExhibit`), policy page, dialog, status cards, global CSS.

## Risks of changing existing code, and how they were handled
- Copy changes can break behavior tests: tests were updated to the new copy and extended (186 pass).
- Splitting the record view could break the false-success guards: the guards live in `lib/reviewguard/identity.ts` and the container, which were not touched; their tests still pass.
- Visual rewrite could hide states: every state was re-rendered in a real browser (see TRUSTGUARD_VISUAL_QA.md).
