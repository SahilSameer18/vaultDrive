# Phase 5A — landing page handoff

December 6, 2026. Public-page planning is complete; only the landing redesign is implemented. Sign-in, registration, public sharing, Terms/Privacy and 404 remain their existing implementations for the next requested steps.

## Delivered

- Approved pearl/charcoal composition, self-hosted Manrope, purple pill actions and optimized folder artwork.
- Responsive header with real section anchors, mobile disclosure navigation and signed-in workspace actions.
- Interactive local sample workspace: three folder filters, four fictional files, file inspection and honest upload/share explanations. It makes no file/folder/share mutations.
- Organization scene, local sharing-method example, reversible restore example, native FAQ, final CTA and footer.
- Generated hero art stored in the project as responsive JPEGs: 255,329 bytes at 1536×1024 and 66,710 bytes at 768×512. No new dependency, CDN script or backend change.
- Browser title and share title now use the approved product language; the unsupported encrypted-drive search keyword was removed.

The full plan, page anatomy, future auth/error/loading states and implementation order are in [PHASE_5_PUBLIC_PLAN.md](PHASE_5_PUBLIC_PLAN.md). Approved images are [landing](references/landing-approved.png) and [auth](references/auth-approved.png). The hero artwork was generated using the built-in image tool, then converted to responsive JPEG assets locally. It is decorative; actual text and actions remain accessible HTML.

## Review fixes

The user identified two problems during live iteration. First, the account-bound upload provider remounts children when authentication resolves, which replayed the hero's mount animation. The entrance is now owned by CSS, starts on image load, runs once per document and lasts 520ms with a gentle ease-out. Existing upload/session architecture is preserved. Reduced motion omits the entrance.

Second, separately rounded edges made a notch where the workspace tab met its slope. A single tangent curve now joins the flat tab to the panel with a small overlap to avoid seams. Its dimensions remain consistent on phones.

Independent visual review also found a tablet subtitle/art overlap; removing the negative tablet artwork margin fixed it. Scoped accessibility checks found sample-button visible-name mismatches and insufficient selected mobile metadata contrast. Native button names and white selected metadata corrected these.

## Actual verification

- `npm --prefix client run test:landing`: **12 passed**, covering 1440/768/390 layouts, sample interactions, FAQ disclosures, no horizontal overflow, scoped axe checks, reduced motion, failed artwork, direct anchors, menu Escape/focus, signed-in CTAs and delayed-auth remounts. Each delayed-auth case observes exactly one entrance start and no animation on the remounted hero. Narrow 320px overflow is also checked.
- `npm --prefix client run lint`: passed.
- `npm --prefix client run build`: passed.
- `git diff --check`: passed after final documentation cleanup.

These are focused landing browser checks using session/network substitutes. They do not exercise real OAuth/provider services or repeat the Phase 4 database suite. Static renders were reviewed independently for desktop/tablet/full phone composition; playback is supported by the bounded animation assertions, not a claimed human review of every frame. No performance score, accessibility certification, cross-browser certification or deployment is claimed.

## Rendered page

- [Desktop full page](phase-5-landing/landing-desktop-full.png) / [hero and corrected curve](phase-5-landing/landing-desktop-hero.png)
- [Tablet full page](phase-5-landing/landing-tablet-full.png) / [hero](phase-5-landing/landing-tablet-hero.png)
- [Phone full page](phase-5-landing/landing-mobile-full.png) / [hero](phase-5-landing/landing-mobile-hero.png)

Screenshots include deliberately exercised sample selection/FAQ states; they contain illustrative files, not user data. Shared legacy Navbar/Footer were preserved because deferred legal pages still import them. Private pages, real account data and the interview guide were not changed. No commit, push or deployment was performed.

Next implementation: shared auth layout and sign-in, followed by registration, using the approved auth picture and exact existing validation rules. Phase 6 remains the final whole-site review after all Phase 5 pages are implemented.

Suggested commit:

```text
feat: redesign landing page with interactive workspace preview
Add public-page plan, responsive artwork and once-only hero motion.
```
