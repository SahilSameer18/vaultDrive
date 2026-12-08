# VaultDrive UI redesign — implementation phases

Status: **All six redesign phases are implemented and locally verified.** Updated December 6, 2026. See [the final verification record](design/PHASE_6_VERIFICATION.md) for actual coverage and deployment limits.

The proposed next quality pass is documented separately in [the product quality improvement plan](PRODUCT_QUALITY_PLAN.md). Its stages A–F are planning only; they do not reopen the completed redesign phases or authorize implementation/deployment.

The separate product expansion is specified in [VaultDrive Packs — eight-phase implementation plan](VAULTDRIVE_PACKS_IMPLEMENTATION_PLAN.md). Its phases P1–P8 cover preparation checklists, readiness, templates, fixed delivery versions, recipient access/responses and controlled file requests. This plan is saved for review; Packs implementation has not started.

The same document now appends six extra phases, P9–P14, after the unchanged core eight: protected/expiring links, access history, blind Drop Links, one-time download sessions, temporary-file scheduling and browser-encrypted Locked Mode. These are planning only, with explicit release/security gates.

[Master design specification](../design-brief.md) is the visual and behavioral authority. Its exact typography, mixed-surface roles, structures, states and motion catalogue apply throughout. Selected pictures are in [design/references](design/references/). This roadmap does not authorize a commit, push, deployment or database migration now.

## Scope and order

| Phase | Outcome | Depends on |
| --- | --- | --- |
| 1 — Foundations | One mixed-surface design system and primitive gallery | Updated specification, selected mixed dashboard and logo/type review |
| 2 — File workspace | Complete responsive shell, files/folders, inspection/selection/preview | Phase1 accepted |
| 3 — Features and uploads | Favourites/filters, persistent upload panel and truthful progress | Phase2 accepted; reviewed backend contracts/migration |
| 4 — Management pages and flows | Sharing, Recent uploads, Trash, storage, settings and notifications | Phase3 accepted; shared workspace and upload coordinator |
| 5 — Public experience | Full landing, auth, public share, legal and404 | Phase4 accepted; shared foundations and finished private flows |
| 6 — Integrated verification | Cross-page consistency, regression fixes, release documentation/evidence | Phases1–5 accepted |

No calendar estimate is implied. Each phase is a reviewable unit. The former Phase3 is split into new Phases3 and4 so features/uploads and management flows each have a complete review checkpoint. No required scope is removed. Phase1 remains complete; five implementation phases remain. Phase0 below is a historical planning checkpoint, not a seventh implementation phase. User requests may narrow a phase; do not automatically start later phases.

## Verification schedule — updated December 4, 2026

The user requested implementation without the lengthy testing pass after every phase. Phases2–5 therefore use a production build, focused lint/diff review and only small targeted checks for changed behavior. Full test suites, database/provider journeys and desktop/mobile browser review are deferred to Phase6. The detailed verification lists below describe coverage to carry forward, not a requirement to rerun the full checks at every handoff. Record what actually ran and do not call an unreviewed interface visually verified. Fix any obvious defect found while implementing; do not defer a known regression just to avoid a check.

## Rules for every phase

1. Inspect current changes and preserve unrelated user work. Read the master specification and actual source first. Reuse existing architecture and dependencies; state any necessary new dependency before adding it.
2. Keep changes within phase scope, maintain current access/quota/auth protections, and avoid unsupported UI promises. Images contain illustrative data; real accounts use real server data.
3. Implement complete states, keyboard and reduced-motion behavior with the visuals. Do not leave dead controls or fake successful actions to match a picture.
4. Follow the updated verification schedule above: keep Phases2–5 checks brief and carry full functional/rendered coverage to Phase6. Investigate failures found by the checks that do run; report deferred checks honestly.
5. Review the diff, remove accidental work, update ordinary README/product/setup information when changed. Keep audit findings/test logs out of README and preserve the interview guide.
6. Report what changed, what actually ran, remaining limits and suggested1–2line commit message. Do not commit/push without request. Wait for the user's next phase instruction.

