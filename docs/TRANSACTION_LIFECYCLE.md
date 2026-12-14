# Transaction lifecycle

Files: `lib/hooks/useWriteFlow.ts`, `lib/genlayer/tx.ts`, `components/{WriteDialog,TxStatusCard}.tsx`.

## Write flow
1. The user opens the operation and fills/validates inputs (local mirror of the contract's rules; the contract remains the authority).
2. Guards: wallet connected, network 61999, account = owner, and **no unresolved earlier transaction** of the same kind for that `(owner, nonce)`.
3. Fee estimation with `estimateTransactionFeesForWrite`. If it fails, the user is told and decides (the SDK will compute the deposit).
4. Review dialog: operation, contract, network, value sent (0 GEN, separate from the fee deposit), estimated fees with their uncertainty ("estimate with headroom, not a guaranteed cost; unused amount is refunded at finalization"). If Studio is not charging, it says so.
5. Explicit confirmation → **intent persisted before calling the wallet** → `writeContract({address, functionName, args, value: 0n, fees})`.
6. When the hash arrives it is persisted **immediately** (synchronously) and tracking starts.
7. Nothing is sent automatically; a double click cannot send twice (lock + ledger guard).

## What counts as "success"
Only `status ∈ {ACCEPTED, FINALIZED}` **and** `execution = FINISHED_WITH_RETURN` (the SDK's `isSuccessful`). UI states:
`queued` · `processing` · `appeal` · `leader_timeout` · **`accepted_ok` (provisional)** · **`finalized_ok` (durable)** · `failed_execution` (includes ACCEPTED + FINISHED_WITH_ERROR, e.g. `NONCE_USED`, with the contract's reason) · `consensus_rejected` · `undetermined` · `canceled` · `unavailable` · `unknown`. A decision whose execution result is not yet available is `unknown`; it is not guessed.
Pre-send states: estimating, waiting for wallet, rejected in wallet, not sent.

## Tracking and recovery
- The exact hash is queried with `getTransaction`; polling every 3 s (in progress) or 8 s (accepted, or after a failed query); it stops at a terminal state. No timers fabricate progress; if the RPC fails, the last known status is kept and a retry is offered.
- Local persistence (`lib/storage/ledger.ts`): intent, hash, terminal outcome. After a reload the hash is recovered and tracking continues **without resending**.
- A timeout/network error **after** the wallet was invoked is *ambiguous* (the tx may have been broadcast without the SDK returning the hash): it is flagged, **blocks blind resending**, and the UI explains how to check (the contract rejects repeated nonces and duplicate evaluations). It is never retried automatically.
- "Discard" lets the user release a block if they know the operation is no longer in progress (their explicit decision).
