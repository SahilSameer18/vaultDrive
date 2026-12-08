# VaultDrive — complete redesign specification

Planning revision 6 · December 4, 2026 · **Phase 1 foundations implemented; verification record below. Phase 2 implemented with brief checks; Phase 3 implemented with scoped checks; Phases 4–6 are not started.**

This file defines what to build. [The implementation roadmap](docs/UI_IMPLEMENTATION_PLAN.md) defines the phases, dependencies and completion checks. The shared foundations are implemented; the dashboard/workspace, favourites, filters and persistent uploads are implemented with scoped checks. Phases4–6 have not started; the configured database was confirmed to already contain the favourite columns and completed migration record. User-confirmed choices are distinguished from the detailed recommendations below; a recommendation is not a claim that the user approved it.

## Reading order

1. Confirmed decisions and visual direction below.
2. [Exact typography, colour and geometry](#exact-design-system).
3. [Every page, section and interaction](#detailed-page-specifications).
4. Workspace behaviour, component contract and light/dark surface-context rules.
5. Motion catalogue and persistent upload behaviour.
6. [Implementation architecture and acceptance](#implementation-contract).
7. The separate phase roadmap.

## Planning checkpoint — December 3, 2026

The user explicitly started Phase 1 only after reviewing the selected visual direction. Shared foundations are complete. The user has now explicitly started Phase2 only; The user has subsequently started Phase3, now implemented with scoped checks. Do not start Phase4 or later without the next instruction. The rest of this document remains the governing plan.

Confirmed by the user:

- The latest full landing-page and app-screen mockups are the visual foundation.
- Use one mixed appearance across the entire website, replacing the earlier separate light/dark modes: pearl canvas, light navigation/folder strip and a charcoal file-list-plus-preview workspace. No Light/Dark/System toggle.
- Redesign every existing page and supporting flow.
- Combine expressive public-page motion with quick, restrained working-interface motion.
- Meaningful new features may be proposed. Confirmed additions: favourites for owned files/folders, useful filters, a better details pane, and uploads that continue during in-app navigation. Other additions remain proposals.
- Desktop files: one click selects/shows details; double-click or Open launches preview. Desktop folders open on one click; their item menu provides Details.
- Mobile: tap opens, Details is in overflow, long-press starts selection with a visible Select alternative.
- Upload progress lives in a persistent panel across in-app pages; refreshing/closing the tab is not resumable upload support.

The latest user-selected dashboard supersedes the earlier light-workspace B and preview-only-dark mockup. Its defining feature is **one joined charcoal workbench containing both the file list and the preview/details region**, below a light folder strip beside light navigation. It is not a user-selectable dark mode. Preserve pill buttons, Favourites, truthful Uploaded dates and the agreed noninteractive Files heading instead of duplicated Recent/All tabs. The uploaded picture selects the dashboard composition, not every generated label or logo detail.

### Complete page inventory to specify

| Existing route | Planning coverage |
| --- | --- |
| `/` | Navigation, hero, sample workspace, organization, sharing, recovery, FAQ, final action, footer; full mobile and fixed mixed-surface compositions |
| `/login` | Identifier/password, visibility control, Google login, submit/loading/error, register navigation |
| `/register` | Existing account fields and validation, password feedback, Google registration, legal links, submit/loading/error |
| `/dashboard` | Folder strip, files, selection, list/grid, filters/search/sort/paging, details, upload, batch actions |
| `/folder/:folderId` | Explorer reuse, breadcrumb overflow, nested folders, unavailable folders, back/navigation behavior |
| `/shared` | Incoming shares, owner information, preview/download, empty and revoked access |
| `/shared-by-me` | Outgoing shares, account access/public links, revoke confirmation, updated/error states |
| `/recent` | Existing activity semantics, chronology, pagination and available actions; no invented analytics |
| `/trash` | Files/folders, restore destinations, irreversible deletion confirmation, partial failures |
| `/storage` | Actual usage and retained/reserved bytes, current backend categories and limitations, loading/error/empty |
| `/profile` | Existing profile/avatar, password and account-provider controls; do not expose secrets |
| `/share/:shareToken` | Public metadata/preview/download, no-account flow, invalid/revoked/unavailable content |
| `/terms`, `/privacy` | Legible reading layout, heading navigation, actual factual/legal content preserved |
| unmatched route | Useful 404 with appropriate navigation |
| `/app` | Preserve the existing redirect |

### Component and behavior specification checklist

- Shared brand, buttons, icon actions, links, badges, tooltips, dividers and avatars.
- Inputs, validation messages, password visibility, checkboxes, progress and form submissions.
- Desktop/collapsed sidebar, mobile navigation drawer, topbar, search, profile and notification menus.
- Folder cards/tree/breadcrumbs, file rows/cards/content previews, list/grid controls, sort and pagination.
- Details panel/full preview, upload queue/dropzone, account/public-link share controls, rename/create dialogs.
- Selection and batch toolbar, restore/delete confirmations, toast stack and request recovery.
- Surface-context styling, loading screen/skeletons, first use, no results, permission loss, offline/interrupted work.
- For every interactive component: anatomy, sizes, light/charcoal context tokens, default/hover/focus/pressed/selected/disabled/loading/error/success states as applicable, keyboard/touch behavior, motion entry/exit/interruption and reduced-motion fallback.
- Mobile, tablet and desktop layouts including narrow widths, landscape, long text, zoom, large datasets, slow requests and missing thumbnails.

### Motion specification checklist

Each animation needs a purpose, trigger, start/settled/exit states, duration, easing, property owner, cancellation rule, focus behavior, touch behavior and reduced-motion equivalent. Cover landing hero/file composition, section handoffs, sample interactions, navigation and breadcrumb changes, sidebar/drawer, menus, dialogs, details/preview, list/grid change, selection, upload progress/completion, notifications/toasts, FAQ, surface hand-offs, loading and error recovery. Do not block file operations on decorative sequences or use simulated progress for real uploads.

### Phase overview — see the detailed roadmap

1. Foundations: complete tokens for both light and charcoal surface contexts, typography, primitive components, surface-context styling and motion rules; reference component gallery for approval.
2. Workspace: shell, desktop/mobile navigation, explorer/folders, file selection/details/preview and content states.
3. Features and uploads: owner favourites, useful filters, persistent upload coordinator and truthful progress.
4. Management: sharing, Recent uploads, Trash, storage, profile/settings and existing notifications.
5. Public experience: landing, authentication, public-share pages, legal and 404.
6. Integrated verification: both light and charcoal surface contexts, responsive/zoom, keyboard, reduced motion, errors, real application journeys, performance and deployment compatibility; fix defects and update ordinary documentation.

The user updated verification on December4: Phases2–5 use brief build/lint/diff checks and small targeted behavior checks where needed. Full suites and functional/rendered review are deferred to Phase6. Each handoff states actual evidence and deferred checks; implementation progress is not a claim of visual or end-to-end verification. Do not write audit reports into README or repurpose the interview guide.

Confirmed next: all three audiences; focused additions (favourites, useful filters, better details); favourites for owned files and folders; desktop one-click selection/details and double-click/Open preview; mobile tap preview, Details in overflow, long-press selection with a visible Select alternative. Remaining review: updated mixed-surface specification, proposed typography/logo, mobile/secondary-page application and phase roadmap. Phase 1 foundations are complete; Phase2 and Phase3 are implemented with scoped checks; Phases4–6 have not started.

## Accepted direction

The visual authority is now the [selected mixed dashboard](docs/design/references/selected-mixed-dashboard.png). Keep the pearl background, pill curves, pastel folders and approved full landing-page structure. Replace the old B white file workbench with the selected charcoal list-and-preview workbench. Preserve actual data, backend access rules and all previously confirmed interaction decisions. Mockup data remains illustrative only.

## Product and composition

VaultDrive is a personal file workspace: upload, organize folders, search, preview, share and revoke, restore from Trash, inspect storage and manage a profile. The main experience is task oriented. A pearl canvas surrounds white navigation, a light folder strip and one charcoal file-list/preview workbench. Folders have real tab silhouettes; files sit in a clear connected-tab workspace. Use a usable selected-file details panel on wide screens and a dark full preview dialog on small screens. Preserve selection, pagination, sorting, requests, errors and all access checks. Landing and authentication use the same file-focused identity, not metallic vault decoration.

## Visual system

- Light shell: canvas #e9e9e6, surface #ffffff, panel #f5f5f3, text #222426, secondary #62646a. Workbench: base #242630, raised #32333f, text #f1f1f4, secondary #b6b8c2.
- Charcoal #252628 primary pill controls with white labels; restrained lavender selected state #ece8fb and accessible purple #6552a5 detail accent.
- Stable pastel folder tones lavender, blue, peach; status colors have readable dark text.
- Manrope primary face, 400/500/600/700/800 weights only. Native sans fallback. Mono only genuine numeric/code content.
- File names and controls approximately 14px; secondary text 12–13px; titles 28–34px; landing display fluid 44–80px.
- White and charcoal surfaces with context-specific fine neutral borders, restrained offset shadows, 20–28px panels; pill actions. No glows, metallic text or background grids.

## Interaction and motion

Reuse installed Motion. Respect reduced-motion globally. Use short interruptible opacity/position transitions for the details pane, selected actions and folder navigation. Keep visible content usable immediately. Preserve dialog focus trap, Escape and focus restoration. Mobile toolbar must fit compactly and prioritize Upload; details appear on demand rather than squeezing the list. No scroll hijacking or new dependencies.

## Scope boundaries

Keep existing access checks, authentication, reservations, safe upload confirmation, session revocation and Trash rules. Backend changes are limited to accepted favourites/filter requirements. The upload coordinator changes frontend ownership, not provider architecture. Do not seed mockup content into real accounts.

Do not add AI, paid plans, folder sharing, editable recipient roles, passcoded links, custom share expiry, password recovery, email verification, native apps, offline sync, version history, duplicate detection or resumable uploads after refresh. Do not show controls for unbuilt features. **Move-to-folder UI is deferred for the entire redesign, including Phase 3:** no Move menu item, destination picker, move dialog or drag-to-folder mutation. Preserve existing server move capabilities and tests without extending their UI. This does not defer Move to Trash or restore, which remain in scope. A new all-events activity feed is also deferred. Do not edit the interview guide. README receives ordinary product/setup updates after each relevant phase.

## Exact design system

This section supplies concrete defaults for final review. It takes precedence over earlier approximate sizes in this document. The approved visual foundation is unchanged.

### Selected pictures and how to use them

**Sidebar refinement:** [Expanded labelled navigation](docs/design/references/sidebar-expanded-structure.jpg) and [collapsed curved rail](docs/design/references/sidebar-collapsed-curve.jpg) refine only the selected dashboard navigation. Borrow structure/contour, not their blue/purple backgrounds, brands or unrelated features.

**Current dashboard authority:** [Selected mixed dashboard](docs/design/references/selected-mixed-dashboard.png). This replaces the earlier all-light B file workspace.

- [Earlier combined B — historical light-workspace reference](docs/design/references/approved-combined-b.png): main dashboard composition, joined file workspace, pill controls and light surfaces.
- [Approved full landing page](docs/design/references/full-landing-light.png): complete public-page section order and file/folder compositions.
- [Matching app screens](docs/design/references/matching-app-screens.png): sign-in, upload, sharing, Trash, storage and mobile family.
- [Pearl and Graphite reference](docs/design/references/pearl-background-and-buttons.png): explicitly chosen pearl-grey background and button curves.
- Pastel Folders supplies lavender/sky/peach folders; Ink & Indigo supplies the file-list-plus-details arrangement. Its blue sidebar is excluded; the charcoal file-list-and-details workbench is now explicitly selected by the user.

Local copies of the current dashboard and four earlier reference boards live in `docs/design/references/` so the plan does not depend on temporary clipboard paths. They are visual references, not raster backgrounds for the working UI. Generated labels, example diagrams, folder counts and sample data are illustrative; actual application semantics and access checks take precedence. No separate dark-mode review is required because separate themes are removed. Review the fixed mixed mobile and secondary-page layouts before implementing them.

### Sidebar — selected structure and curved silhouette

The user approved combining Image 1's labelled expanded navigation with Image 2's gently curved collapsed rail. These references refine the sidebar only; they do not replace the selected pearl/charcoal dashboard or add a saturated-blue sidebar.

**Expanded desktop (232px):** brand at the top, 44px navigation rows with 20px icons and visible 14px labels. Order stays My files, Favourites, Shared with me, Shared by me, Recent uploads, Trash. Keep the folder tree in a separately expandable scroll region, storage status near the bottom, and Account settings accessible through the profile menu. Do not copy the reference's unrelated calendar/lesson/task destinations or duplicate an icon-only rail alongside every expanded label.

**Contour and active item:** a subtle continuous rounded sidebar silhouette, with 24px outer corners where exposed and gentle 12–16px concave shoulders at the active-row connection toward the main canvas. Active item keeps a quiet lavender fill, readable dark text and a clear icon; no neon/glow. Use a shared decorative CSS/SVG layer for the contour, behind ordinary semantic navigation links. It must not clip focus rings, menus, hit areas or tree scrolling. No notch over the file workspace and no curved cutout around each inactive row. At small widths or forced colors, simplify the contour to a plain boundary while retaining an obvious active state.

**Collapsed desktop (72px):** one slim light/pearl icon rail with the gentler curved right silhouette inspired by Image 2. Center 20px icons in 44px targets with 14px side insets. Keep the same order and active indication. Each icon retains a full accessible name and a readable tooltip on hover/focus. The logo icon and an explicit Expand navigation button remain reachable. Do not rely on hover to expand or make the contour itself a control.

**Folder tree and storage when collapsed:** replace the deep tree with one named Folders control that opens a bounded, labelled tree popover/drawer; preserve account-isolated expansion state. The storage footer becomes a named Storage link/status with its full used/quota description available on focus and activation; do not invent an unreadable decorative mini-chart. These controls open actual existing destinations, not dead visual placeholders.

**Mobile/tablet:** use a labelled light drawer rather than copying the curved icon-only rail. Drawer width min(300px, viewport minus 48px), scrollable navigation, explicit Close navigation, safe-area padding and dimmed backdrop. Opening traps focus and isolates background; closing returns focus to its trigger. Backdrop/Escape work during the transition. Current-page activation closes the drawer without breaking uploads or query state. Regular mobile browsing does not need an always-visible rail consuming file width.

**Motion and persistence:** explicit Collapse/Expand and existing Ctrl/Cmd+B act only when focus is not inside an editable field or modal. Width 232↔72px over 220ms ease-out; labels fade over 100ms without re-announcing the full menu, and retained controls preserve focus. Use a reversible transition, no rebound, no per-icon stagger and no complex SVG path morph. On route change, the active marker/contour may shift over 160ms when distance is small; skip long animated travel and preserve native navigation responsiveness. Reduced motion settles instantly. Remember desktop collapsed state per browser without persisting private file names. Recompute details-pane eligibility as available content width changes; do not compress the list below its minimum width.

**Acceptance:** compare the selected dashboard with expanded and collapsed refinements at 1440/1024px and the labelled drawer at 768/390/320px. Verify keyboard names/order/current-page state, tooltips, folder popover, storage link, collapse while focused, route changes, long labels, overflow, zoom, forced colors and reduced motion. No focus clipping, duplicate navigation landmarks or blue/purple full-height background. Reference geometry is an art direction target; adjust a few pixels if required to preserve hit targets and readability, and record the rendered decision.

### Brand, logo and icons

Proposed logo: the stacked-folder outline mark from B, 24px viewBox, rounded joins, 1.75px stroke. The user has not answered the earlier logo choice, so this is a recommendation pending final review. Mark28px desktop/24px mobile; wordmark Manrope700,20px/28px; gap8px. Keep half-mark clear space. Charcoal on light, soft white on dark. Use the same proposed mark for navbar, auth, public share, favicon and loading fallback; the cloud mark in the dashboard picture does not resolve the pending logo choice. No spinning lock dial.

Reuse existing SVG icons through shared exports, not a new icon dependency. Icons16px inline,18–20px controls,24px section marks,1.75px stroke. Decorative icons are aria-hidden; icon-only controls have accessible names. No emoji as functional icons. Stable folder-tone assignment comes from identity, not sorted position; color does not replace the folder name.

### Fonts and typography

**Primary font: Manrope.** One family for headings, forms, navigation and reading. Use actual weights400/500/600/700/800; no synthetic light or extra-bold styles. Code previews alone use `ui-monospace, SFMono-Regular, Consolas, monospace`. Fallback is `Manrope, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif`.

Self-host a licensed Manrope variable WOFF2 under `client/public/fonts/` when source/licence availability is verified; preserve the licence notice, use `font-display:swap` and preload only the critical file. No font runtime package. Remove the redundant Geist/Geist Mono/Inter request only when the replacement is ready. If the asset cannot be obtained, report fallback rendering honestly. Real font loading must be checked; screenshots from tests blocking font CSS are not typography approval.

Phase 1 must verify the **actual shipped WOFF2**, not assume numeric support from the family name. `tnum` is an OpenType feature tag, not a separate font table; inspect its available substitutions/features and actual digit advance widths. Exercise `font-variant-numeric: tabular-nums` at weights400/500/600 using `4.8 MB`, `312 MB`, `Dec 2 2026`, plus digit-only comparisons such as `111111` and `888888`. Confirm Manrope really loaded, compare digit advances at equal font size/weight, and inspect right-aligned size columns. Tabular digits do not give entire mixed strings equal width: punctuation, letters and character count still differ. If the asset has naturally equal-width digits, record that even if it lacks a `tnum` feature. If proportional digits remain, use an explicitly documented verified numeric-only fallback for data cells or choose a suitable licensed font build; do not silently claim alignment support. The Phase 1 specimen records the asset and outcome.

When removing Google Fonts links/preconnects, inspect `client/scripts/security-headers.js`, `client/test/hosting.test.js`, generated hosting output and remaining dependencies. If no font resource uses them, remove `https://fonts.googleapis.com` from `style-src` and `https://fonts.gstatic.com` from `font-src`; retain same-origin font allowance. Preserve required `https://accounts.google.com` directives for Google sign-in: Google Fonts and Google authentication are separate dependencies. Add regression assertions for the final font policy and retained authentication directives, then build/check actual generated headers. Do not perform this source cleanup during planning.

| Role | Desktop size/line | Mobile size/line | Weight/tracking |
| --- | --- | --- | --- |
| Landing hero | fluid56–80px /1.03 | 42–52px /1.08 | 700, -0.04em maximum tightening |
| Landing section | 40/46px | 28/34px | 700, -0.025em |
| App title | 30/38px | 26/34px | 700, -0.025em |
| Dialog title | 20/28px | 20/28px | 700, -0.02em |
| Section title | 18/26px | 18/26px | 700, -0.015em |
| Lead paragraph | 18/28px | 17/26px | 400, normal |
| Body/legal | 16/26px | 16/26px | 400, normal |
| File name/nav/control | 14/20px | 14/20px | 500–600 |
| Form label | 14/20px | 14/20px | 500–600 |
| Input value | 16/24px | 16/24px | 400 |
| Metadata/helper | 13/19px | 13/19px | 400–500 |
| Badge/shortcut | 12/16px | 12/16px | 500–600 |
| Code preview | 13/21px | 13/21px | 400, monospace |

No functional text below12px. Body max65ch, legal70ch. Use sentence case; no decorative mono or all-caps micro-labels. Filenames truncate only in lists; Details wraps the full name with overflow-wrap. Tabular numerals for sizes/progress. Locale-aware dates have an unambiguous full value available. Heading line breaks adapt to width; do not bake desktop-only breaks into mobile.

### Fixed surface assignment by page and component

| Region | Surface assignment |
| --- | --- |
| Global canvas / topbar / sidebar | Pearl canvas, white navigation and header, ink labels, quiet lavender active item. No dark sidebar or OS-driven change. |
| Folder strip / breadcrumbs / page actions | Light surfaces with lavender/sky/peach folder bodies and readable ink. Charcoal pill main actions; preserve the user's preferred curves instead of the reference's squarer purple buttons. |
| My files / folder / Favourites / recent / sharing collections | One charcoal content workbench containing the file list or grid AND the preview/details area. Light page title/actions/folders stay above it. Uniform light-on-dark labels/dividers inside; no random alternating row backgrounds. |
| Selected file / preview / metadata | Lavender selected row with white text; slightly raised charcoal pane, white original PDF page or unmodified image, light metadata. Closing details leaves a full-width charcoal list. No standalone white metadata panel inside this selected dashboard design. |
| Incoming/outgoing share and Trash collections | Charcoal collection area and readable contextual badges; management dialogs remain light. Empty/loading/error states inherit the same region, not a white flash. |
| Account settings / storage | Light reading/forms and factual breakdown surfaces; charcoal emphasis for a summary only when purposeful. No unnecessary large dark form input blocks. |
| Create / rename / share / upload dialogs | White/pearl surfaces with charcoal pills, readable validation. A compact persistent upload panel may use a charcoal header with light progress rows. |
| Auth | Light form; optional charcoal brand/art panel on wide screens. Mobile prioritizes the light form. No theme toggle. |
| Public share / full file preview | Light branded identity/navigation with a charcoal preview canvas. Image/PDF content retains original colors; unavailable text has adequate contrast in its actual region. |
| Landing | Keep approved full-length structure: pearl hero/sample/organization/recovery/FAQ/footer; charcoal sharing story and closing CTA with pale action labels/controls. Sample explorer mirrors the selected dark-list dashboard, not the old all-light screenshot. |
| Legal / 404 | Light readable content and matching pearl public chrome. Do not invert long legal paragraphs for decoration. |
| Mobile workspace | Light header and compact folder rows; charcoal Files region with readable rows/grid, optional dark preview sheet. Collapse details to a drawer/full preview instead of shrinking the list. |

Dark-region primary actions use a pale or lavender pill with contrasting label. Light-region primary actions remain charcoal. These are contextual variants of one button system, not separate themes. Inspect contrast on both backgrounds, including selected rows, disabled controls, menus, placeholders and errors. Do not color-filter photos or invert PDF pages. The screenshot's redundant tabs, Modified heading for upload dates, missing Favourites and sample logo are corrected by the agreed functional specification.

### Complete semantic palette — simultaneous surface contexts

| Role | Light shell / forms | Charcoal workbench / inverted sections |
| --- | --- | --- |
| Canvas | #E9E9E6 | #191A1E |
| Surface | #FFFFFF | #242630 |
| Quiet surface | #F5F5F3 | #2C2E39 |
| Raised surface | #FFFFFF | #32333F |
| Main text | #222426 | #F1F1F4 |
| Secondary text | #62646A | #B6B8C2 |
| Placeholder | #686B70 | #ACAFBA |
| Decorative divider | #D8D9D6 | #42444D |
| Necessary control boundary | #85888D | #737782 |
| Primary action background | #252628 | #ECECF1 |
| Primary action label | #FFFFFF | #202126 |
| Primary action hover | #3C3E42 | #DCDDE5 |
| Selected background | #ECE8FB | #6552B8 |
| Selected text | #4E3B85 | #FFFFFF |
| Accent/link | #6552A5 | #C4B4FF |
| Focus ring | #7458BF | #C4B4FF |
| Success background/text | #E9F4EC / #245F38 | #203A2B / #ADE6BE |
| Warning background/text | #FFF3D6 / #75520B | #40351D / #F5D58C |
| Danger background/text | #FCECEE / #A82A38 | #43272E / #FFB7C0 |
| Information background/text | #EAF0FC / #335788 | #243449 / #BAD4FA |
| Modal dimmer | rgba(24,25,29,.32) | rgba(0,0,0,.56) |

| Folder | Light strip body/tab/ink | Fallback for a folder inside an inverted surface |
| --- | --- | --- |
| Lavender | #EEE9FA / #D8CEF1 / #493C69 | #383147 / #514368 / #E7DCF9 |
| Sky | #E5F0F7 / #C8DFED / #31536B | #283B48 / #3B5669 / #D5EAF7 |
| Peach | #F9ECE2 / #F0D7C5 / #73513B | #49372E / #664C3C / #F6E1D1 |

Use semantic tokens scoped by surface context everywhere; both token sets coexist on one page. The light column applies to navigation, folder strip, forms and ordinary dialogs; the charcoal column applies to the complete file workbench, preview overlays and inverted landing sections. No component-specific hardcoded white text or black surfaces. Validate actual combinations: text4.5:1, large text3:1, meaningful controls/focus3:1. Decorative dividers need not substitute for a meaningful control boundary. Disabled states retain readable labels and proper disabled semantics. Photos/PDF pages keep their original colors; don't invert content. Status always includes words/icons.

Appearance is fixed, not selectable: no theme menu, appearance provider, persisted theme choice or OS-driven palette switch. Set the page color-scheme to light; scope color-scheme:dark only to genuinely dark control regions. Existing stale browser theme preferences must not override the fixed design. Base CSS renders the intended mixed appearance immediately. Style focus, selection, caret and native controls in each surface context; preserve forced-color outlines.

The earlier synchronous `/theme-init.js` requirement is superseded because there is no theme selection to resolve before paint. Do not create/load that script or add a theme boot path. If theme switching is requested in a future scope, the prior CSP-compatible parser-blocking external-script requirement must be reconsidered and tested then. Continue to preserve CSP and perform the independent self-hosted-font CSP cleanup.

### Spacing, shapes, depth and dimensions

Spacing scale:4/8/12/16/20/24/32/40/48/64/80/96px. Icon-label8px; related controls8–12px; label-field8px; field-helper6–8px; form groups20px; app sections24–32px; marketing sections96px desktop/64px tablet/48px mobile.

- Primary/secondary/danger buttons: capsule999px. Icon buttons: circle. Inputs12px radius; rows/cards16px; menus16px; dialogs24px; workspace24px; desktop outer shell28px. Menus/list rows are not forced into pills.
- Folder silhouette:16px body corners, approximately56×12px tab with a controlled joining curve. Keep real text/actions in HTML. Contours cannot clip focus rings, menus or hit regions.
- Light shadows: small `0 2px 8px rgba(25,26,30,.05)`, panel `0 8px 24px rgba(25,26,30,.07)`, overlay `0 20px 60px rgba(25,26,30,.16)`.
- Dark shadows: same offsets with black alpha .15/.20/.36; neutral boundary defines raised surfaces. No glow halos. Ordinary rows use spacing/dividers rather than a shadow each.
- Buttons44px height/20px inline padding; small36px visual with44px touch area; large48px/24px padding. Spinner16px preserves width. Input48px height/16px padding. Icon button40px visual/44px hit area. Checkbox18px visual with adequate target. Menu item40px. Focus ring2px plus2px offset.
- Header72px desktop/64px mobile. Sidebar232px/72px collapsed. Search240–520px desktop. File row64px desktop/72px mobile with40px thumbnail. Grid tile minimum180px; reserve140–180px preview height. Folder minimum200px width/about104px body.
- Details320px only if file region retains560px. Dialog480px, share560px, full preview max1200px; always bounded by viewport minus32px and internal scrolling. Auth form420px, auth content1120px, legal760px maximum.
- Stack: content0, sticky header20, dropdown40, upload panel45, backdrop60, dialog70, nested dialog80, tooltip90. Toasts inside a modal's accessible context or after close, not an unreachable global overlay. Batch bar and upload panel share a defined bottom utility area rather than covering each other.

### Responsive structure

| Width | Navigation | Files/details | Main gutter |
| --- | --- | --- | --- |
| 320–479px | Drawer, compact header | List-first, viewport-safe modal preview/details | 16px,12px at320 |
| 480–767px | Drawer | Optional2-column grid when tiles fit; overlay details | 16px |
| 768–1023px | Drawer/collapsible control | Container-based2–3columns, overlay details | 20px |
| 1024–1279px | Collapsible sidebar | Prefer drawer details unless all minimum widths fit | 24px |
| 1280px+ | Expanded sidebar default | Persistent320px details if at least560px files remain | 28px |

Use container width, not viewport alone. App uses100dvh with100vh fallback, stable main scroll area and no w-screen overflow. Mobile has one obvious Upload action, reachable New folder/filter/sort controls, full labels where possible, safe-area padding and simplified tab geometry. No forced desktop three-column composition. Check320/360/390/768/1024/1440 widths, landscape,200% zoom and400% zoom at1280px. Native scroll and pinch zoom remain available.

## Evidence and verification

Taste read: approved reference screenshots override generic category defaults. Design-system reference: incumbent React/Tailwind component structure with semantic tokens; the newly selected mixed dashboard supplies the current dashboard visual authority. Humanizer pass: simple action labels and truthful product claims, no unsupported comparison table.

Use existing client unit checks, lint and production build; browser regression journeys against isolated PostgreSQL/provider substitutes. Add meaningful coverage for new preview/detail selection and responsive composition. Inspect rendered desktop and mobile, error/loading/empty and populated states, keyboard focus, fonts and contrast. Live providers and deployment are separate checks.


## Detailed workspace behaviour

Status: draft for review. Confirmed decisions above stay fixed. Numerical values and unconfirmed behaviors below are concrete proposals for approval, not implemented features.

### Audience and navigation

One product for personal use, students and creators. Avoid separate audience-specific dashboards or modes. A document is easy to find in a list; media is easy to recognize in a grid. Let users switch views and remember the choice per browser. No marketing claim that native apps or live collaboration exist.

Sidebar order: My files, Favourites, Shared with me, Shared by me, Recent uploads, Trash. Keep folder tree in an expandable section, storage meter near the bottom, and Account settings in the profile menu. Favourites is the only new full page (`/favourites`). Keep `/recent` but label its existing upload-date list honestly as Recent uploads; an all-events audit feed is not in this scope. Keep legacy routes working.

Desktop sidebar 232px expanded, 72px collapsed; overlay drawer on narrower screens. Main layout: global header, page title/actions, pastel folder strip, then the joined file workspace. **Do not add All files / Recent uploads tabs to `/dashboard`.** Use a single noninteractive Files heading shaped like the approved joined surface, without tab roles or a dummy active/inactive control. Folder/root scope stays explicit. Recent uploads exists only at `/recent`, with its own flat newest-owned-uploads query and pagination. No nonfunctional controls to imitate the generated picture.

### File and folder interactions

- Desktop file click: select that file, show its metadata in a nonmodal details pane, retain keyboard focus on the source item. Double-click or explicit Open opens full preview. Keyboard Enter opens preview. Selection styling must distinguish focused/inspected item from multi-selection checkboxes.
- Desktop folder click: open the folder on one click. Explicit Open and keyboard Enter also enter it; Details remains available in the item menu. Selection mode, checkboxes and modifier clicks select without opening. File behavior remains unchanged.
- Checkboxes, Ctrl/Cmd-click and a visible Select action support multi-selection. Shift-range selects only the current loaded, visible item order; no claim to select unloaded pages. The batch bar states its exact selected count. Navigation/search/filter changes clear selections outside their scope.
- Space toggles selection on a focused item; Ctrl/Cmd+A selects visible items when focus is outside inputs/editable regions. Escape dismisses the topmost popup first, then the details pane/selection as applicable. A full dialog owns Escape while open.
- Mobile: tap file opens preview; tap folder enters it. Overflow contains Open, Details, Favourite and allowed owner actions. Long-press starts selection, with a visible Select action as an equally capable alternative. Cancel a long-press on scrolling/movement, avoid accidental actions and preserve text input behavior.
- Back from preview restores underlying scroll and focus. Browser Back from folder restores previous path, query and position when available. Pagination/filter state belongs in the URL when practical, excluding private content tickets.
- Renaming keeps the active item and updates names in related local views; moving or trashing removes it from the current scope after success. Pending writes disable only conflicting controls; failures keep the item and offer a clear retry.

### Favourites — confirmed addition, proposed details

Favourites cover owned files and folders only, private to the owner and saved on the server across devices. They grant no sharing permission. Use a star action in the item menu and details pane, and a separate Favourites page using the shared explorer presentation. A favourite can be removed without deleting its file.

Star state survives rename and move. Trashed items disappear from Favourites while retaining the preference for a later restore. Permanent deletion removes the preference with the item. An un-favourite failure restores the previous state and reports the failure; prevent duplicate toggles while a write is pending. Do not store authoritative favourites in localStorage. Choose the smallest schema change for owner-only file/folder preferences during implementation; a generic collaborative bookmark system is unnecessary.

### Filters and search — confirmed addition, proposed scope

Search by name across owned files/folders using the current global-search meaning. Show scope explicitly: My files versus This folder; default global search across owned active items. Shared and Trash pages retain their own access scopes and must not leak names or counts from inaccessible items.

Filters: file type (images, PDFs, documents/text, video, audio, archives, other), upload date (any, last 7 days, last 30 days, custom range), size (any, under 1 MB, 1–10 MB, over 10 MB), and sharing (any, public link, shared with accounts, not shared). Sharing modes may overlap: an account-shared file can also have a public link. Never label account-shared files Private merely because isPublic is false. Server-derived access facts determine badges.

Type choices OR together; different filter groups AND together. Apply constraints before pagination/counts on the server. Reset page to 1 on changes. Display active filter chips plus Clear all. Distinguish an empty folder from no matching results. Keep the six existing sort choices, named Uploaded newest/oldest, Name A–Z/Z–A, Size largest/smallest. Do not call upload time Last modified. Date-only custom ranges use a specified local-day boundary converted consistently for queries. Size boundaries are non-overlapping in bytes.

Folders remain navigable when file-specific filters are active, in a separately labeled folder section; do not assign MIME/size facts to folders. Search-only can match folder names. The Favourites page has clearly separated folder/file results under the same rule.

### Details and full preview

Desktop details pane: approximately 320px at wide widths, compact metadata when the remaining list would be too narrow; below the defined minimum-width layout open details in a dismissible drawer instead of squeezing the list. Recompute layout rather than assuming every laptop fits a third column. Include name (wrap when needed), type, size, uploaded/updated timestamps with truthful labels, owner where available, folder location, sharing summary and permitted actions. Do not expose Cloudinary public IDs, raw provider URLs, session tokens or internal cleanup state.

Full preview: image with contain-fit and optional deliberate zoom; PDF via existing supported browser rendering; video/audio using actual supported browser formats; bounded text/code preview using the current safe reading helper; office/unknown format with a truthful unavailable message and Download. Do not promise thumbnails/previews for every codec or office file. Load images lazily; avoid loading whole PDFs/videos for every visible grid tile. Use real accessible content delivery or a type-cover fallback, not imaginary generated covers for user files. A failed thumbnail does not remove the file or break its menu.

Owner actions: Open, Download, Favourite, Share, Rename, Move to Trash. Incoming shares expose only permitted Open/Download/details; no owner-only mutations or favourites in the first version. A deleted/revoked file clears its preview and refreshes the view. Multi-selection replaces single-file details with an accurate selection summary.

## Detailed page specifications

The structures below are the intended reading/rendering order, with desktop/mobile changes and real interactions. Shared component and state rules apply to every page; pages do not get separate palettes or one-off button systems.

### Landing `/` — full structure

`PublicHeader → Hero → SampleWorkspace → OrganizationStory → SharingStory → RecoveryStrip → FAQ → FinalCTA → PublicFooter`

1. Header: brand; Your workspace/Sharing/FAQ anchors; Sign in and Create account pills. Mobile replaces middle links with a named menu, keeping main actions reachable. Anchor targets have scroll margin so a sticky header cannot hide them.
2. Hero: Your files, thoughtfully organized. Supporting sentence: A clear home for your documents, ideas, and everyday files. Left text/right layered pastel folders, document covers and a coastal photo; mobile stacks text first. Create your vault opens registration; Explore the workspace scrolls to sample. Truthful1GB/no-card note. No unsupported security/performance badges.
3. Sample explorer: labelled Sample workspace; same app primitives, fictional example account/files. Folder selection/filtering works locally. Demo Upload/Share/Restore explains the real flow rather than pretending a real account mutation happened. Never send demo recipient input to real APIs.
4. Organization: Everything has its place; nested folder/breadcrumb composition plus concise search/folder explanation. Text and illustration do not repeat the hero layout mechanically. No unlimited-depth or instant-performance claims.
5. Sharing: Share a file. Stay in control. Dialog illustration on one side, explanation on the other; distinguish public links from account sharing. Downloaded copies cannot be recalled. Revoke stops future access.
6. Recovery: A second chance for deleted files. Quiet wide strip with sample file/Restore and truthful Trash explanation. No fake irreversible-delete Undo.
7. FAQ: storage, recipient accounts, restore and revocation. Native disclosure semantics, one answer open, readable without animation.
8. Final action: Make room for what matters; Create account pill. Signed-in users get Open my files where appropriate, without forced redirect off landing.
9. Footer: brand, Terms, Privacy, Sign in, current year. No links to unbuilt pages, fake testimonials or paid plans.

Both light and charcoal surface contexts are full compositions. Mobile reduces displacement, stacks demonstrations and never pins a tall scene. Expressive motion serves file/folder stories; native scroll stays usable. Artwork must match the approved picture, not generic SaaS geometric blobs.

### Login `/login`

`AuthLayout → BrandPanel + LoginForm → Legal/registration links`

Desktop approximately52/48 split with420px form; mobile form-first with small brand and no oversized decorative panel. Title Sign in to VaultDrive. Email or username, Password, visibility toggle, Sign in, separator, Google, Create account. Preserve existing IDs/payloads and use appropriate autocomplete. Required-field errors appear next to fields; invalid credentials and network failure are distinct. Preserve identifier, never password in logs. Pending submission disables only conflicting submit controls. Google cancel/failure leaves a usable form. Return only to a validated same-app destination or My files; no external redirect parameter. No Forgot password until that feature is explicitly built.

### Register `/register`

`AuthLayout → BrandPanel + RegistrationForm → Terms/Privacy + Sign-in link`

Username, Email address and Password with existing backend requirements, readable helper text, visibility control, Create account and Google. No extra fields purely for appearance. Match server validation rather than inventing a new policy. Allow paste/password managers. Inline duplicate/invalid-field errors; network error above submit; retain safe values. Success enters the real signed-in workspace, not an invented verification screen. Mobile keyboard must not obscure errors/submit.

### My files `/dashboard`

`AppShell → PageHeader → ActionToolbar → FilterChips → FolderSection → FileWorkspace(List/Grid + Details) → Pagination → Shared utility rail`

Title My files with a small optional greeting. The complete list/grid and details live within one charcoal workbench below the light folder strip; this is not a white list with only a dark preview. Upload files primary, New folder secondary; filter/sort/view controls. Default List follows the selected mixed dashboard; remember browser view preference. Folders are separately counted and do not occupy file pagination slots. Counts distinguish this page from total matches. The file region has one noninteractive Files heading; no All files / Recent uploads tab pair. `/recent` owns the distinct flat latest-upload view. Empty root explains upload/create; no matches offers Clear filters; failed requests show Retry rather than an empty vault. Keep errors/loading/data scope accurate. Do not insert demo files into an empty real account.

### Folder `/folder/:folderId`

`AppShell → Breadcrumb → FolderHeader → Same explorer sections → Destination-aware uploads`

Breadcrumb keeps root/current/relevant ancestors; overflow opens a keyboard menu. Upload destination explicit. Owner-only rename/favourite/Trash; selected folder details use actual direct counts, never invented recursive totals. One click, explicit Open or Enter enters a folder; its item menu provides Details. File inspection/preview behavior is unchanged. Missing/restricted folder has Go to my files and an accurate error. Preserve back navigation and prevent stale scope results. Deep/corrupt trees have guarded traversal, not endless recursion.

### Favourites `/favourites`

`AppShell → Header → Search/filter/view → FavouriteFolders → FavouriteFiles + Details → Pagination`

Owned favourites only; original location shown. Remove from favourites never means Delete. Keep selection/focus after removal. Trashed favourites hidden while retaining preference; restore returns them; purge removes preference. Empty: Keep important files close with star/menu guidance. Server-backed across devices; no account leakage from local state. Folder and file counts/pagination are separately truthful.

### Shared with me `/shared`

`AppShell → Header/explanation → Scoped controls → IncomingFileList/Grid + Details → Pagination`

Show owner and actual shared time where returned. Recipient actions Open/Download/Details only; no owner mutations, public-link generation or favourite in this scope. Revoked/deleted access updates both list and preview with an unavailable message. Distinguish no shares from fetch failure. Search/counts operate only on accessible incoming records, never an owner's full folder or metadata.

### Shared by me `/shared-by-me`

`AppShell → Header → Scope/filter controls → OutgoingFiles → ShareManagementDialog`

Show public-link and account-sharing indicators independently. File may have both. Manage/copy/revoke/grant/remove use actual APIs and separate pending/error states. Confirm revocation with concrete effect; do not imply copies already downloaded vanish. No folder sharing, role editing or invitation-sent message when the action only grants account access. Failed recipient action leaves other successful changes intact.

### Recent uploads `/recent`

`AppShell → Recent uploads header → Sort/filter → LatestOwnedFiles + Details → Pagination`

Current data is upload-based, not an activity audit. Fetch newest on server with truthful pagination; avoid a client-sorted12-item slice presented as complete. Group Today/Yesterday only when correct; otherwise full dates. No opened-recently/events claim without stored evidence. Usual Open/Download/Favourite/Details. Empty copy refers to uploads, not folder events this feed does not track.

### Trash `/trash`

`AppShell → Trash header/explanation → Item list + deleted time/location → Selection actions → Restore/Delete confirmation → Result feedback`

Restore and Permanently delete are distinct. Name/count included in confirmation; safe initial focus on Cancel. Missing/trashed original parent uses existing root fallback and states the actual result. Pending provider purge is not falsely recoverable. Partial batch failures remain visible. Do not lower quota before confirmed cleanup. No fake Undo or Clear Trash unless full-target backend semantics are actually implemented; selected-item purge stays scoped. No typed filename ritual for every ordinary single-file delete.

### Storage `/storage`

`AppShell → UsageSummary → AccessibleSegmentBar → CategoryRows → RetainedSpaceExplanation → CleanupLinks`

Actual used/free of existing1GB quota. Text equivalent for every segment; retain Other/reserved instead of forcing incomplete category totals to sum. Explain Trash, tracked avatars, cleanup and reservations honestly. View large files uses actual size sort/filter; Open Trash works. No paid Upgrade. Zero/full/over-quota/read error states explicit. Provider cleanup failure keeps bytes counted. Refresh updates values without resetting navigation.

### Account settings `/profile`

`AppShell → SettingsHeader → Desktop section index/Mobile stacked sections → Profile → Password → Account information → Sign out`

Avatar/update/remove, editable username, read-only email follow existing APIs. Save only changed fields; retain entered data on errors. Avatar success waits for verification. Google-only users Set password; existing-password users current/new/confirm fields. Validate against server; explain other-session revocation truthfully. No Appearance section or theme switch is included; account settings use light forms within the fixed mixed site. No unsupported Google unlink, email edit, account closure or device inventory. Sign out during uploads offers Stay or Stop uploads and sign out; session expiry cannot be blocked by that prompt.

### Public file `/share/:shareToken`

`PublicHeader → FileIdentity → SupportedPreview/Fallback → Download + Status → Small public footer`

No app sidebar/sign-in wall on a valid public link. File name/type/size from API; no raw provider URLs/secrets. Sign in/Create account are secondary. Invalid/revoked/not-found uses neutral unavailable copy without disclosing private existence. Expired content tickets can refresh through active link metadata under current rules; ticket expiry is not link expiry. Supported preview/download has loading/failure; unsupported formats get an honest fallback. No forced signup to download.

### Terms `/terms` and Privacy `/privacy`

`PublicHeader → ReadingHeader → Contents → ExistingSectionCopy → PublicFooter`

760px maximum reading layout,16/26px text, anchored headings, desktop contents/mobile disclosure. Preserve substantive current copy and verified existing effective date; do not invent certification/legal review. Visible underlined links. Both light and charcoal surface contexts, keyboard and deep anchors work. These pages do not inherit app-only navigation.

### 404, redirect and session restore

`Appropriate brand/header → Explanation → Home/My files action`

Unmatched routes retain helpful404 content; `/app` still redirects. No login/404 redirect loops. Session restoration uses a quiet fallback, not a timed branded intro. Session expiry clears private data/queue, stops private work and gives a clear login explanation. Offline/403 is not silently rebranded404. Sign-out/account switch cannot expose earlier account results.

### Shell, menus and notifications

`AppHeader(search/upload status/notifications/profile) → Sidebar or mobile drawer → Route main → Shared utility rail`

Sidebar: My files, Favourites, Shared with me, Shared by me, Recent uploads, Trash; expandable Folders; storage footer. Profile menu Account settings/Sign out. Search Ctrl/Cmd+K cannot hijack a dialog. Account menu and notifications have keyboard/focus/outside/Escape behaviour. Actual notification types only, unread/loading/empty/error/read states; no fabricated real-time backend. Sidebar collapse/view preference per browser, account-sensitive folder expansion/state isolated. Upload status remains accessible across routes.

## Full page coverage summary

| Page | Composition and main actions | Required special states |
| --- | --- | --- |
| Landing | Approved full-length image: nav/hero, clearly labeled sample explorer, folders story, sharing story, recovery strip, FAQ, final CTA/footer. Create account and Sign in remain obvious. | Desktop/mobile recomposition, both light and charcoal surface contexts, sample controls clearly demonstrations, anchor targets visible under header, content usable without animation. |
| Login | Shared brand/composition panel plus compact white/raised form; identifier, password, show/hide, Sign in, Google, register link. | Invalid credentials, network error distinct from invalid session, Google failure/cancel, pending submit, autofill and keyboard. No Forgot password link for an unbuilt flow. |
| Register | Same auth family; existing username/email/password requirements, visible validation, Google and legal links. | Invalid/duplicate fields, backend validation, password visibility, pending submission and failure. No invented email-verification success. |
| My files | Header with upload/new folder, folder strip, files list/grid, filters, pagination and details. Default List follows the selected mixed dashboard. | First use, no matches, partial loading, request error, quota reached, removed item, very long filenames. |
| Folder | Shared explorer plus breadcrumb and folder title; upload destination is explicit. | Deep breadcrumb overflow, empty folder, inaccessible/missing folder, cycle rejection from existing backend, navigating during requests. |
| Favourites | Shared list/grid with owned favourite folders and files; star state and original location. | No favourites, un-favourite pending/failure, trashed items hidden, restore makes eligible items visible again. |
| Shared with me | File list with owner/shared date when supplied, preview/download and accurate permission messaging. | No shares, revoked access during browsing, owner trashed/deleted item, failed download. |
| Shared by me | File list, independent public-link/account-sharing badges, open management dialog. | No outgoing shares, list/access fetch error, revoke/copy success, partial recipient failure. |
| Recent uploads | Latest owned uploaded files, clear Uploaded labels; list/grid reuse where appropriate. | No uploads, request failure, no fabricated open-history/activity events. |
| Trash | Files/folders with deletion date, restore and permanent-delete actions. Selection counts and two distinct destructive flows. | Restoring into missing/trashed parent falls back to root under existing rules; pending purge cannot pretend to restore; partial failures remain visible. |
| Storage | Actual total used/free, accessible segmented breakdown/list, files/Trash/avatar/reservations explanation; useful links to large files and Trash. | Zero/full quota, over-quota retained assets, unavailable breakdown, successful cleanup only after provider confirmation. Do not show an upgrade plan or sum partial category totals as complete usage. |
| Account settings | Profile/avatar section, username/email as existing permissions allow, password/set-password and provider controls actually supported; fixed-context styling. | Google-only versus password account, avatar upload failure, validation/save errors, password changes revoke other sessions according to current code. No device/session management or account deletion invented. |
| Public share | Calm branded file cover, filename/type/size, supported preview and Download; optional Sign in/Create account links. | Invalid/revoked link, owner deletion, provider error, unsupported preview, download pending/error. Do not require an account for valid public access. |
| Terms / Privacy | Comfortable reading width, clear headings, short contents/navigation on larger screens, consistent public header/footer. | Long copy, mobile anchors, keyboard, existing factual/legal meaning preserved; no claim of legal review. |
| 404 | Short explanation, Go to my files or Home as appropriate, browser-friendly return action. | Signed-in/out variants without blocking access or redirect loops. |
| Shared shell | Brand, search, notifications, profile, fixed surface roles; expanded/collapsed nav and mobile drawer. | Notification unread/read/empty/error, menu keyboard/focus, sidebar persistence, session expiry, sign-out loading/error. |

## Component contract — proposed shared system

| Component family | Anatomy and required states |
| --- | --- |
| Brand | One stacked-folder mark and VaultDrive wordmark; dark/light variants, compact icon version with accessible name. No literal spinning vault dial. |
| Button / IconButton | Primary charcoal in light, pale ink-compatible primary in dark; secondary outlined, quiet, danger. Pill shape; visible labels/tooltips for icons, 40–44px regular height, 44px touch target. Default, hover, focus-visible, pressed, disabled, busy. Busy state preserves width and announces action. |
| Text field / Password | Persistent label, value, placeholder, optional helper, inline error, focus, disabled/read-only; password toggle named and stateful. Native autocomplete attributes and paste work. |
| Checkbox / Selection | Explicit accessible names and mixed state; no checkbox nested inside another button. Focus indication distinct from selected styling. |
| Menu / Popover / Tooltip | Anchor, items, separators, optional selected marker; keyboard order, Escape/outside dismissal, viewport collision; tooltip not the only label and dismissible. |
| Tabs / Segmented control | Clear active state, appropriate keyboard behavior; pill buttons inside a stable control. Tab switching does not reset unrelated state or show identical fake datasets. |
| Folder | Stable pastel from item identity, shaped tab, name, truthful file/subfolder count only if available, favourite marker and options. Hover/focus/selected/busy; no inaccurate recursive totals. |
| File row / card | Preview/type cover, filename, size/time, real sharing badges, favourite/selection and overflow. Readable data columns; narrow view drops secondary columns before truncating names excessively. |
| Navigation | Full labels desktop, optional collapsed tooltips, mobile drawer with close/backdrop, scrollable deep tree with explicit expand buttons. |
| Breadcrumb | Current path, parent links, ellipsis menu for deep paths; reachable current folder and no horizontal page overflow. |
| Details / Preview | Open/close control, content skeleton/error/fallback, metadata/actions; nonmodal desktop pane versus modal mobile drawer/full preview with correct focus handling. |
| Upload / Queue | File chooser/dropzone, destination, size/limit validation, per-file queued/uploading/confirming/completed/failed/cancelled states; real byte progress never equals saved before confirmation. Retry only failed/retry-safe work; closing UI does not silently cancel or lose work. |
| Share dialog | Public link and Account tabs, actual existing recipients, generate/copy/revoke, recipient input, grant/remove; independent request states and useful error text. No edit-role selector. |
| Create / Rename | Names and inline backend validation; preserve entered values on errors, prevent duplicate submission, retain ownership checks. Move-to-folder controls/dialogs are deferred, including Phase 3; existing server move behavior remains unchanged. |
| Confirmation | Target name and effect; Trash reversible versus permanently delete irreversible. Safe initial focus, explicit destructive label, submitting/error state. No fake Undo for irreversible work. |
| Notifications / Toast | Unread/read, loading/empty/error/retry; concise event. Toast live announcement, dismiss, consistent duration; actionable/errors need sufficient reading time. No per-percent screen-reader announcements. |
| Pagination / Filters | Truthful total/page bounds, selected options, active chips and clear; changes reset page and stale requests cannot win. |
| Skeleton / Empty / Error | Preserve layout while loading, no blank invisible entrance; explain first use versus filtered-empty versus failed request; retry respects current scope. |
| Surface context | One fixed mixed palette; light navigation/forms and charcoal list/preview/selected landing sections. No Light/Dark/System control or persisted preference. |

## Mixed-surface summary

| Role | Light shell / forms | Charcoal workbench / inverted sections |
| --- | --- | --- |
| Main canvas | Pearl #E9E9E6 | Graphite #191A1E |
| Main surfaces | #FFFFFF | #242630 |
| Inset/quiet panels | #F5F5F3 | #2C2E35 |
| Primary text | #222426 | #F1F1F4 |
| Secondary text | #62646A | #B6B8C2 |
| Main action background/text | #252628 / #FFFFFF | #ECECF1 / #202126 |
| Selected background/text | #ECE8FB / #4E3B85 | #6552B8 / #FFFFFF |
| Borders | #D8D9D6 | #42444D |
| Folder family | Pale lavender / blue / peach | Muted lavender / blue / clay surfaces with light legible text |

These are starting tokens, subject to measured contrast and rendered approval. Validate text contrast at least 4.5:1 (large text 3:1), meaningful controls/focus 3:1, all actual foreground/surface combinations including disabled affordance clarity and status labels. Color is never the only status/selection signal. The charcoal region is a complete contextual composition, not a global CSS inversion. Photo/PDF contents retain their real colors; surround white pages with a neutral preview canvas. Both surface contexts must render correctly on first paint, with no theme animation or persisted-mode flash.

Typography proposal: Manrope, weights 400/500/600/700/800, subject to a specimen preview with real filenames and both light and charcoal surface contexts. 14px names/controls, 12–13px metadata, 15–16px body copy, 28–34px page titles, 44–80px fluid marketing display. Use tabular numerals for sizes/progress, no decorative mono. Long text can wrap in details; list truncation retains a recoverable full name through Details and accessible naming. Self-host the selected font if licensing/distribution allow and assets can be obtained through an approved source; no dependency installation just for fonts.

## Responsive and accessibility contract

- Validate 360, 390, 768, 1024 and 1440px widths, landscape and 200% zoom. Usable reflow through narrow/zoomed layouts; no page-wide horizontal overflow. Data-only scrolling, if unavoidable, has a clear named region.
- Mobile: compact header, one main Upload action, New folder/filter/sort in reachable secondary controls. Folder strip becomes compact cards/rows; previews/details use viewport-safe overlays with a persistent close control and safe-area padding.
- Tablet: collapsible navigation and optional drawer details; never force three compressed columns. Wide desktop: permanent navigation and nonmodal details only when a readable file region fits.
- Keyboard and screen-reader controls use native elements, labels, focus order/trap/return where appropriate, live updates at meaningful steps, no hover-only essential actions. Visible Select substitutes for long-press.
- Use touch target sizes and suitable spacing; avoid making a decorative tab shape the only hit target. Menus remain inside viewport after scrolling/resizing.
- Retain page/filter/selection context where meaningful; do not return focus to a removed element after deletion. Choose the next item or page title as a safe fallback.

## Motion catalogue — proposed numerical specification

CSS owns simple control feedback; installed Motion owns mounted/unmounted components and bounded layout transitions. Native browser media controls own playback. No added animation engine, scroll hijacking, pointer trails or artificial request delays. Durations below are defaults to tune against actual rendered playback before final acceptance.

| Interaction | Trigger / entry / settled / exit | Duration and easing | Interruption / reduced motion |
| --- | --- | --- | --- |
| Button | Hover: tone/shadow; press: scale .98; release returns1 | 120ms ease-out | Release/cancel resets; reduced motion uses color only |
| Input focus | Border/focus ring, persistent label; error copy appears in flow | 120ms color; error 140ms opacity | No shaking or moving focus; error text immediate in reduced mode |
| Landing hero | File layers settle 12–20px into composition; headline remains readable; one entrance | 450–650ms ease-out, layer offsets ≤70ms | No content hidden behind timer; static settled composition in reduced mode |
| Landing sections | Selected folder/share examples transition as they enter; different section anatomy, no repeated blanket fade | 300–450ms ease-out once | Native scroll, immediate content at anchors; reduced mode static |
| Sample explorer | Click sample folder/filter changes clearly labeled demonstration content | 180ms opacity/layout | Latest interaction wins; static replacement for reduced motion |
| FAQ | Explicit disclosure expands/collapses answer, chevron rotates | 200ms ease-out | Rapid retoggle reverses; instant expansion in reduced mode |
| Sidebar | Explicit 232↔72px collapse/expand; stable icon rail, labels fade; decorative curve follows layout | 220ms width /100ms label; active marker160ms | Reversible, no path-morph/bounce/stagger; retain focus; instant in reduced mode |
| Mobile navigation | Backdrop opacity plus drawer translate from edge | 240ms enter /180ms exit | Escape/back/outside works during motion; focus/inert follows visibility lifecycle; instant in reduced mode |
| Menu/popover | Opacity and 4px translation from anchor; exit small fade | 140ms enter /100ms exit | Reopening cancels exit; reduced mode instant; hidden items cannot retain focus |
| Tooltip | Hover/focus delay then opacity only | 350ms delay /100ms fade | Dismiss on Escape and pointer leave, no mobile dependency; reduced mode immediate appearance after delay |
| Folder selection | Background/border change only; folder tab does not bounce | 120ms | No image zoom or layout shift; reduced mode same static color change |
| Folder navigation | Swap scope safely, bounded 6px content movement with stable header | 160–200ms | Latest request wins, no queue of page animations; reduced mode immediate |
| File inspection | Selected row tint, pane content changes without resizing whole list repeatedly | 140–180ms ease-out | Latest selected file wins; no stale metadata; immediate in reduced mode |
| Details drawer | Slide16px/opacity, desktop pane appears within reserved stable column | 220ms enter /160ms exit | Reversible, collapse on narrow breakpoint safely; reduced mode instant |
| Full preview | Backdrop fade and preview panel scale .985->1, media loads independently | 220ms enter /150ms exit | Close during loading cancels reads; reduced mode instant, no zoom |
| Image zoom | User-triggered zoom only, contained pan when zoomed | 180ms ease-out | Escape/reset, keyboard alternatives; instant in reduced mode |
| List/grid switch | Content rearranges inside stable shell, preserve inspected item and focus | 180–220ms | No animating every file in a large dataset; reduced mode immediate layout |
| Batch bar | Slide6px/opacity into reserved/floating safe area | 180ms enter /120ms exit | No focus theft; reduced mode instant |
| Favourite | Star fills, optional tiny scale1->1.08->1 after saved action | 160ms | Failed mutation rolls back, rapid actions guarded; reduced mode fill only |
| Dialogs | Backdrop fade plus 8px panel translation; exit completes before unmount cleanup | 220ms enter /150ms exit | Focus trapped while modal remains visible, restored after close; reduced mode instant |
| Tabs/filter chips | Active indicator/tint and content change, no teleporting focus | 160ms | Latest state wins, request cancellation; reduced mode instant |
| Upload progress | Real progress bar interpolates short steps; label distinguishes confirming | 100–160ms linear | Never fake progress, announce meaningful states only; reduced mode width updates without tween |
| Upload completion | Row state changes to saved checkmark and concise success copy | 180ms opacity | No confetti or pause before dismissal; reduced mode instant |
| Upload failure | Inline reason and Retry/Remove, no shaking | 140ms opacity | User can act immediately; reduced mode instant |
| Toast | Small translate/opacity from stack edge, stack layout settles | 180ms enter /120ms exit | Dismiss/cancel, sufficient read time; reduced mode no motion |
| Notification badge | Count replacement, no perpetual pulse | 120ms opacity | Exact unread state; reduced mode immediate |
| Surface hand-off | Existing light and charcoal sections stay fixed as users scroll/navigate; no global theme transition | No theme animation | No palette switching or OS listener; standard route/overlay reduced-motion rules apply |
| Skeleton | Quiet neutral shimmer only while a real read is pending | 1400ms loop | Stop on settle/unmount/background; reduced mode static blocks |
| Error recovery | Error remains visible until retry starts; content returns without flash | 140ms opacity | Preserve scope and stale guards; reduced mode direct replacement |
| Restore/delete | Pending state then item removes/reappears after confirmed result | 160ms bounded layout | Never animate success before response; partial failures stay; reduced mode instant |
| Route loading | Shell remains stable, content skeleton/fallback not a long brand intro | No minimum delay | Fast route stays fast; reduced mode identical usable states |

Performance limits: animate primarily transform/opacity; no huge backdrop blur, continuous background motion, video autoplay or full-dataset stagger. Use lazy media and scoped cancellation. Native scroll remains responsive. Observe actual playback on desktop/mobile; an image alone is not evidence of smooth motion.

## Phase acceptance proposal

1. Foundations: light/charcoal surface-context and typography specimens, all primitive states, fixed mixed-surface rendering and first-paint check; lint/build and keyboard/contrast review. Stop for user review of actual specimens before expanding the system.
2. Workspace: shell, list/grid/folders, details and preview, desktop/mobile selection/navigation, both light and charcoal surface contexts; test stale responses, focus restoration, narrow widths and preview failures. Existing backend content/access protections stay intact.
3. Features and uploads: favourites schema/API/private authorization and filter queries/counts before pagination, plus one persistent upload coordinator. Test cross-user rejection, favourite persistence/restore/purge, filter boundaries, migration in isolation, navigation, cancellation, partial failures and uncertain confirmation. Document required rollout steps.
4. Management: sharing, Recent uploads, Trash, storage, account settings and notifications. Test owner/recipient/public permissions and revocation, partial batches, cleanup/quota states, profile/password boundaries and sign-out with active uploads. Verify each page's loading/retry and responsive states.
5. Public experience: landing, auth, public share, legal/404, both light and charcoal surface contexts, full page images and interaction playback. Verify real auth flows with substitutes locally; separate live Google/provider checks.
6. Integration: complete representative journeys, all page states, responsive/zoom/touch/keyboard/reduced motion, font failure and request errors. Run relevant client/server tests, lint, Prisma checks when schema changes, builds and browser checks. Audit every loader/shimmer/progress path under slow/failing requests and fix remaining defects. Record actual results and remaining live deployment limitations. Update README with ordinary product/setup instructions, not issue logs. Preserve the interview guide unless separately requested.

No phase starts from this draft alone. Final page/component/motion and feature choices must be approved, then each phase must be explicitly started. No commits, pushes or deployments without their own authorization.

## Implementation contract

### Loading and shimmer are required redesign work

Redesign the app/session loading screen, route fallbacks, skeleton/shimmer layouts, file/media previews, busy controls and real operation progress throughout the website. Phase1 supplies the shared primitives; Phases2–5 integrate and refine them on their pages, and Phase6 audits them together. The [loading contract and phase ownership](docs/UI_IMPLEMENTATION_PLAN.md#loading-shimmer-and-progress--required-redesign-scope) defines exact behavior and verification. Preserve pearl/charcoal regions, reserve final layout geometry, keep usable content during same-scope refresh, stop animations on success/error/unmount/hidden document, provide static reduced-motion/forced-color states and accessible concise status announcements. No artificial waits, fake progress, endless error shimmer or full-screen loader on every navigation.

### Motion precision and component state matrix

Use ease-out `cubic-bezier(0.22,1,0.36,1)`, exit `cubic-bezier(0.4,0,1,1)`, state/color `cubic-bezier(0.2,0,0,1)`, progress linear. CSS owns simple feedback; installed Motion owns entry/exit and bounded layout. No property has two animation owners. No overshooting decorative bounce, full-dataset stagger, scroll hijack or artificial request delay. Existing per-interaction timing table defines120–240ms app transitions and450–650ms landing moments.

Every control needs default, hover where supported, keyboard focus, pressed, disabled and busy states where relevant. Data components also need initial loading, background refresh, populated, empty, filtered-empty, recoverable error and unavailable/access-revoked states. Mutation components additionally retain entered values, show pending/success/failure, prevent duplicate actions and handle partial success. Inactive menu items cannot remain focusable during exit. Dialog focus/inert management follows actual visible lifecycle, not guessed timeouts.

Toast success4s/info5s, error/action persistent until dismissed/resolved; pause on focus/hover, maximum3visible, queue/dedupe rest. Tooltip350ms delay; no essential information only on hover. Long-press450ms cancelled after8px movement/scroll; visible Select alternative. Search300ms debounce, Enter submits immediately. Respect runtime reduced-motion changes; remove displacement/scale/stagger, retain meaningful data updates. Do not hide content when scripts/animation fail.

### State and code ownership

Reuse React/Tailwind, installed Motion, existing API modules, latest-request hooks, access tickets and upload helpers. No new component kit/state/animation engine by default. Context-scoped CSS supplies fixed light and charcoal regions; there is no theme provider, preference listener or prepaint theme script. AuthContext retains session ownership. A user-bound upload coordinator lives above routes and below authentication ownership so route changes cannot destroy admitted transfers. Explorer owns transient inspection/batch state; query scope/filter/sort/page lives in validated URL state, without private tickets or recipient emails. Do not create one huge context for all UI.

New favourites are server-authoritative owner-only file/folder preferences. Proposed simplest schema is Boolean `isFavourite` on File/Folder with defaultfalse; verify repository naming and actual query requirements before migration. No guessed browser-data backfill. Scoped mutations accept explicit boolean state, not unsafe blind toggle. Favourites list excludes trashed/inaccessible items and never changes permissions. Static routes must precede parameter routes. Validate routes and response shapes before client integration, add only justified indexes and preserve existing rows.

Filters are strict validated server constraints before paging/counts: MIME category/date/size/sharing/favourite. Categories OR within type; different groups AND. Scope always includes owner or explicit current sharing permission. No counts/names leaked from other users. Do not fetch all data to filter locally. Size cutoffs use MiB: `<1048576`, `>=1048576 && <=10485760`, `>10485760`. Date range local midnight start inclusive/end-next-midnight exclusive converted to UTC. Changing filters resets page1; sharing flags independent from `isPublic` only. A matching count/query must use the same filters. Avoid per-row N+1 recipient reads.

Do not expose provider public IDs/raw URLs, session secrets, cleanup records or arbitrary database errors. Render file text as text, never injected HTML; SVG/HTML files do not become trusted inline app markup. Preserve CSP, Origin protections, quotas, locks, reservation cleanup and session-based revocation. Abort is not database rollback. Safe retries distinguish failed transfer from uncertain successful confirmation.

### Preview and resource limits

Browser-supported image/PDF/audio/video/text previews retain existing safe delivery. No office converter or universal-codec promise. Bounded text reading uses current helper. Actual image thumbnails lazy-load with stable slots and fallback; do not fetch whole PDFs/videos per tile or invent private document covers. No new thumbnail-generation service in this scope. Object URLs/controllers/File references released after removal/unmount/sign-out. No public immutable caching for protected bytes. Zero-byte uploads rejected consistently with current positive-size validation.

### Accessibility, copy and testing

Keyboard can perform every task without double-click or long-press. Enter/Open opens, Space toggles selection, meaningful modifiers select visible items, Escape follows overlay priority. Safe focus fallback if an item is removed. Visible hit targets44px where needed; screen-reader labels and meaningful live updates, not every progress percentage. Control selection and statuses use text/icons as well as color. Forced colors,200% zoom and narrow320px equivalent reflow work. No global suppression of text selection/pinch zoom.

Copy uses Upload files/New folder/Share file/Remove access/Move to Trash/Permanently delete. Link copied only after clipboard success, Saved only after confirmation, restore destination actual. Date/size formatting consistent. Demo data labelled. No fabricated customers, security guarantees, unlimited-depth/performance claims or legal review.

Each implementation phase checks meaningful behavior, lint/build and affected rendered surfaces in both light and charcoal surface contexts. Relevant server changes add migration/validator/query/authorization tests with real disposable PostgreSQL. Browser suites use isolated DB/provider substitutes and synthetic long/Unicode names, missing thumbnails, many folders, quota edges, slow/error/revoked requests. Observe actual animation playback including rapid reopen/resize/reduced-motion, not just stills. Confirm actual font loading separately from fallback tests. Record measured resource/performance evidence; do not claim FPS or production metrics from screenshots. Live Google/Cloudinary/hosted CI/deployment checks remain separate from local verification.

### Final review items

Review the proposed Manrope font and stacked-folder mark, complete mixed-surface mobile/secondary-page visuals, and this specification/phase roadmap before starting implementation. Numeric refinements needed for measured contrast/rendered readability are allowed within the approved identity and must be recorded. No app edits, installs, migrations, commits or deployments from plan approval alone; start the requested phase explicitly. Update ordinary README instructions after phases, not audit diaries. Do not rewrite the interview guide without a separate request.


## Persistent uploads — confirmed behavior and detailed proposal

### Ownership and navigation

One session-owned upload coordinator must outlive route/page components. The chooser dialog, whole-page dropzone and persistent upload panel are views of the same queue, not separate upload processors. Bind the queue to the authenticated user ID; do not retain files or upload results for a later account. Existing concurrency is two workers and the per-file limit is 100 MiB, with up to ten files per admitted selection; retain those limits initially. Enforce the two-worker limit globally across all admitted batches, not two workers per simultaneously created batch. Bound queued File references so repeated selections cannot create an unbounded in-memory backlog; use an explicit ten unsettled-item admission limit initially, with a clear explanation when full.

Destination is captured when items are admitted: folder ID plus a display breadcrumb. Navigating to another folder never silently retargets already queued files. Each item shows its destination; a later batch may target a different folder. If that folder disappears, report the existing server rejection and allow an explicit retry into a valid destination; do not silently place files at root.

Navigation to other pages inside the same running app preserves uploads, including the public landing page while still signed in. Signing out/account changes/session expiry stop queued work and abort active provider requests; handle already completed confirmations truthfully. Do not silently rebind pending files to another account after login. Teardown and event listeners must be idempotent under React StrictMode.

### Panel and controls

- Desktop: compact bottom-corner panel with filename/count summary when minimized, progress list when expanded. It must not cover the selected-item batch bar, page controls or dialog actions. A header Uploads control reopens the panel.
- Mobile: compact safe-area-aware upload strip and an expandable sheet. Tapping to expand is explicit; no focus trap while the strip is nonmodal. An expanded modal sheet follows normal focus/close rules.
- Chooser Close after starting means Minimize, not Cancel. Use wording that makes this clear. Escape/backdrop closes/minimizes the chooser without stopping accepted work.
- Explicit controls: Cancel for an individual pending transfer, Cancel remaining, Retry failed, Remove settled item, Clear finished. Completed items are not cancellable uploads; deleting their saved files is a separate action.
- Minimized and expanded views share exact state. Opening a preview or another dialog leaves transfers running and places the upload panel below that modal. Do not steal focus on progress or completion.

### Item state and correctness

Use clear states: queued, signing, uploading, confirming, saved, failed and cancelled. Numeric transfer progress is real transport progress; 100% transferred still shows Confirming until the API acknowledges the saved record. Aggregate progress must account for bytes and unsettled confirmation, not average arbitrary percentages or claim a batch is saved early. Zero-byte files need safe progress handling and honest server validation results.

Cancellation is best effort after signing/provider work. A confirmation already in flight can succeed after Cancel; show Saved if the server has acknowledged it, never claim the bytes were removed. Preserve the existing reconciliation/retained-space rules. A missing confirmation response is an uncertain save, not proof that the upload failed: retry the same retry-safe confirmation or re-check its result before initiating a fresh provider upload. A failed confirmation retry must not blindly delete or duplicate an asset.

Do not queue unlimited retries. Offline/network failures show a recoverable failure without busy-looping. Keep failed File objects in memory only for the session while they are retryable; release references/object URLs/controllers after removal/sign-out and stop stale callbacks. Successful file confirmations invalidate the affected folder/list/storage without navigating away from the current page. Group completion messages to avoid a toast per file.

### Refresh, tab closure and sign-out

When work is unsettled, register an unload warning where the browser supports it. It cannot guarantee protection on mobile or prevent process termination. No promise of background execution while the browser suspends the page. Refresh/closing the tab loses this in-memory queue; no service worker, chunk-resume or durable upload recovery is included in the accepted feature.

If the user chooses Sign out while uploads are unsettled, present a concrete choice: Stay, or Stop uploads and sign out. Do not block session-expiry/security cleanup waiting for that dialog. Resolve completed/uncertain confirmations using existing backend semantics; a cancelled client request cannot roll back a completed database commit.

### Added verification for the working-flow phase

Start uploads, navigate through folders/Trash/settings/landing, minimize/reopen, and verify destination and progress stay correct. Admit another batch and verify global concurrency never exceeds two. Exercise per-item/all cancellation, saved-after-cancel response, confirmation retry after a lost response, network failure, missing destination, full quota, session expiry, sign-out/account switch, double-click admission protection, route unmount and StrictMode setup/cleanup. Verify refresh warning presence where supported without claiming browser-resume support. Check desktop/mobile overlay stacking, keyboard focus, reduced motion, and accessible progress announcements in both light and charcoal surface contexts.


## Selected picture gallery

The mixed dashboard below is current. Earlier light-workspace boards are historical references for page structure, typography, background and pill curves, not the current dashboard surface assignment. None are screenshots of an implemented redesign. Exact data, labels, permissions and working controls follow this specification; generated diagrams are not technical architecture evidence.

### Current selected mixed dashboard

![Selected mixed dashboard: light shell and charcoal file-and-preview workbench](docs/design/references/selected-mixed-dashboard.png)

### Earlier combined B — historical

![Earlier combined B dashboard and screen family](docs/design/references/approved-combined-b.png)

### Complete landing page

![Selected full landing page from header through footer](docs/design/references/full-landing-light.png)

### Matching app screens

![Selected dashboard, sign-in, upload, sharing, Trash, storage and mobile designs](docs/design/references/matching-app-screens.png)

### Background and button curves

![Selected pearl background and charcoal pill button reference](docs/design/references/pearl-background-and-buttons.png)


### Sidebar references — structure and silhouette only

Image 1 guides expanded labels and the connected active-row treatment. Image 2 guides the slim collapsed rail and subtle curved silhouette. Recolor both to the approved pearl/light navigation; do not copy their brand, charts or destinations.

![Expanded navigation reference with visible labels and connected active row](docs/design/references/sidebar-expanded-structure.jpg)

![Collapsed navigation reference with slim rail and curved silhouette](docs/design/references/sidebar-collapsed-curve.jpg)


## Phase 1 implementation record

Shared foundations now live in `client/src/styles/foundations.css` and the UI primitives, overlay and feedback modules. Manrope Latin/Latin Extended variable WOFF2 files are local with the SIL OFL notice and source hashes. The development-only `/__design` specimen demonstrates both surface contexts simultaneously, forms, states and keyboard/motion behavior; its code and gallery-only styles are excluded from production builds.

Legacy routes and body-portalled legacy dialogs retain their original variable defaults while later phases migrate them. New components use the separate `--vd-*` contextual tokens. No dashboard/sidebar layout, favourites API, filters API, upload coordinator or database changes were implemented in Phase 1. Existing helper styles will be removed as their consumers migrate, rather than breaking intermediate pages.

Actual shipped Latin WOFF2 GSUB features inspected with Node's built-in Brotli decoder: calt, dnom, frac, liga, locl, numr, pnum, tnum. Browser checks confirmed equal tabular digit advances at weights 400, 500 and 600; mixed strings have natural unequal widths. Existing Google sign-in CSP allowances remain; unused Google Fonts stylesheet/font origins were removed and tested. No new dependency was installed.

See [Phase 1 verification](docs/design/PHASE_1_VERIFICATION.md) and [desktop specimen](docs/design/phase-1/foundations-desktop.png), [tablet specimen](docs/design/phase-1/foundations-tablet.png), [mobile specimen](docs/design/phase-1/foundations-mobile.png).

### Approved sidebar preview for Phase 2

The user accepted this visual before starting Phase 1. It is a design reference; its actual sidebar implementation belongs to Phase 2.

![Approved expanded and collapsed curved sidebar preview](docs/design/references/sidebar-approved-expanded-collapsed.png)

## Phase 2 implementation record — December 4, 2026

Implemented the fixed pearl/light shell, 232px labelled sidebar /72px rail and mobile drawer, search/profile/notification entry points, pastel folder strip, charcoal file list/grid with details, persisted view preference, separate inspection/batch selection, desktop/touch opening behavior, deep breadcrumb overflow, full preview and create/rename/Trash confirmation visuals. Actual server data and existing endpoints remain authoritative; no new API/schema or dependencies were introduced.

Local route loading preserves the shell. File and preview skeletons use surface tokens and reduced-motion/forced-color fallbacks; document-hidden shimmer pauses. Preview text remains bounded, reads cancel on close, media errors offer retry/download, and PDFs validate the content ticket before embedding. Existing upload/share dialogs and management/public pages keep their working flows for redesign in their owning later phases.

The user requested brief verification for intermediate phases. Build, focused lint/diff review and small interaction/format-routing checks are recorded in [the Phase2 handoff](docs/design/PHASE_2_IMPLEMENTATION.md). No browser, full regression, live-provider or database verification is claimed. Phase6 owns the deferred integration review; At the Phase2 handoff Phase3 had not started; current delivery is recorded below.

## Phase 3 implementation record — December 4, 2026

Implemented owner-only persistent favourites for files/folders, a Favourites route with independent folder/file pagination, pending stars and rollback, and validated server-side type/date/size/sharing filters before count/page queries. File list metadata distinguishes account sharing from public links without per-row recipient queries. Defaultfalse migration and indexes preserve existing rows; public/borrowed metadata omits the owner's preference. Type API supports category unions; the current UI chooses one category at a time. Date presets include today, use local calendar midnights converted to UTC, and have an exclusive next-day boundary; size bands use the specified byte cutoffs.

One user-bound coordinator above routes owns all file-upload UI. Chooser/dropzone capture destinations, share two workers and ten unfinished slots, and expose a persistent panel across internal navigation. Minimize is not cancel; confirmation remains separate from transport progress. Lost save responses retain the same asset payload for idempotent retry, including cancellation while a confirmation retry is queued. Expiry/account changes dispose old work. Both header and account-settings sign-out entry points offer Stay or Stop uploads and sign out. No refresh/close resume promise is added.

See [the Phase3 implementation record](docs/design/PHASE_3_IMPLEMENTATION.md) for actual checks and rollout. No favourites schema migration was applied to the configured database by the agent; a later read-only check confirmed both columns and its completed migration record already exist. A focused mocked-browser module check confirmed dashboard/Favourites render and Manrope loads after fixing the Windows filter import collision; this is not a full browser/regression review. At the Phase3 handoff Phase4 had not started. Phase4 is now implemented; see its record below. No commits, pushes or deployments were performed by the agent.

### Legacy preview repair and approved provider rollout

The reported PDF was a legacy upload-delivery asset; protected content delivery correctly refused it until storage protection was applied. The user explicitly approved all60 legacy asset conversions (59active,1trashed). The existing migration helper needed a fix to recognize Cloudinary Admin SDK errors nested under error; authenticated-only metadata fallback now handles the same shape. All60 records/provider identities were converted without changing file ownership, folders or share records; counts remained59active/1trashed. The reported PDF returned206 application/pdf with a valid PDF signature through signed protected delivery. Error parsing now preserves bounded server reasons instead of labelling every failure as expired access. No app deployment, commit or push was performed.

## Phase 4 completion — December 6, 2026

Management screens, sharing, Recent uploads, Trash, Storage, Account settings and Notifications are implemented with the approved fixed mixed surfaces. The user requested full integration testing now; see [Phase 4 verification](docs/design/PHASE_4_VERIFICATION.md) for results, screenshots and limitations. Phase 5 public redesign and Phase 6 final cross-site handoff remain pending. No additional theme mode or Move workflow was introduced.

## Approved Phase 5 public-page plan — December 6, 2026

The user approved the generated full landing and sign-in/registration previews, requested planning every public page now and implementing only the landing first. [The detailed public-page plan](docs/design/PHASE_5_PUBLIC_PLAN.md) records page structures, tokens, copy, assets, responsive layouts, motion, loading/error states and implementation order. It expands this master brief. New approved auth titles are “Welcome back.” and “Your vault starts here.”; backend validation remains authoritative over picture text. Approved references are saved alongside the plan. Existing private UI is locked. Use the existing Motion library and native scroll; no dependency installation or generic photography floor supersedes the approved product design.

The landing is now implemented. [The landing handoff](docs/design/PHASE_5_LANDING_HANDOFF.md) records 12 passing focused browser checks, lint/build, rendered references and review corrections. User feedback refined the hero to a once-per-document 520ms entrance and the workspace tab to a continuous curve. Tablet text/art overlap and mobile selected metadata contrast were also corrected. Auth and other public pages remain pending.

## Phase 5B/C — both auth pages implemented

The user subsequently authorized both sign-in and registration. They now share the approved charcoal artwork/pearl form layout and existing foundation controls, with useful placeholders, truthful password requirements, Google sizing, field validation and request/error handling. [The auth handoff](docs/design/PHASE_5_AUTH_HANDOFF.md) records scope, screenshots and actual checks. Public sharing, legal/404 redesign and Phase 6 remain pending. Private pages and the interview guide remain unchanged.

## Phase 5 complete — December 6, 2026

Following authorization to finish Phase 5, public file sharing, Terms, Privacy and 404 are implemented with the approved fixed mixed surfaces. Sharing has safe inline previews, full view, anonymous downloads, local skeletons/retry, and accurate unavailable states. Legal pages preserve existing wording/dates and provide native section links with current-section tracking. [The completion record](docs/design/PHASE_5_COMPLETION.md) records actual checks, independent rendered review and limitations. All Phase 5 pages are now complete; Phase 6 is next and is not started. No commit, push or deployment was performed by the agent.

## Phase 6 complete — December 6, 2026

The final implementation adds staged public-page entrances, moving desktop navigation indicators, brief pointer route transitions, immediate keyboard navigation, interruptible mobile drawers and custom viewport-aware filter/sort/page-size dropdowns. Existing Motion and native scrolling are retained, with reduced-motion alternatives. [The final verification record](docs/design/PHASE_6_VERIFICATION.md) records actual tests, rendered evidence and release limits. All six redesign phases are implemented and locally verified; earlier completion entries describe historical handoffs.
