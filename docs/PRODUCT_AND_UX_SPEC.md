# Product and UX

**What ReviewGuard is (per the contract).** An on-chain register of reviews with a textual examination under a fixed policy: the owner registers the text, GenLayer validators evaluate it with an LLM, and the contract requires every finding to be a literal quote, computes the offsets and the classification itself, and stores SHA-256 fingerprints. The contract's own notice is explicit: results are **textual indicators, not proof that a review is fake or authentic**. The UI never uses "fake/authentic" as a verdict.

**User and task.** Someone who moderates or audits reviews and wants quoted, checkable evidence. Main flow: Register → Evaluate → Read dossier.

**Visual identity: "proofing desk".** Cool grey-blue paper, teal-ink text, and four proofreader marks that **do not rely on color alone** (each has its own stroke): promotional = highlight + solid underline; spam = pink fill + dashed underline; contradiction = wavy underline; off-topic = double underline. The examined text is set in serif (the "specimen"); the interface in Switzer (from the template); hashes and addresses in monospace. Findings are numbered with footnotes linking mark ↔ list. No shadows, no glass, no gradients, no repeated card grids. Design tokens live in `app/globals.css`, with dark mode via `prefers-color-scheme`.

**Navigation.** Examine (`/`) · Dossier (`/review/[owner]/[nonce]`) · Policy (`/policy`). Header: network, wallet. Footer: contract on the explorer and a disclaimer.

**Screens.**
- *Examine*: registration form (subject, text with code-point and byte counters, nonce), "How it works", "My records" (local memory), lookup by owner + nonce.
- *Dossier*: text with marks, verdict, findings, in-browser verification, evaluate action (owner only), transactions for the record with their real status.
- *Policy*: live read of `get_policy` (limits, codes, classifications).

**States covered.** Loading, empty ("no record yet"), read error with retry, wallet missing/disconnected/wrong network, estimating fees, waiting for wallet, submitted, processing, accepted (provisional), finalized, execution failed, consensus rejected, undetermined, status unavailable.

**No invented metrics.** No counters, charts or "success rates": the contract exposes no aggregates.
**Language.** English (strings live in the components; contract vocabulary and error messages in `lib/reviewguard/{labels,errors}.ts`).
