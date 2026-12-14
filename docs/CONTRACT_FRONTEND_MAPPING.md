# Contract ↔ frontend mapping

Source: `contracts/ReviewGuard.py` (516 lines, SHA-256 `007862c0…cd59a`). The contract exposes **four** public methods; the app uses exactly those.

| UI feature | Method | Read/write | Inputs | Output | Limitations |
|---|---|---|---|---|---|
| Register review | `submit_review(subject, nonce, text)` | Deterministic write (signature + fees; no LLM) | subject 3–120 chars, nonce `[A-Za-z0-9_-]{1,64}`, text ≤2000 chars and ≤4000 UTF-8 bytes, no control/bidi/invisible characters | Returns the key `owner:nonce` | Nonce cannot be reused (`NONCE_USED`); owner = sender |
| Evaluate | `evaluate_review(owner, nonce)` | **Non-deterministic** write (LLM, equivalence-principle consensus) | owner and nonce of a `SUBMITTED` record | No return; read the result with `get_review` | Owner only (`NOT_OWNER`); once only (`ALREADY_EVALUATED`); if the model fails the record stays `SUBMITTED` |
| Read dossier | `get_review(owner, nonce)` | View | owner (address) + nonce | `found`, `key`, `owner`, `nonce`, `subject`, `text`, `source_sha256`, `policy_version`, `state`, `assessment_state`, `classification`, `findings[]`, `result_hash`, `notice` | The contract re-verifies the record on read; it can revert with `RECORD_INCONSISTENT` |
| View policy | `get_policy()` | View | — | version, codes, classifications, limits, `notice` | Per-code definitions are not exposed: the app takes them from `POLICY_TEXT` in the source and says so |

**Error codes** (`[EXPECTED]`/`[LLM_ERROR]`): see `lib/reviewguard/errors.ts`; `[LLM_ERROR]` codes are shown with their code and no invented meaning.

**Does not exist** (and the app does not pretend): listing records by owner, searching by text, statistics, events, third-party evaluation, or a transaction identifier inside the record. See `EXACT_RECORD_IDENTITY.md` and `KNOWN_LIMITATIONS.md`.
