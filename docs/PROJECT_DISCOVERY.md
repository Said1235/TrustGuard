# Project discovery

## Starting point
- Template: `genlayerlabs/genlayer-project-boilerplate` (commit `e685f1f`, 2026-06-10): a workspace with `frontend/` (Next.js + Tailwind), a sample `football_bets` contract, Python tests and deploy scripts.
- Contract: `Said1235/ReviewGuard` (`contracts/ReviewGuard.py`, 516 lines). The file supplied for this task is **identical** (`diff` clean) to `main` of that repo. SHA-256: `007862c043a24a018a064897dfa3f50c653fbdb14bdf8be5e2a04bbd0eecd59a`.

## What the template frontend shipped
| Aspect | Template | This delivery |
|---|---|---|
| Framework | Next.js `^16.0.0` (App Router), React 19, Tailwind 4 | Kept (resolved: next 16.5.1, react 19.3.1, tailwind 4.3.5) |
| SDK | `genlayer-js ^1.1.8` | **`genlayer-js 2.0.0`** (see SDK_COMPATIBILITY.md) |
| viem | `2.21.54` pinned | `^2.29.0` (required by genlayer-js 2.0.0; resolved 2.58.13) |
| Wallet | `window.ethereum` directly (wagmi declared but **unused**) | `window.ethereum` directly, rewritten |
| Data | TanStack Query | Kept |
| UI | Dark purple "glass" theme and `sonner` toasts (broken CSS variables) | Fully rewritten |

## Justified structural changes
- **Removed** `wagmi`, `@wagmi/*`, `sonner` and the unused shadcn helpers (`clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, two Radix packages): unused or relying on invalid CSS variables.
- Removed the FootballBets components, hook and contract module; they do not apply to ReviewGuard.
- The root workspace's `deploy/`, Python `tests/`, `config/`, CI and root `package.json` are **not included**: they belong to FootballBets' deploy cycle and the contract is already deployed. The contract ships only as an unmodified reference copy (`contracts/ReviewGuard.py`).

## Open questions (see KNOWN_LIMITATIONS.md)
The build environment had no network access to `studio.genlayer.com` (DNS does not resolve), so the following could **not** be verified live: real reads, signing with a real wallet, real transactions.
