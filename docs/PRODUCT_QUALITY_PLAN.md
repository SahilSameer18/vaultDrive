# VaultDrive — product quality improvement plan

Prepared December 6, 2026. Status: planning only; implementation has not started.

The original six redesign phases remain complete. This is a separate refinement programme, labelled A–F so it cannot be confused with reopening those phases. It aims for a product we can reasonably judge 9+/10 across visual design, motion, usability, reliability and production readiness. A rating remains a judgement; completion must be supported by specific evidence rather than a promised score.

## 1. Product direction and boundaries

VaultDrive helps people keep, find, preview and share personal and work files. The existing audience includes students, individual professionals and people managing everyday documents. Public pages should earn attention and explain the product; private pages should make recurring tasks clear and fast.

Keep the approved direction:

- Pearl canvas, white supporting surfaces, charcoal file workspace and preview surfaces.
- Self-hosted Manrope, violet selection/accent, pastel folders and curved workbench geometry.
- Rounded buttons, expanded/collapsed desktop sidebar and labelled mobile drawer.
- Desktop folders open on one click, with Details in the item menu. Files retain single-click inspection and double-click/Open preview. Mobile tap to open; overflow for Details and long-press for selection.
- Owned-file/folder favourites, server-side filters and the persistent upload coordinator.
- Existing React, Motion, router and API architecture. Reuse primitives before adding components or dependencies.

Refine composition and details within this identity. New logos, different fonts, separate theme modes, replacement hero artwork, major landing composition changes, backend architecture changes and new feature contracts require a concrete proposal before implementation. Do not introduce testimonials, client logos, performance figures or security claims without evidence.

This plan authorizes documentation only. It does not authorize deployment, paid tools, participant recruitment/messages, changing real users' assets, production migrations or destructive actions. The interview guide stays untouched. README remains ordinary product/setup documentation.

## 2. Evidence baseline: what is known and what is not

Read [the original roadmap](UI_IMPLEMENTATION_PLAN.md), [the design brief](../design-brief.md) and [the final verification record](design/PHASE_6_VERIFICATION.md) before changing the product.

| Finding from this planning review | Meaning / next action |
| --- | --- |
| The current landing and dropdown screenshots establish an existing visual identity | Refine that identity; pictures are reference evidence, not proof of every current live state |
| Local verification reports 66 client tests, 70 server tests and multiple browser suites | Reuse this baseline; rerun appropriate checks after actual changes |
| `.github/workflows/checks.yml` runs the default journey suite, while its configuration excludes the dedicated public/foundation/motion suites | Add coverage deliberately in E; existing tests should not be mistaken for continuous coverage |
| `PrivacyPage.jsx` still mentions sending Office preview URLs to Google Viewer, while current preview behavior uses a download fallback | Propose a narrow factual copy correction; review other product claims against current behavior |
| Core pages are eagerly imported in `app.routes.jsx`, and legacy styling compatibility remains | Investigate transfer/evaluation cost and cascade conflicts; these are profiling candidates, not proven performance defects |
| Public hero assets are JPGs with existing small variants | Measure requests and decoded size before deciding whether new formats or loading rules help |
| Keyboard, reduced-motion and dropdown behavior have automated coverage | Add manual screen-reader and actual-device evidence; an automated pass is not conformance certification |
| Live Google/cookie/storage flows, recovery exercises, real-user performance and usability studies were not established by local tests | Keep these explicitly pending until observed |

Previous review ratings: visual 8, motion 7.5, usability 8, functionality/reliability 8.5, production readiness 7.5. These are subjective starting assessments. Performance and accessibility do not yet have independently established numerical scores.

## 3. Delivery order

| Stage | Deliverable | Entry / dependency | Exit evidence |
| --- | --- | --- | --- |
| A — Baseline and decisions | Current-state captures, ranked findings, measured baseline and selected refinements | Read existing code, docs and evidence | Specific before/after proposals; no speculative rewrite backlog |
| B — Visual precision and identity | Cohesive public/private layouts and component details | A decisions settled | Populated/empty/error desktop and mobile captures reviewed |
| C — Motion and daily workflows | Connected, interruptible transitions and clearer task feedback | Stable B layouts | Normal/reduced-motion recordings and changed workflow checks |
| D — Performance and accessibility | Measured optimizations and inclusive core workflows | A measurements; B/C implementation | Comparable traces, accessibility results and remaining gaps |
| E — Reliability and release preparation | CI coverage, safe diagnostics, integration/recovery procedures | Stable UI and existing backend contracts | Isolated integration checks, CI result where available and release checklist |
| F — User validation and final assessment | Real-device/live-provider review and prioritized user findings | Safe test deployment/account access and participants available | Evidence-backed assessment; pending external checks remain visible |