## Loading, shimmer and progress — required redesign scope

These are part of the complete redesign, not optional polish. Phase1 delivered shared primitives; it did not finish every page integration. Reuse and refine those primitives without reopening completed work unnecessarily.

| Phase | Loading work and acceptance |
| --- | --- |
| 1 — Complete foundation | Shared skeleton, button-busy, loading and feedback primitives exist. Later phases may refine them when integration reveals a defect. |
| 2 — Workspace | Redesign initial app/session loading, route fallbacks, folder strip, list/grid rows, thumbnails, details and preview loaders. Keep the shell stable and preserve each region's light/charcoal background. |
| 3 — Features/uploads | Favourites and filter request states; truthful queued/signing/uploading/confirming/saved progress; independent retry/cancel/failure states. |
| 4 — Management | Sharing and permission checks, notifications, Recent uploads, Trash, storage, settings, avatar and mutation loading with inline recovery. |
| 5 — Public pages | Auth/Google handoff, public-share metadata/media, lazy assets and route fallbacks. Keep forms and landing content usable while assets load. |
| 6 — Final audit | Check all loading paths under slow, failed, interrupted, cached and out-of-order responses; remove obsolete loaders and fix remaining inconsistencies. |

### Visual and behavior contract

- Full-page loading: compact existing brand mark and readable status on pearl; no spinning lock, long intro, artificial minimum delay or invented percentage. Reserve it for genuine initial/session work; in-app navigation keeps the usable shell visible.
- Skeletons match the final geometry: folder silhouettes, file rows/cards, thumbnail boxes, details metadata, storage and settings sections. Reserve media dimensions and text widths to prevent avoidable layout jumps. Use context tokens for pearl and charcoal; no white flash inside the dark workbench.
- Shimmer uses a restrained low-contrast highlight, a 1400ms linear cycle and transform/opacity animation on a bounded overlay. No animated blur or layout properties. Animate only visible pending regions; stop on settle/unmount or hidden document. Reduced motion and forced colors use static blocks. Do not shimmer already loaded content.
- Initial reads may use skeletons. Background refresh preserves current same-scope data with a quiet updating indicator; clear inaccessible or previous-account data immediately. Never present failed requests as empty data or keep a skeleton looping after an error. Ignore stale responses and cancel obsolete reads where supported.
- Busy buttons keep width and an accessible action name, prevent duplicate submissions, and preserve form input on failure. Media loaders fail independently into a type cover, Retry or an honest unsupported-preview state.
- Mark the affected region busy and announce concise status changes with an appropriate status region. Decorative skeleton shapes are hidden from assistive technology, never focusable, and do not produce per-frame or per-percent announcements. Loading does not steal focus.
- On success remove the placeholder promptly; any visual handoff is brief and interruptible. On error stop animation and show recovery for that request. Real uploads retain explicit confirming/saved distinctions and the established retry/cancellation rules.

Verification in each owning phase: observe initial load, fast cached load, slow request, refresh, success, failure/retry, route/unmount and session change. Check keyboard, screen-reader semantics, reduced motion, forced colors, narrow/mobile layout and both surface contexts. Add meaningful request-state tests; final screenshots alone do not prove correct loading behavior.

## Phase 0 — finish planning and visual approval

This is a planning checkpoint, not implementation.

- Review master specification, page structures and selected pictures.
- Confirm/revise proposed stacked-folder logo and Manrope typography.
- Use the selected mixed dashboard as current authority: pearl/light shell plus charcoal list-and-preview workbench. Separate Light/Dark/System modes are superseded. Review mobile/secondary-page application of this fixed design and the landing structure; no second global dark mode is planned.
- Confirm phase scope and any changes to accepted favourites/filters/details/persistent-upload additions.
- Freeze baseline screenshots and relevant existing test results when implementation begins; old test totals are historical, not freshly verified results.

