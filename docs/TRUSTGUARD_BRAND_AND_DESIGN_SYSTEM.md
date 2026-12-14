# TrustGuard: brand and design system

## Brand
**TrustGuard: AI-powered review intelligence grounded in verifiable evidence.** Evidence over claims, transparency over black boxes, limitations stated plainly.

**Mark.** A cobalt rounded square holding a page of text: two white lines and one highlighted in yellow, the way evidence is marked. The wordmark is Archivo ExtraBold at 114% width. Source: `components/Logo.tsx`, `public/favicon.svg`. Avoided on purpose: shields, brains, circuits, robots.

## Color (centralized in `app/globals.css`)
| Token | Hex | Use |
|---|---|---|
| Cobalt | `#1c2fe0` | Brand field, primary action, links, finding numbers |
| Ink | `#0c1230` | Text, limitations band |
| Fog | `#eceff6` | Page ground |
| Sheet | `#ffffff` | Exhibit and form surfaces |
| Rule | `#d3d9e8` | Dividers and borders |
| Muted | `#4a5578` | Secondary text |
Mark colors (evidence only): promotional `#ffe066` highlight, spam `#ffc2d9` with dashed `#a81d58` underline, contradiction wavy `#c2301d`, off-topic double `#0a7a8a`. Each mark differs in stroke shape, never in color alone. Status colors (ok `#0f7a5a`, warn `#7a4f00`, bad `#b3261e`) are used for system states, not for verdicts: classifications use neutral ink shapes (open circle, half circle, dashed circle).

## Typography
- **Archivo** (variable, weight and width axes): headlines at 112 to 116% width and weight 800, interface at normal width.
- **Newsreader** (variable, optical size): only the examined review text, quotes and mark names, so the document reads as a document.
- **IBM Plex Mono**: only hashes, addresses and nonces.
Self-hosted through npm (`@fontsource*`), no external font requests. Scale: display clamp(2.5, 5.6vw, 5rem); h1 2 to 3.5rem; h2 1.4 to 1.9rem; body 1rem; small .875rem; document 1.25rem at line-height 1.7, measure about 60ch.

## Policy page typography (page-scoped override)
By request, `/policy` uses **Plus Jakarta Sans** (headings weight 700 to 800, tracking -0.025 to -0.03em, line-height 1.1 to 1.15, body 16px at 1.625) and **JetBrains Mono** (policy codes, addresses, limit values with `tabular-nums`, right-aligned), inside a centered 64rem (`max-w-5xl`) container. Header and footer take the same width on this page so every left edge lines up. Both fonts are self-hosted through npm, not loaded from Google Fonts, because the app's CSP allows fonts from its own origin only. The other pages keep Archivo, Newsreader and IBM Plex Mono; applying the new fonts everywhere means changing the font tokens at the top of `app/globals.css`, but the home headline relies on Archivo's width axis, which Plus Jakarta Sans does not have.

## Shape, depth, motion
Large sheets 14px radius, controls 8px, chips pill. No shadows; depth comes from the cobalt band and one overlapping sheet. Motion: the highlighter marks sweep in when a record loads (the single orchestrated moment), a soft pulse on real in-flight states, short transitions on controls. All disabled under `prefers-reduced-motion`. Nothing is timed to imitate progress.

## Components
Buttons (primary, outline, light, small), fields (input, document textarea with meter, mono input), chips, notices (info, ok, warn, bad), list rows without card chrome, specification list with dotted leaders, definition rows, disclosure, finding (marginal note), dialog, skeleton. All defined once in `app/globals.css`.