Accessibility and performance are constraints from A onward, not tasks postponed until D. D provides their deeper verification. E does not deploy automatically. F may remain partially pending when live access, participant availability or sufficient traffic is unavailable; do not call that part complete based on substitutes.

## 4. Stage A — establish the actual gaps

### Review inventory

Capture every route in the matrix below using seeded, non-sensitive data. Include widths 1440, 1024, 768, 390, 360 and 320px where the layout changes. Use representative desktop and mobile captures for every page; use all boundary widths on the shared shell, explorer, forms and overlays rather than repeating identical screenshots everywhere.

Seed empty, typical and large accounts. Proposed fixtures: 0 items, 30 mixed files across several folders, and 1,000 stored records with server pagination. The latter exercises queries and navigation; it does not mean rendering 1,000 rows at once. Include very long names, duplicate-looking names, Unicode, deep folders, missing thumbnails, unsupported formats, low quota and mixed sharing states. Use synthetic assets and isolated accounts.

For each finding record: route/component, reproducible state, screenshot or trace, user impact, severity, proposed fix, dependency and check. Classify as confirmed defect, observed friction, visual refinement or untested hypothesis. Fix access/data-integrity defects ahead of decoration.

### Establish measurements

- Record the tested commit, browser/device, viewport, build mode, API origin, fixture sizes and network/CPU profile.
- Measure production-build load, asset transfer, decoded image sizes, long tasks and key interactions. Include warm and cold application visits; separate host/API cold-start delay from browser rendering.
- Capture representative tasks: open a dropdown, select a file, open details/preview, navigate folders and update a filter while a request is pending.
- Inspect available server health/error diagnostics and current CI coverage without reading or printing secrets.
- Establish a small list of important visual snapshots, rather than a snapshot for every minor state.

Exit: one ranked backlog and a bounded set of selected changes. Present alternatives only for consequential visual decisions. Missing measurements remain labelled unknown.

## 5. Stage B — visual precision and identity

### Typography, color and component rules

Keep the current Manrope WOFF2 files and licence. First check the existing font's actual glyph/numeral behavior and fallback before modifying font files. Preserve useful tabular alignment for sizes, counts and dates.

Use the existing foundation tokens as the source. Proposed role ranges to confirm against captures:

| Role | Intended treatment |
| --- | --- |
| Landing headline | Existing fluid 42–80px range, deliberate line breaks and tight readable leading |
| Public section heading | Approximately 28–40px depending on width; avoid oversized repeated headings |
| App page title | Existing 26–34px range, consistent spacing before toolbars |
| Form labels and frequent app controls | Usually 13–14px; readable at ordinary zoom |
| Body and explanatory text | Usually 14–16px in the app and 16–18px on public pages |
| Secondary metadata | Usually 12–13px; 11px reserved for genuinely incidental labels |

These are proposed role targets, not a blanket font-size migration. Determine final values in B's specimens. Keep the existing 4px spacing scale, 12px fields, 16px cards, 24px panels and pill buttons as defaults. Optical exceptions should be local and explained by shape/alignment, not new arbitrary token sets.

Use violet for selection, emphasis and focus; preserve clear charcoal/white action hierarchy. Pastels distinguish folder/file categories without becoming the sole identifier. Separate decorative borders from boundaries needed to recognize an interactive control. Use consistent icon strokes and optical sizes; category artwork may have a different size from navigation icons.

Create a compact specimen showing real content: `4.8 MB`, `312 MB`, `Dec 2, 2026`, long filenames, destructive controls, validation, disabled/busy states, open dropdowns and both surface contexts. Verify controls before propagating changes.

### Page-by-page structure and refinement