Exit: user approves the finished specification and explicitly starts Phase1. No source changes or dependencies during this checkpoint.

## Phase 1 — mixed-surface design system, typography and shared primitives

### Build order

1. Add exact context-scoped tokens for simultaneous light shell/forms and charcoal list/preview/inverted sections, type scale, spacing/radius/borders/shadows, focus and motion curves. Build contextual control variants, not two global themes. Replace old materials without broad arbitrary CSS overrides.
2. Integrate verified licensed font asset and notice, fallback, preload/swap. Check the actual WOFF2 for tabular digit support and equal digit advances; `tnum` is an OpenType feature tag, not a standalone table. Specimen includes `4.8 MB`, `312 MB`, `Dec 2 2026` and `111111`/`888888` at weights400/500/600 with `font-variant-numeric:tabular-nums`. Confirm actual Manrope rendering and right-aligned size cells; record naturally tabular digits or a verified numeric-only fallback if necessary. Introduce shared logo/icon exports using existing SVG conventions.
3. Implement fixed surface-context styling in CSS. No appearance provider, theme preference, OS palette listener or `/theme-init.js` bootstrap. Set page color-scheme light and scope dark native controls only within dark regions. Remove/ignore stale theme hooks if found during implementation; do not add a selectable-mode feature.
4. Build Button/IconButton/Input/PasswordField/Checkbox/Badge/Tabs/Menu/Tooltip/Avatar primitives and shared empty/error/loading/toast presentation. Preserve behavior while centralizing genuinely repeated primitives; no giant universal component.
5. Establish reduced-motion and overlay/focus conventions using existing dialog/menu hooks plus installed Motion. Provide an internal development-only state gallery; do not ship an unexplained debug route or real private data.

Likely files: `client/src/index.css`, `client/index.html`, `client/public/fonts/`, shared UI components, `main.jsx`, `client/scripts/security-headers.js`, `client/test/hosting.test.js`. There is no new theme context or bootstrap file. When Google Fonts links/preconnects are removed, check remaining consumers, remove unused fonts.googleapis.com style and fonts.gstatic.com font allowances, and preserve required accounts.google.com authentication directives. Retain font-src self, add regression assertions for font/auth policies and inspect generated production headers. Do not weaken CSP for convenience.

### Verify and review

- Client unit tests, lint and production build. Verify the fixed mixed layout on cold navigation and with delayed CSS/assets; OS light/dark settings and stale old theme preferences must not remap its surface roles. Verify built output has no unused theme-init script or mode control. The previous parser-blocking bootstrap requirement is explicitly retired for this scope.
- Render the gallery with light and charcoal component contexts together at390/768/1440; inspect every primitive state, typography specimen with long filenames and real loaded font versus fallback. Record numeric feature/advance results for the shipped WOFF2 and verify aligned size columns; tabular digits do not make entire mixed strings equal width.
- Check actual contrast pairs, keyboard focus/menus/dialog trap/return, reduced motion and forced-color behavior. No overflowing labels at zoom.
- Review with user: type, color, pill curves, folder tones, shadows and mixed-surface contrast and appearance before expanding to all pages.

Exit: complete primitive states and both contextual palettes; no auth/business changes, no missing font passed off as exact rendering. README only records actual theme/asset/setup changes.

## Phase 2 — app shell and file workspace

### Build order

1. Rebuild AppLayout/Topbar/Sidebar using the selected expanded-labelled/curved-collapsed navigation references and responsive drawer/collapse, global search and notification/profile entry points; no appearance-mode control. Keep existing routes/contracts.
   - Expanded232px light sidebar: visible labels,44px rows, subtle active-row joining contour; collapsed72px light rail:44px named icon targets, tooltips and explicit expansion. No saturated-blue sidebar and no duplicated icon rail beside expanded labels.
   - Decorative curve stays behind semantic controls; no focus/menu clipping or complex path morph. Folder tree becomes a labelled bounded popover when collapsed; Storage retains a useful actual link/status. Preserve private-state isolation.
   - Width220ms, labels100ms, active marker at most160ms for short transitions; reversible and instant under reduced motion. Mobile/tablet uses a labelled max300px drawer, not the icon rail. Re-evaluate details width after collapse/expand.
