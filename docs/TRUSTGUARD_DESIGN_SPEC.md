# TrustGuard: design specification

## Three directions explored
1. **Lamp and sheet.** Near-black ground, one bright document, a warm highlighter accent. Rejected: it is the default "dark AI product with one neon accent" look, and it makes the evidence glow rather than read.
2. **Swiss lab report.** White, hairline grid, mono labels, one blue. Rejected: precise but cold, and monospace labels everywhere hurt reading.
3. **Annotated exhibit.** A flat cobalt field for the product's voice and white sheets for evidence, where the review is marked up like a document under review, with numbered notes in the margin. **Chosen.**

**Why it fits.** TrustGuard's product is a marked-up document and a citation. The exhibit makes that the centerpiece; everything else stays quiet. The cobalt field is distinctive against the usual purple, cyan and dark-mode AI palettes and reads as institutional trust without banking clichés. It avoids crypto-dashboard cues.

**Review against generic patterns.** No cream-and-terracotta editorial, no near-black with acid accent, no uniform card grid (one form sheet, plain lists elsewhere), no all-caps eyebrows, no monospace micro-labels, no arrows in buttons, no dotted metadata strings, no gradients, no shadows.

## Information architecture
Examine → Record (per owner and nonce) and Policy. The Examine page answers, in order: what it is (headline), what you can do (three steps), how to start (form), where your work is (browser list and lookup), how the AI part works (section), and what results mean (limitations band).

## Wireframes
```
Examine, desktop
+------------------------------------------------------------+
| TrustGuard   Examine Policy              Network  [Wallet]  |
+============================================================+
| Understand reviews                                          |
| through evidence.                       (cobalt band)       |
| lede                                                        |
| ---------------------------------------------------------- |
| (1) Register    (2) Evaluate    (3) Inspect                 |
|  +--------------------------+                               |
+--| Register a review        |--+---------------------------+
   | subject / text / nonce   |  | Submitted from this browser|
   | [Register review]        |  | Find a record              |
   +--------------------------+  +---------------------------+
   How an evaluation works  |  four statements + details
   ===== Indicators, not verdicts. (ink band) =====
   footer
```
```
Examine, mobile: header (brand, wallet / nav, network) > cobalt hero > steps stacked > form > lists > how it works > band
Record, desktop
  Back  /  Subject (h1)   [state] [finality] owner nonce refresh
  (o) Classification (h1) + meaning
  +---------------------------+   Findings (3)
  | Review text with marks    |   1 reason / quote
  | legend                    |   2 ...
  +---------------------------+   Integrity checks [4 of 4 passed]
  notice
  Transactions
Policy, desktop: title, version chip, categories (mark + code | description), classifications, limits with leaders, limitations band, contract
Policy, mobile: same order, single column
```

## Responsive
Breakpoints at 40rem (header becomes one row), 46rem (steps in a row), 62rem (two-column workspace and exhibit). The header is a two-row grid on phones. Type and spacing use clamp().

## Accessibility
Semantic landmarks and headings, labelled fields with described hints, `aria-invalid` and `role="alert"` errors, visible 3px focus rings, Radix dialog, keyboard-focusable findings that highlight their mark, reduced-motion support, text on cobalt at about 7:1, marks never color-only, status always has text.
