# Exact record identity

**The contract's natural key is `(owner, nonce)`.** The owner is the sender of `submit_review`; the nonce is chosen by the client and the contract rejects repeats (`NONCE_USED`). A record is therefore tied to **a single submission** without inferring anything from ordering, lists or dates.

## What the app does
- On submit it stores `(owner, nonce, tx hash, SHA-256 of the submitted text)`. The transaction ↔ record link is the `(owner, nonce)` key plus the text fingerprint.
- It does **not** correlate by list diffs, "latest record", array position, timestamps or content similarity (the app cannot even list records).
- Reads ask for the exact `(owner, nonce)` and reject a response with a different owner/nonce.

## False-success guard (`lib/reviewguard/identity.ts`)
| Tx | Record read | Shown |
|---|---|---|
| success | text with the same fingerprint | **Registration confirmed** |
| success | different fingerprint | red alert: does not match |
| success | not yet visible | notice "accepted, cannot be read yet" |
| failure (e.g. `NONCE_USED`) | different text | "the existing record **was not created by this transaction**" |
| failure | same text (earlier submission) | notice, not "confirmed" |
| failure | does not exist | plain failure |
| evaluate: failure | already `EVALUATED` | "shows as evaluated, but not because of this transaction" |
A pre-existing record is never presented as the result of a failed transaction. Tested in `tests/identity.test.ts` and `tests/components.test.tsx` (including concurrency with two nonces of the same owner).

## Honest limits
- The contract does not store the transaction hash inside the record: the tx ↔ record link lives in the browser that sent it. In another browser you see the record and its real state, but not the transaction that created it.
- The contract was not modified to add a transaction identifier.