2. Implement folder silhouettes, list/grid and joined workspace using shared explorer: light folder strip above one charcoal file-list/grid-and-preview workbench. The list and metadata are dark together; do not implement the rejected preview-only-dark variant. Use a lavender selected row and context-safe text/buttons. `/dashboard` has one noninteractive Files heading, not an All files / Recent uploads tab pair; preserve the approved contour without dummy controls or tab roles. Keep the distinct flat newest-uploads query at `/recent`. Default List with persisted view choice; truthful counts, existing sort/paging and safe stale-request handling.
3. Separate inspected item from batch selection; desktop click/double-click/Open/Enter, modifiers/Space, mobile tap/long-press/visible Select. Preserve selected counts and server batch limits.
4. Add wide-screen nonmodal details, narrow-screen details drawer and full preview. Real thumbnails where safe/type-cover fallback; no new conversion service. Respect existing content access/ticket refresh.
5. Finish breadcrumb overflow, deep folders, folder/file rename/create/Trash entry points, empty/no-match/error/loading and unreachable-folder layouts. Adapt affected existing modal visuals without changing API behavior.

Likely files: `app.layout.jsx`, `components/layout/*`, `components/explorer/VaultExplorer.jsx`, `components/file/FileGrid.jsx`, `FileCard.jsx`, `FilePreviewModal.jsx`, folder components, selection/batch/pagination helpers, relevant hooks/tests.

### Verify and review

- Client tests/lint/build and existing register/upload/preview/share/revoke/Trash/restore/folder browser journeys, updated for intentionally changed labels/interactions rather than weakened assertions.
- New meaningful interaction tests: click versus double-click, keyboard Open, no nested-control duplicate actions, batch selection, route/filter clears stale inspection, Escape priority, focus after removal.
- Desktop/tablet/mobile fixed mixed-layout populated/empty/error states; long names/Unicode, many folders, narrow320px/zoom, resize while details open, blocked preview and revoked access.
- Observe details/menu/dialog and sidebar enter/exit, rapid route changes and reduced motion. Check expanded/collapsed focus persistence, active contour, tooltip names, long labels, collapsed folder tree/storage and forced-color fallback; no focus clipping or extra navigation landmarks.

Exit: usable file workspace with preserved backend behavior and responsive access to all actions. Favourites/filter controls are not shipped as dead placeholders before Phase3 integration. User reviews representative actual explorer and mobile behavior.

## Phase 3 — focused features and persistent uploads

### 3A — agree data contracts, implement favourites and filters

- Specify smallest owner-only favourite schema and strict route payloads, list fields and filter/count semantics before client wiring.
- Create migration defaultfalse on existing rows; generate/validate Prisma, apply only to disposable development/test DB during verification. Production migration requires the user's deployment instruction.
- Implement favourite mutation/list and type/date/size/sharing filters before paging. Define separate folder/file counts and limits for mixed favourites. Preserve owner checks, active/Trash scope, Origin/session protection and deterministic sorting.
- Integrate Favourites route/nav, actions, scopes/chips/Clear all, no-results and rollback states; no whole-collection browser fetch or per-row recipient requests.
- Verify cross-user rejection, guessed IDs, malformed queries, date/size boundaries, count equality, favourite persistence/rename/move/Trash/restore/purge. Run server tests including real PostgreSQL for meaningful query/migration behavior, plus client/browser flow tests.

### 3B — unify persistent uploads

