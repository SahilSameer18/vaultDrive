# Phase 1 — design foundations

Scope: shared design system only. This record describes the Phase1 handoff;
current implementation status is tracked in [the roadmap](../UI_IMPLEMENTATION_PLAN.md). No backend/schema changes, dependencies, commits,
pushes or deployments.

## Delivered

- Self-hosted Manrope Latin and Latin Extended variable fonts, licence and source hashes.
- Contextual pearl/light and charcoal token sets, pill buttons, field/checkbox/badge/avatar states, shared SVG/brand primitives.
- Keyboard-operable menus, tabs, tooltip and animated dialog using the existing focus hooks and installed Motion, with reduced-motion support.
- Error/empty/skeleton/loading presentation and notifications with pause/resume, persistent errors, dismissal, deduplication and modal deferral.
- Development-only `/__design` gallery; its JavaScript and gallery styles are excluded from production builds.
- Existing screens and body-portalled dialogs retain compatibility colors until later migrations. No fake dashboard implementation or new feature controls.
- Google Fonts network request removed; CSP retains Google authentication and same-origin fonts.
- Ordinary README/frontend instructions updated, without audit logs in README. Interview guide unchanged.

## Evidence

- Actual shipped Latin WOFF2 GSUB tags: `calt`, `dnom`, `frac`, `liga`, `locl`, `numr`, `pnum`, `tnum`, inspected using the WOFF2 directory and built-in Brotli decompression.
- Browser digit advances checked at 400/500/600 with `font-variant-numeric: tabular-nums`; actual Manrope and blocked-font fallback both exercised.
- 24 calculated contrast pairs across light and charcoal contexts meet the specified text/control thresholds.
- Gallery browser suite: 16 passed, 2 intentional skips for the duplicate notification-clock test on tablet/mobile; that behavior runs on desktop.
- Coverage includes forms, password visibility, checkbox state, keyboard menus/tabs/tooltip, dialog focus/Escape/restoration, notifications, scoped axe, OS/stale preference independence, reduced motion, forced colors and 320px reflow.
- Client unit suite: 25 passed. Final lint/build and existing-journey results are recorded below.

## Issues caught and resolved

- Busy controls lost their accessible names when labels were hidden: retained explicit busy accessible names.
- Notification region needed a valid accessible role: added a named region.
- Strict Mode cleanup could stop the toast timer from restarting: preserve remaining time and reset its running timestamp correctly.
- Old body-portalled dialogs did not inherit route compatibility variables: preserved legacy root defaults as well as route-scoped defaults, while new primitives use independent contextual tokens.

## Visual inspection

Reviewed the actual desktop gallery and dialog in the browser, including Escape
and focus return. Reviewed full desktop and mobile captures; tablet capture is
also stored. Screenshots are real local rendered specimens, not generated mockups.

- [Desktop](phase-1/foundations-desktop.png)
- [Tablet](phase-1/foundations-tablet.png)
- [Mobile](phase-1/foundations-mobile.png)

## Limits

This is scoped component verification, not full-site accessibility certification.
Existing production pages retain their earlier layouts until their phases. No
measured FPS, production load or live Google/Cloudinary/hosted deployment claim.
No browser reload upload recovery or theme switching is introduced.

## Final result — Phase 1 complete

- `npm test`: 25 passed, 0 failed.
- `npm run lint`: passed without warnings in the final run.
- `npm run build`: passed with the disposable fixture API origin.
- `npm run build:vercel`: passed with an HTTPS example API origin; generated output includes self-hosted fonts and expected CSP, without obsolete font origins.
- Foundations suite: 16 passed, 2 intentional skips. After the legacy portal fix, the 6 affected accessibility/mixed-context checks were rerun and passed across desktop/tablet/mobile.
- Existing application browser journeys: all four scenarios verified. The final complete run had three passes and one trace-artifact cleanup error from overlapping test output; the affected desktop journey passed on an isolated retry. A retry with a deployment-origin build was discarded and rerun against the correct fixture build. Foundations now use a separate output directory to avoid artifact collisions.
- Production asset inspection confirms no development gallery JavaScript or gallery CSS ships. Font hashes/licence are included and font/CSP assertions passed.
- Diff whitespace check passed. README and frontend instructions updated. No application backend tests were newly required because no backend source or schema changed; real PostgreSQL was exercised by the existing browser fixture.

The full application flows checked are registration/login, upload, search, private preview, public share/revoke, Trash/restore and folder navigation/dialog keyboard accessibility on desktop/mobile. Tests use disposable local data, not production services.

At this handoff only Phase1 was complete. Subsequent phase status is tracked in the roadmap.

Suggested commit message:

```text
feat: add VaultDrive design foundations and self-hosted typography
Add accessible shared controls, mixed-surface tokens and component verification
```