| Page / surface | Keep the structure; refine these areas | Required states / acceptance |
| --- | --- | --- |
| `/` landing | Navbar → headline/artwork → sample workspace → organisation/sharing/recovery explanation → FAQ → final CTA/footer; make section rhythm and original product details more deliberate | Clear first-screen purpose/CTA, useful live demo, settled curve, no repeated entrance, truthful claims, no fake social proof |
| `/login` | Charcoal story/artwork + pearl form, existing Google option | Correct autofill/focus colors, stable validation, visible placeholders/labels, pending/network/wrong-password/Google-unavailable states |
| `/register` | Same family with distinct registration content | Password help before failure, existing field rules preserved, duplicate-account recovery, usable mobile keyboard layout |
| `/dashboard` | Header/actions → filters → folders → curved charcoal file region/details | Clear action hierarchy, aligned columns, readable metadata, no wasted empty panel, no-results distinct from empty vault |
| `/folder/:folderId` | Explorer with breadcrumbs and current folder heading | Deep paths, long names, unavailable folder, permission change and return navigation |
| `/favourites` | Shared explorer with owned favourites | Distinguishable files/folders, unfavourite feedback, empty state, paging/filter behavior retained |
| `/shared` | Incoming files with owner/context | Reading actions clear; no owner-only controls; revoked/error/empty states |
| `/shared-by-me` | Outgoing file/share management | Public-link and account access clearly distinguished; revoke confirmation and pending/retry states |
| `/recent` | Chronological recent-upload presentation | Honest timestamps and purpose; do not invent an activity log or duplicate a tab without a distinct query |
| `/trash` | Recovery list, retention context, destructive controls | Restore result/location clear; permanent deletion explicit; partial provider failure stays actionable |
| `/storage` | Authoritative total/quota → categories → useful file entry points | Unknown values distinguished from zero; unavailable breakdown, near/full quota and category links |
| `/profile` | Clear groups for identity/avatar/password/account actions | Preserve unsaved input on failure; Google-only account behavior, avatar retry, password validation and sign-out confirmation |
| `/share/:shareToken` | File identity → preview/download → small product context | Anonymous mobile usability, unsupported preview fallback, revoked/missing/service-error distinction |
| `/terms`, `/privacy` | Reading column, section links, related page | Readable line length, anchor/focus behavior, current-section tracking and factual copy review |
| 404 | Clear explanation + useful destination | No dead-end controls, correct signed-in/out destination and consistent page title |
| All overlays | Stable title/actions, logical content hierarchy | Menu collision, modal stacking, focus, long content, narrow/landscape viewports |

### Brand and artwork

Unify the existing folder outline, file category symbols and public illustrations. Inspect logo/favicon/header consistency and asset crops. Proposed new artwork must add product-specific meaning and match the approved material and palette. Keep text, controls and diagrams that need to be read as real HTML/SVG rather than rasterized mockup text.

Do not replace the current approved hero simply to produce something new. If one replacement or supporting illustration materially improves the story, show a concrete comparison before integrating it. Record asset provenance and licensing.

Exit: visual review of the selected changed surfaces at desktop/mobile, one batch of corrections, then confirmation. No unlimited pixel-polish loop.

## 6. Stage C — motion and everyday workflows

