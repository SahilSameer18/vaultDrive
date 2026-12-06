# Phase 5 — complete public experience

Completed December 6, 2026. All Phase 5 routes are implemented: landing, sign-in, registration, public sharing, Terms, Privacy and 404. Phase 6 remains the final whole-site verification and handoff; it has not started.

## What changed

The approved pearl shell, charcoal product surfaces, Manrope typography and purple pill controls now extend across every public route. Earlier deliveries are recorded in the [landing handoff](PHASE_5_LANDING_HANDOFF.md) and [auth handoff](PHASE_5_AUTH_HANDOFF.md). The [complete public-page plan](PHASE_5_PUBLIC_PLAN.md) remains the detailed design specification.

Public shares show real file identity, owner/date where returned, safe inline preview, full preview and download without requiring registration. Supported browser formats use existing content-delivery helpers. Text is bounded to 10 KB and escaped; Office/archive/unknown formats offer a download fallback. PDFs validate delivery before embedding. Media use native controls and metadata loading. No external document viewer or raw provider URL is introduced.

Metadata loading keeps the public header/footer visible and uses local skeletons. Request errors offer retry; removed/revoked links have different copy from temporary service failures. Expired content tickets refresh through the current share endpoint rather than being labelled expired public links. A token change remounts the file view, cancelling stale preview/metadata reads. Access failures recheck the share and clear stale file details on revocation. Downloads use the existing streaming browser attachment flow and guard overlapping starts.

Delivery URL validation accepts only the configured API origin and current share's content path. The shared content helper now preserves HTTP status on errors so public permission changes can trigger a metadata recheck; its existing callers keep the same messages and behavior.

Terms and Privacy have readable prose, desktop contents navigation, phone disclosure navigation, real hash links, direct-link focus, scroll margins and current-section tracking. All 7 Terms and 5 Privacy section texts/headings were compared before/after styling, with whitespace normalized; the substantive wording and December 2026 dates were preserved. This was a presentation change, not a substantive legal review. Existing wording about possible Office viewer delivery was retained even though the current UI uses download fallback; that copy can be reviewed separately without changing this phase's agreed scope.

The 404 page uses a static folder motif and predictable Home/account/workspace exits. Public header links target the landing's actual anchors. Reduced motion and forced-color fallbacks are included. Legacy `/app` redirection remains unchanged. No dependency, backend feature, schema, production account or provider asset changed.

## Verification

| Check | Observed result |
| --- | --- |
| Complete client unit/component suite | 66 passed, 0 failed |
| Public-page desktop/tablet/phone browser suite | 12 passed |
| Anonymous share/download/revocation against isolated API | 2 passed, desktop/mobile |
| Full client lint | Passed |
| Standard client build | Passed; local endpoint restored after fixture build |
| Legal content comparison | 7 Terms + 5 Privacy sections preserved |
| Diff whitespace review | Passed |

The public browser suite exercises legal/404 layouts, direct anchors/focus, scoped accessibility, safe text and full preview, native anonymous download, metadata loading, service retry, live access revocation, unsupported formats, image success, PDF delivery failure, download failure, long filenames at 320px and reduced motion. The full client suite also covers existing bounded reads, ticket refresh, private previews, upload coordination and session behavior.

An initial overlapping browser run collided because Playwright suites shared one artifact directory; a trace disappeared during another suite's cleanup. Each suite now has its own ignored output folder. The real API journeys were repeated after that test-infrastructure fix. No application assertion failure was hidden by retry configuration.

Earlier in Phase 5, the landing suite passed 12 checks and the auth suite passed 9, with another 2 real isolated API registration/login journeys and focused placeholder rechecks. Those earlier checks are recorded in their handoffs; they were not silently counted as newly rerun in this completion step.

During final user review, a saved username turned the light login field black. The legacy global autofill selector was overriding foundation input colors on focus. It now excludes `.vd-input`, allowing the foundation's light/charcoal surface tokens to control autofill. Three additional browser checks force Chromium's actual autofill/focus pseudo-states at desktop/tablet/phone sizes and passed. A separate Word-file screenshot showed the intentional unsupported-format download fallback; no DOCX renderer or external Office viewer was added.

Browser API journeys use disposable PostgreSQL and storage/Google substitutes. They do not certify hosted cookies, live OAuth consent, every browser media codec/PDF plugin, real provider operations or all accessibility requirements. No synthetic performance score or production readiness guarantee is claimed. Server runtime code did not change, so its entire suite was not rerun in this step. Phase 6 still owns the final integrated cross-site review.

## Rendered evidence

- Shared file: [desktop](phase-5-public/share-public-desktop.png), [tablet](phase-5-public/share-public-tablet.png), [phone](phase-5-public/share-public-mobile.png)
- Terms: [desktop](phase-5-public/terms-public-desktop.png), [tablet](phase-5-public/terms-public-tablet.png), [phone](phase-5-public/terms-public-mobile.png)
- Privacy: [desktop](phase-5-public/privacy-public-desktop.png), [tablet](phase-5-public/privacy-public-tablet.png), [phone](phase-5-public/privacy-public-mobile.png)
- 404: [desktop](phase-5-public/404-public-desktop.png), [tablet](phase-5-public/404-public-tablet.png), [phone](phase-5-public/404-public-mobile.png)

Independent rendered review found no blocking clipping/readability/composition issue in the supplied desktop/mobile captures. Text-preview screenshots include deliberately escaped script text from a safety fixture; they contain no real user data. Loading/error/fullscreen behavior was checked separately through interactions rather than inferred from still images.

README describes current product behavior. Verification stays in these phase reports; the interview guide is unchanged. No commit, push or deployment was performed by the agent. Existing uncommitted landing/auth work was preserved.

Suggested commit for the complete uncommitted Phase 5 work:

```text
feat: complete public UI redesign across landing, auth and shared-file pages
Refresh legal and 404 layouts, safe preview states and responsive interactions.
```
