# UI Inspection Report — Horalo Clone

## Source Reference
- URL: `https://demo.codeandchill.store/horalo/dashboard`
- Inspected via live browser session on `2026-12-30` at desktop viewport `1280×937`.
- Status: **Verified** (desktop DOM, CSS custom properties, typography, all 10 top-level routes).

## Entry Behavior
- **Verified**: Opens directly into `/horalo/dashboard` with zero login screen, sign-in modal, or auth gate.
- Pre-loaded workspace profile: **Tomás Vidal** (`Admin · Manager`, `tomas@fernhill.studio`).
- Reference promotional button (`BUY THIS TEMPLATE →`) was intentionally excluded.

## Reference auth screens — NOT reproduced
- **Verified**: None existed in the inspected reference DOM. No login, registration, password, sign-in, or logout controls were found or reproduced.

## Visual Design Tokens (Exact, Extracted)
- Saved to `reports/reference-tokens.json`.
- Default Light ("Graphite"): `--bg: #e5e5df`, `--frame: #f2f2f0`, `--card: #fbfbfa`, `--ink: #171714`, `--muted: #6a6a62`, `--accent: #161616`, `--accent-2: #d2d2cd`, `--good: #1d7442`, `--bad: #b3261e`, `--warn: #a4520a`.
- Dark mode (`[data-theme="dark"]`): `--bg: #090909`, `--frame: #121211`, `--card: #1b1b1a`, `--ink: #eeeeec`, `--muted: #a9a9a2`.
- Alternate palettes reproduced: Graphite, Pine, Harbour, Terracotta, Ochre.
- Typography: `"Urbanist", system-ui, -apple-system, "Segoe UI", sans-serif` (heading option `Oswald`), scale `11px` to `34px`.
- Spacing & radii: `--pad: 18px`, `--gap: 14px`, `--side-w: 264px`, `--side-mini: 76px`, `--radius: 16px`, `--radius-sm: 8px`, `--ease: cubic-bezier(.22, 1, .36, 1)`.

## Unreadable / Untested Items
- Reference resize screenshots across `1440×900`, `1024×768`, `768×1024`, `390×844`, `375×812`: **Inaccessible** (inspection browser lacks viewport resize API).
- Reference stylesheet `@media` query text: **Inaccessible** (restricted by browser security policy).
