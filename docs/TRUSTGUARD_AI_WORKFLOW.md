# TrustGuard: how the AI evaluation works

Everything marked **verified** was read in `contracts/ReviewGuard.py` (516 lines, SHA-256 `007862c0…cd59a`, identical to the repository version). Whether the deployed contract is byte-identical could not be checked (see DEPLOYED_CONTRACT_VERIFICATION.md).

## Registration (`submit_review`) — verified
Stores the exact text, subject and nonce under the sender's address, plus the text's SHA-256. It validates input and writes state. The contract's own comment states it never calls a model or the web. Registration is therefore not an evaluation, and the UI never calls it one.

## Evaluation (`evaluate_review`) — verified
1. Only the owner can request it (`NOT_OWNER` otherwise), and only while the record is `SUBMITTED`.
2. The contract freezes the stored text, subject and fingerprint, and builds one prompt from the fixed policy text.
3. The **leader** runs the model through `gl.nondet.exec_prompt` and must return a reply the contract can parse. The model is asked only for a reason code and a quote per finding.
4. Each **validator** re-parses the leader's complete result and runs the same examination again on the same frozen prompt. It agrees only if its own canonical result equals the leader's exactly, with no tolerance.
5. After consensus, the contract validates the agreed value again, finds every quote in the text itself (first occurrence), computes the offsets, **derives the classification** from the findings, stores the findings and a result hash, and sets the record to `EVALUATED`.
6. If the model reply is unusable, nothing is stored and the record stays `SUBMITTED` (`[LLM_ERROR]` codes).

## What the model can and cannot influence — verified
It proposes up to four findings (one per reason code), each with a quote of 8 to 200 characters. It does not choose offsets, the classification or the policy. A quote that is not an exact substring of the text is rejected.

## What the contract returns (`get_review`) — verified
`found`, `key`, `owner`, `nonce`, `subject`, `text`, `source_sha256`, `policy_version`, `state`, `assessment_state`, `classification`, `findings[]` (reason code, start, end, quote), `result_hash`, `notice`. Nothing else exists: **no confidence, no score, no model name, no explanation**. TrustGuard shows none, and invents none.

## Not known / not claimed
Which model or provider the validators use, the exact prompt wording shown to users, and how long consensus takes are not exposed to the frontend. The UI describes "a language model" generically and says an evaluation "can take a few minutes" (based on the consensus round trip, not a measured figure).

## How the UI represents this
Hero steps (Register / Evaluate / Inspect), the form copy ("Evaluating it is a separate request"), the section "How an evaluation works" (four statements that map to points 3 to 5), the evaluate panel, and the transaction cards (real states only).