- Move upload lifetime out of route-bound modal into one user-bound coordinator above routes. Reuse chooser/dropzone/API worker logic; enforce two global workers, ten unsettled admitted items, current100MiB file limit.
- Capture destination per admitted item; shared panel/chooser/status views. Minimize does not cancel; explicit cancel/retry/clear-finished. Present signing/uploading/confirming/saved truthfully, including saved-after-cancel and uncertain confirmation.
- Keep work across internal navigation, release references on terminal removal/sign-out, handle account switch/expiry, missing destination, quota, offline and retry boundaries. No refresh-resume promise or service worker.
- Add supported browser unload warning for active work and explicit Stay/Stop uploads and sign out choice. Keep security-driven expiry immediate.
- Verify navigating settings/Trash/folders/landing, adding another batch/concurrency, panel reopen, cancellations, lost confirmation response, partial failure, stale callbacks and StrictMode. Use provider substitutes and real DB; no production files.

Likely files: accepted server schema/migration/validators/routes/controllers and scoped tests; client API/hooks; favourites page; upload coordinator and panel. Backend changes stay feature-specific.

### Verify and review

Run relevant client/server suites, lint/build and isolated PostgreSQL migration/query checks. Inspect favourites/filter and upload journeys on desktop/mobile, including slow responses, cancellation, confirmation failure, retry and reduced motion. Upload progress must remain real and accessible across routes.

Exit: favourites, filters and one persistent queue work end to end; migration tested in isolation, quota/access protections retained, no fake controls. Review 3A/3B results, update ordinary README/setup and migration notes, report actual checks and stop.

## Phase 4 — management pages and working flows

### Build order

Move-to-folder UI is explicitly deferred: no Move item, destination picker, new move dialog or drag-to-folder mutation in Phase 3 or other redesign phases. Existing server move capability/tests stay intact. Move to Trash and Restore remain required; their names do not imply folder-move UI scope.

- Complete Share dialog/account/public-link management, incoming/outgoing shares, Recent uploads, Trash restore/purge, Storage, Account settings and existing notification states using master structures.
- Align independent public/account sharing badges; action permissions accurate. Remove unsupported marketing/security wording rather than inventing features.
- Profile/avatar/password semantics unchanged; no Appearance section or mode selector. Explain true quota/cleanup accounting and root-restore fallback. No fake upgrade/forgot-password/unlink/device-management buttons.
- Verify share/revoke across owner/recipient/public contexts, unsuccessful copy/grant, partial batch Trash, pending purge, provider cleanup failure, avatar errors, Google-only/password states and sign-out upload handling.

Likely files: shared management components, existing private pages and scoped hooks/tests. Reuse Phase3 APIs and upload coordinator; no unrelated auth/storage rewrite.

### Verify and review

Run relevant client/server tests, lint/build and browser journeys for the management behaviors listed above. Inspect populated/loading/empty/error/pending states on desktop/mobile in their actual light or charcoal regions. Check keyboard/focus, slow requests, permission loss and partial success. Confirm uploads remain visible and correctly scoped while moving between these pages.

Exit: all private management pages and dialogs work end to end with accurate permissions, quota and cleanup states. Update ordinary README/product instructions, report actual checks and stop.

## Phase 5 — full public experience

### Build order

1. Landing retains approved nine-section structure with pearl hero/organization/recovery/FAQ/footer and charcoal sharing/closing sections; the sample explorer must show the selected dark-list dashboard; same tokens/primitives and deliberately labelled interactive demo. Licensed/generated demonstration assets local and optimized. No repeated generic sections or false competitor comparison.
2. Responsive auth family with working login/register/Google/error/loading/autofill/visibility and legal links. Preserve server validation and safe same-app return behavior.
3. Public-share page real metadata/preview/download and unavailable/revoked states without forced sign-in. Distinguish link and content-ticket lifetimes.
4. Terms/Privacy reading layout, anchor navigation,404 and existing legacy redirect. Preserve substantive legal text.
5. Implement public motion choreography from master catalogue, native-scroll mobile recomposition and immediate reduced-motion/static fallbacks. No timed intro hiding forms/CTAs.