Use existing Motion, CSS transitions and native scroll. Exact timings below are working ranges; retain existing good behavior and change only where recordings show a problem. Apple recommends purposeful, brief feedback and interruptible motion; apply that principle to this web interface rather than copying platform visuals. [Motion guidance](https://developer.apple.com/design/human-interface-guidelines/motion)

| Interaction | Proposed motion / behavior | Constraint |
| --- | --- | --- |
| Landing first visit | Keep the existing staged headline and once-per-document artwork entrance; refine their shared timing | Headline and CTA usable immediately; no duplicate ease-in or replay after auth navigation |
| Public navbar | Moving current-section indication and quiet hover feedback; native section navigation | No layout shift or stolen keyboard focus; anchor destination remains visible |
| Below-fold public sections | Short, small-distance reveals only for selected story moments | Do not conceal essential content until animation completes or animate every card |
| Private route navigation | Existing ~180ms content transition and stable shell | Query changes do not replay it; rapid navigation cancels obsolete motion |
| Sidebar | Existing ~200ms desktop indicator; static mobile active marker | Keep the verified mobile exit/focus fix |
| File selection/details | Immediate selection feedback; modest 180–220ms panel transition when geometry permits | Rapid selection shows the latest file; focus and scroll do not jump; no full-list stagger |
| Dropdown/menu | Existing ~160ms entry/120ms exit, anchored to the trigger | Flip/clamp at edges; keyboard active item is visible; no focus loss during exit |
| Tabs/view changes | Short selected-state movement; stable content regions | Data changes do not pretend to be navigation or replay long entrances |
| Uploads | Feedback reflects real queue/signing/uploading/confirmation/saved states | Never simulate progress or show saved before server confirmation; no new background-upload promise |
| Dialogs/mobile sheets | Existing short, directionally consistent transitions | Interruption, nested confirmations, focus restoration, scroll locking and exit lifetime stay correct |
| Loading/success/error | Local skeletons, stable reserved space, concise status feedback | No minimum loading delay for effect, endless shimmer after failure or motion-only status |

Reduced motion removes displacement, scale, parallax and unnecessary reveals; content and status remain visible. Keyboard use keeps fast navigation and clear focus. Hover is an enhancement for fine pointers, not a required discovery mechanism. Pause decorative work when hidden where applicable.

Workflow improvements in default scope: clearer labels and grouping, better error placement, consistent selection/count feedback, explicit unsupported-preview guidance and better first-upload empty states. Test actual task friction before rearranging familiar controls.

Optional additions remain outside default implementation:

| Candidate | Include only if | Contract / risk to resolve first |
| --- | --- | --- |
| Undo for moving to Trash | Recovery errors or accidental deletion are observed | Restore only confirmed affected items, handle partial failure, expired notification and changed permissions; never imply undo for permanent purge |
| Keyboard shortcut help | Existing shortcuts are hard to discover | Audit collisions, ignore typing contexts, provide discoverability and avoid adding arbitrary single-key commands |
| Persist sort/filter preferences | Repeated setup is observed | Define route/account boundaries, reset behavior and logout cleanup; do not retain another account's context |
| Better Office preview | Actual users need it beyond download | Privacy, conversion/provider cost and secure delivery review; separate feature proposal |

No Move workflow, AI features, billing, public-link expiry/passwords, offline mode or background uploads across closed tabs are implicitly included.

Exit: recordings of first visit, return visit, rapid navigation, selected-file changes and overlay interruption in normal/reduced motion; focused behavior checks for every changed interaction.

## 7. Stage D — performance and accessibility

### Performance

Measure production builds under repeatable conditions before optimizing. Keep cold/warm results, profile settings and raw traces. Use several runs and report the median and spread; do not promote one fast run as a general result.

| Area | Work based on evidence | Target / proof |
| --- | --- | --- |
| Loading | Profile LCP element, image variants, dimensions, loading priority, fonts and API cold starts | LCP ≤2.5s at p75 for supported field cohorts when sufficient data exists |
| Interaction | Profile filter/menu/details/list updates and unnecessary React work | INP ≤200ms at p75 in field data; repeatable representative lab interactions before that |
| Stability | Reserve artwork/thumbnail/layout space; inspect font swap, validation and panel changes | CLS ≤0.1 at p75 |
| Transfer/evaluation | Inspect eager route imports, CSS overlap, asset requests and decoded image memory | Publish before/after bytes and evaluation/long-task traces; no unexplained increase |
| Large collections | Preserve bounded server queries, pagination and request cancellation | No stale result overwrite or avoidable large DOM; virtualization only if profiling justifies it |
| Media | Preserve bounded text preview and streamed/range delivery; inspect failures and unsupported formats | No whole-file buffering or insecure third-party viewer workaround |

These Web Vitals thresholds come from [Google's guidance](https://web.dev/articles/vitals). Field p75 is evaluated separately for desktop/mobile. Lab scores and a few local runs cannot establish field compliance. If traffic is too low, report “field data unavailable” with lab evidence instead. A Lighthouse score may be supplemental, never the sole quality gate.

Before adding real-user monitoring, define minimal metrics, retention, consent/notice requirements and access. No filenames, file contents, emails, raw share tokens or signed delivery URLs in analytics. Do not select a paid service without agreement.

### Accessibility

Use [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) as the target, with a documented result for each applicable criterion. Automated axe checks cover only part of the work; a whole-site conformance claim needs the corresponding manual assessment.

- Keyboard-only registration/login, navigation, file selection, filtering, preview, sharing, upload, Trash recovery and settings.
- Screen-reader core journeys with NVDA + a supported Windows browser; add VoiceOver + Safari on a real available Apple device. If unavailable, record that pairing as pending rather than treating emulation as equivalent.
- Check combobox name/value/expanded/active/selected announcements against [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/), plus menu, tab, dialog and folder-navigation semantics appropriate to the actual interaction.
- Check focus visibility/obscuring, logical order, drawer exit lifetime, nested dialogs and return-to-trigger behavior. Test portal dropdowns in their current contexts and inside a modal before any future modal integration.
- Check text contrast, control-state contrast, non-color identifiers, forced colors, reduced motion, 200% text resizing and 400% browser zoom/reflow where applicable.
- Retain 44px touch targets as a product preference. WCAG AA's target-size rule is not a universal 44px requirement; document applicable spacing/exceptions accurately.
- Verify loading/error/status announcements are useful and not repeated excessively; placeholders never replace labels; paste/password managers/autofill remain usable.
- Test touch without hover, software keyboards, portrait/landscape and coarse/fine pointer changes.

Exit: before/after performance evidence and an accessibility checklist with unresolved items. Fix blockers before proceeding to final assessment.

## 8. Stage E — reliability and release preparation

### Regression prevention

Extend existing CI rather than replacing it. Current default Playwright configuration excludes the dedicated landing/auth/public/motion/foundation suites. Add an explicit test matrix or jobs for those suites with bounded duration and useful failing artifacts. Preserve lockfile installs, database validation, unit/integration tests, lint, dependency checks and deployment-artifact validation.

Pin one environment for visual baselines. Use a small set of Playwright screenshot assertions for stable important screens, with deterministic sample data, loaded fonts, settled animations and explicit exclusions for volatile values. Review changed baselines; do not regenerate them automatically to make failures pass. Different OS/browser rendering can change snapshots. [Playwright guidance](https://playwright.dev/docs/test-snapshots)

Add targeted browser-engine coverage: Chromium for the full main journeys; Firefox and WebKit for public pages and key focus/menu/auth/preview/scroll workflows as resources permit. WebKit automation is not proof of real iOS behavior. Budget slow suites separately; do not conceal failures with unconditional retries.

### Integration and failure matrix

Use isolated accounts/assets by default and preserve existing security boundaries:

- Multiple tabs refreshing, login/logout while requests are pending, session expiry during a mutation and recovery after transient refresh conflict.
- Slow/lost responses, duplicate clicks, cancelled uploads, lost confirmation, navigation during upload and partial provider failure.
- Quota near the limit and competing requests; counts/progress stay authoritative.
- Owner, account recipient, anonymous public recipient and unrelated account; revocation blocks future access, including preview/range/download requests.
- Selected legacy file samples across formats, supported/unsupported preview, trashed files and expired tickets. Do not migrate or modify the full legacy collection for a test.
- Direct deep links, browser back/forward, stale deployments/assets and safe recovery from a failed route load.

### Diagnostics and recovery

Inspect existing logs before adding infrastructure. Prefer a small allowlisted error/request diagnostic format with a server-generated correlation ID and safe error category. Report meaningful client exceptions without recording user files or authentication material. Exclude cookies, access/refresh tokens, passwords, raw public-share/signed URLs, content and unnecessary personal data. Validate/sanitize untrusted log values. [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

Define a useful alert destination/owner, severity and deduplication before wiring alerts. Expected signed-out 401s should not page anyone. External telemetry, messaging and retention policy require a concrete configuration decision; do not silently enable them.

Use existing liveness/readiness endpoints and deployment guidance. Verify a database backup can be restored to an isolated environment. Database recovery does not restore deleted Cloudinary bytes: document provider recovery/backup capability and remaining limits separately. Define rollback constraints for schema and storage changes; avoid pretending a frontend rollback can undo data changes.

Exit: code/config ready for release, isolated checks passed and a concrete hosted smoke-test runbook. Actual deployment remains a separate authorized action. No broad architecture rewrite is needed to qualify this stage.

## 9. Stage F — real use and final review

### Human usability review

Prepare tasks and blank observation sheets during implementation. Invite participants only when explicitly authorized; do not fabricate participants or results. Start with a small qualitative round, typically about five comparable participants. Because VaultDrive has several audiences, represent the materially different tasks and expand sampling when their needs differ. Small studies find friction; they do not provide statistically reliable success percentages. [NN/g research guidance](https://www.nngroup.com/articles/how-many-test-users/)

Tasks: explain the landing's purpose, create/sign into an account, upload into a folder, find a file using filters, inspect/open it, grant/revoke access, recover from Trash and understand storage usage. Use synthetic content.

Record unaided completion, wrong turns, hesitation, accidental actions, unclear wording and comments. Ask participants to explain access consequences. Prioritize repeated or severe problems; do not add a feature for every suggestion. Run a second small round only to verify fixes to material findings.

### Hosted and device review

With authorized deployment/access, verify Google consent/origins, real cross-site cookie behavior, HTTPS/CSP, real storage upload/preview/download, link revocation, API cold starts, cache/update behavior and actual mobile interaction. Use disposable accounts and non-sensitive assets, with cleanup limited to those fixtures. Preserve users' existing files. Some sign-in/consent/device steps may need the user to act manually.

### Final scorecard

Rate each category separately using specific before/after examples. A serious unresolved security/access/data-loss issue blocks a strong overall recommendation regardless of appearance. Do not average it away.

| Category | Evidence needed to justify a 9+ judgement |
| --- | --- |
| Visual design | Consistent typography/spacing/surfaces across populated and difficult states; distinctive but cohesive product details; reviewed desktop/mobile captures |
| Motion | Clear action/state relationships, no repeated entrance or animation queue, immediate input feedback, correct interruption and reduced-motion alternatives |
| Usability | Core tasks clear in observed use; no known severe task blocker; supported recovery paths and understood sharing consequences |
| Functionality/reliability | Changed behavior covered; isolated cross-role/failure journeys and required live integrations observed; known limits explicit |
| Performance | Comparable lab improvements and field Web Vitals evidence when available; low traffic remains a stated limitation |
| Accessibility | Applicable manual/automated assessment, working keyboard/screen-reader core journeys, no known critical/serious blockers; no unsupported certification |
| Production readiness | CI coverage, hosted smoke checks, diagnosable errors, recovery/rollback evidence and stated provider limits |

The output may honestly be “visual quality is 9-level; field performance/production evidence is still pending.” Completion of code tasks alone does not guarantee 9+ in every category.

## 10. Efficient verification and delivery rules

- Planning changes need document/link/diff review, not application test suites.
- For implementation B/C, run build, focused lint and tests for changed behavior. Inspect changed desktop/mobile surfaces in one batch, fix observed defects together, and confirm once. Repeat further only for a specific remaining failure, not open-ended polish.
- D runs the focused performance/accessibility assessment. E/F own broad integration and live validation. Reuse earlier passing evidence when unchanged; do not rerun all suites after every spacing edit.
- Create components before integrating their imports. Check compilation before declaring a live UI change ready. Preserve the user's running server and unrelated work.
- Treat a confirmed data/security regression as an immediate priority rather than waiting for a later stage.
- Record each stage's changed scope, actual checks, screenshots/recordings, limitations and short suggested commit message. No automatic commit or push.
- Update README only when shipped behavior/setup changes. Keep findings and measurement logs under `docs/design/quality/`; update this plan's status as work actually finishes.

## 11. Deliverables and open decisions

Planned artifacts under `docs/design/quality/`: baseline findings, selected visual comparison, component specimen, motion recordings, performance comparison, accessibility checklist, usability task/results sheets, hosted smoke/recovery record and final scorecard. Create each when it contains real evidence; do not make empty files imply completed work.

| Decision | Default for planning | When to resolve |
| --- | --- | --- |
| Approved visual identity | Preserve it | Already settled |
| New optional features | Deferred unless supported by observed friction and explicitly selected | C before coding a new contract |
| Replacement artwork/logo | Preserve current assets; propose only concrete improvements | B before integration |
| Telemetry vendor/cost/retention | No new vendor or paid service selected | E before installation/configuration |
| Participants and real devices | Availability not assumed | A can prepare the protocol; F needs actual availability |
| Production deployment/provider access | Separate authorization and disposable test account scope | E/F |
| New dependencies | Existing tools first; explain necessity and trade-offs if a gap is demonstrated | Before introducing one |

Recommended first implementation task, after this plan is accepted: Stage A only. Gather current rendered/measured evidence and select the highest-impact improvements before changing the interface.