Likely files: landing page/components, Login/Register/auth helper, PublicSharePage, legal/404 pages, approved assets and relevant tests. No new animation library or backend email flow.

### Verify and review

- Client tests/lint/build plus real-app auth/public-share browser flows with isolated providers.
- Full-length landing and key public pages at1440/768/390 across both light and charcoal surface contexts; narrow/zoom, fonts blocked, anchor focus, full keyboard and reduced-motion paths.
- Observe hero/section/FAQ/demo motion playback, fast scrolling/reversing, resized viewport, no script-induced horizontal overflow or long input blocking.
- Copy and link audit: all destinations real; sample actions clearly illustrative; no invented security, payment or account features.

Exit: approved full public journey matches private UI, with honest sample content and usable mobile light forms and dark preview surfaces. Update README description to match the implemented product.

## Phase 6 — integrated verification and handoff

### Final coverage

- Inspect every page across both light and charcoal surface contexts; populated, loading, empty, no-results, request error/retry, permission change, mutation pending/success/failure where relevant.
- Run appropriate complete server/client suites, real temporary PostgreSQL checks for backend additions, lint, Prisma validate/generate, standard and deployment builds, full browser journeys. Don't repeat broad checks without a change/failure reason.
- Cross-page journeys: register/login → folder/create → upload across navigation → search/filter → favourite → inspect/preview/download → share/revoke → Trash/restore/purge → quota → settings and cross-surface navigation → sign-out. Owner, recipient and public capabilities distinct.
- Responsive1440/1024/768/390/360 and narrow320px equivalent/zoom, landscape, keyboard-only, touch equivalents, menu collision, overlay stacking and focus. Scoped automated accessibility plus manual behavior evidence, not certification.
- Record actual fonts, visible timings/resource counts/build size and remaining performance concerns; no invented FPS/Lighthouse score or production traffic. Media/large-file loading and slow network remain bounded.
- Check final diff, dependencies/assets licences, CSP/fixed surface styling, environment/deployment instructions and migration rollout. Remove accidental/debug artifacts while preserving review references and unrelated user work.

### Handoff

Provide phase outcome, what changed and why, actual check commands/results, screenshots/playback observations, known limitations and a concise commit message. README remains normal project documentation; test evidence lives here/phase report. Interview guide unchanged unless separately requested. No commit/push/deploy by default.

Local test success does not prove hosted CI, production migration, Google sign-in/cookies, real Cloudinary delivery, scheduled cleanup or restore-from-backup. Identify which live checks were actually run and which remain before deployment. Completion is based on observed behavior, not a plan checkbox.

## Initial task state

| Work | State |
| --- | --- |
| User's visual choices and core interactions | Recorded |
| Detailed master specification and phase roadmap | Draft ready for review |
| Selected mixed dashboard | Recorded; replaces earlier all-light B workspace |
| Expanded/collapsed sidebar references | Recorded; light labelled sidebar + subtle curved icon rail, mobile labelled drawer |
| Mixed mobile/secondary-page and logo/type final review | Pending |
| Phase 1 foundations | Complete; [verification](design/PHASE_1_VERIFICATION.md) |
| Phase 2 file workspace | Implemented; [handoff](design/PHASE_2_IMPLEMENTATION.md). Comprehensive verification deferred to Phase6 at user request |
| Phase 3 features and uploads | Implemented; [handoff](design/PHASE_3_IMPLEMENTATION.md). Configured favourites migration record confirmed; approved legacy storage rollout completed |
| Phase 4 management screens | Complete; [verification](design/PHASE_4_VERIFICATION.md) |
| Phase 5 public redesign | Complete: landing, auth, public sharing, Terms, Privacy and 404; [completion record](design/PHASE_5_COMPLETION.md) |
| Phase 6 final handoff | Complete; [verification and evidence](design/PHASE_6_VERIFICATION.md) |
| Favourite schema migration | Added and checked in disposable PostgreSQL; configured database already records this migration |
| Deployed production changes | Not performed |
| Commits / pushes / deployment | Not performed |


## Phase 1 completion

Shared foundations, self-hosted typography, accessible controls and the development gallery are complete. See [the verification record](design/PHASE_1_VERIFICATION.md) and [desktop specimen](design/phase-1/foundations-desktop.png). Application layouts and new feature APIs remain for Phases 2–6. No commit, push or deployment was performed.

## Phase 2 implementation handoff

The shell, explorer, selection/details, preview, breadcrumbs and affected create/rename/Trash dialogs are implemented. Loading states include a local route fallback so private navigation retains the shell. See [Phase2 delivery and check record](design/PHASE_2_IMPLEMENTATION.md). The user deferred long testing/review to Phase6; this is not a claim of browser-verified appearance or complete regression coverage. At the Phase2 handoff Phase3 had not started; see its implementation record below for the current state.

## Phase 3 implementation handoff

Owned file/folder favourites, server-side file filters and a single account-bound persistent upload queue are implemented. Read [the Phase3 handoff](design/PHASE_3_IMPLEMENTATION.md) for exact coverage, scoped results and the database rollout step. Migration `20261204000100_favourites` passed in disposable PostgreSQL; the configured database was subsequently confirmed to already record this migration. The Windows filter-component/helper import collision reported during implementation is fixed. At the Phase3 handoff Phase4 had not started. Phase4 and the requested integration checks are now recorded below.

### Approved legacy storage rollout

During Phase3 the user reported unavailable old-file previews and approved updating all60 legacy assets. The Cloudinary helper was corrected for nested SDK errors; all60 provider assets/database delivery records were converted from upload to authenticated delivery.59 remain active and1 remains in Trash. This is an explicitly approved live storage/data operation, not an application deployment. Full functional/browser review remains deferred.

## Phase 4 completion

Management screens, sharing, account settings and notifications are implemented. At the user's request, full integration verification was performed now rather than waiting for Phase 6. See [Phase 4 verification and screenshots](design/PHASE_4_VERIFICATION.md) for actual results and limits. Phase 5 public-page redesign is not started; Phase 6 still owns the final review after that redesign. README describes current product behavior; the interview guide remains unchanged.

## Phase 5A — landing complete

The complete public-page plan and approved landing/auth pictures are recorded in [the detailed plan](design/PHASE_5_PUBLIC_PLAN.md). The landing page is implemented and reviewed; [its handoff](design/PHASE_5_LANDING_HANDOFF.md) records actual focused checks and screenshots. The user-reported duplicate hero entrance and workspace curve were fixed. Auth, public sharing and legal/404 redesigns remain pending. This partial Phase 5 delivery does not finish Phase 5 or Phase 6.

## Phase 5B/C — authentication complete

The user then authorized both auth pages. Sign-in and registration now use the approved shared layout, with requested placeholders and preserved session/API behavior. See [the auth handoff](design/PHASE_5_AUTH_HANDOFF.md) for focused checks, real isolated API journeys and rendered evidence. Public sharing, legal/404 and Phase 6 remain pending.

## Phase 5 completion

The user subsequently authorized all remaining Phase 5 work. Public sharing, Terms, Privacy and 404 now match the approved system. All Phase 5 pages are implemented. [The completion record](design/PHASE_5_COMPLETION.md) contains actual checks, screenshots and limits. The legal text and dates were preserved. Phase 6 remains the separate final whole-site review; it has not started.

## Phase 6 completion — December 6, 2026

All six phases are implemented and locally verified. The final motion, dropdown, integration and evidence record is in [Phase 6 verification](design/PHASE_6_VERIFICATION.md). Earlier entries above describe the historical state at each handoff. No commit, push or deployment was performed.
