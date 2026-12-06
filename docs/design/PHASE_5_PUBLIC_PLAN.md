# Phase 5 — approved public experience

Approved direction: December 6, 2026. The user first authorized the landing, then both auth pages, then all remaining Phase 5 work. Landing, sign-in, registration, public sharing, Terms, Privacy and 404 are implemented. See [the completion record](PHASE_5_COMPLETION.md). This document expands the governing `design-brief.md`; it does not introduce a seventh project phase.

## Visual references and shared rules

- [Approved complete landing picture](references/landing-approved.png)
- [Approved sign-in and registration picture](references/auth-approved.png)

Preserve the mixed composition: warm pearl canvas, white forms, charcoal product scenes, restrained purple actions and pastel folders. No independent dark/light mode. Manrope is self-hosted with system fallback. Keep real headings and controls in HTML; reference-picture lettering is never substituted for accessible text. Private pages remain unchanged.

Desktop uses a generous 12-column rhythm, approximately 52/48 hero and authentication split, 24–48px outer gutters, capped at 1600px. Section spacing 80–120px, falling to 48–64px on phones. Type: hero 44–76px, section headings 32–52px, body 16–18px, metadata 12–14px. Headline weight 750/800 with tight tracking; body 400/500. Line lengths stay readable. Controls are at least 44px tall, actions pill-shaped, form fields 12px radius, section panels 24–32px. Purple is reserved for actions/selection; contrast, visible focus and disabled/busy states are required.

Use the existing React Router, AuthContext, API helpers, Icon, UI primitives and Motion package. No additional runtime dependency, smooth-scroll hijack, shader or backend feature is needed. Native scroll and normal links remain authoritative. Software/product evidence takes precedence over generic picture-count rules: the approved still life and meaningful interface scenes are sufficient; do not add filler photography.

## Step A — landing `/` (implement now)

Visitor: an individual, student or small team deciding whether this is a clear place to keep and share files. First-screen obligation: explain the product, show its actual visual identity and expose Create your vault. Idea: the folder moves from a physical desk object into an inspectable digital workspace. Proof comes from an interactive sample, not invented customers or security badges.

| Region | Structure and content | Interaction / motion | Phone composition |
| --- | --- | --- | --- |
| Header | Folder brand; Your workspace, Sharing, FAQ anchors; Sign in / Create account | Quiet sticky surface, visible focus. Native anchors with scroll margin. Compact disclosure closes on selection/Escape; no modal trap for a nonmodal menu | Brand + account action + labelled menu; middle links inside disclosure |
| Hero | Live headline “Your files, thoughtfully organized.”; “A clear home for your documents, ideas, and everyday files.”; Create your vault / Explore the workspace; 1 GB note; generated pastel folders/document/coast still life | One bounded art entrance per document, 520ms ease-out; text and actions immediately visible. No perpetual bobbing, timed splash or moving reading text | Text first, artwork underneath; use small image source, intrinsic aspect ratio |
| Sample workspace | Clearly labelled fictional files, pastel folder filters, curved charcoal workbench, file rows and selected-file details | Local folder filtering/row selection. Demo Upload/Share/Restore explains the real flow without API requests or false success. Changed details announce succinctly. 160–220ms selection feedback | Compact rows with type/size; selected details below rather than scaled desktop table |
| Organization | “Everything has its place.”; nested folders and document/favourite fragment | Branches enter in order once, 60ms stagger, maximum 500ms. Still readable when motion is reduced; no dragging required | Copy above compact hierarchy; names wrap safely |
| Sharing | Charcoal band; “Share a file. Stay in control.”; white example share panel | Local Public link / Share with account choice updates explanation. No recipient input sent to API. Explain revocation stops future access; downloaded copies remain | Copy then full-width panel; tabs wrap without clipping |
| Recovery | Light strip; “A second chance for deleted files.”; sample deleted document and Restore | Local Restore changes sample state and offers Reset. Always labelled example; no claim a real file changed | Stacked card with reachable action and polite status |
| FAQ | Four native disclosure rows about quota, accounts, restoration and revocation | Keyboard-native details/summary. Exclusive group where supported; readable still answers. Chevron 160ms; no forced height animation | Single column, large summary targets |
| Final CTA | Charcoal ending; “Make room for what matters.”; Create account | Still composition so the decision remains clear; tactile hover/focus only | Natural headline wrapping and full reachable action |
| Footer | Brand, Terms, Privacy, Sign in, actual year | Normal route links | Wrap into two rows without tiny targets |

Signed-in visitors remain free to view the landing and get Open my files instead of registration actions. While session status is unknown, public links remain usable; no full-page auth loader. The sample does not depend on private API success.

Hero artwork: generated via the built-in image tool, converted locally to JPEG at 1536×1024 and 768×512. File `client/public/images/landing/folders-still-life.jpg`; source prompt: tactile pastel folders, proposal paper, coastal print and plant on pearl studio ground. Decorative artwork uses empty alt; live copy conveys meaning. Explicit dimensions, responsive sources, high-priority hero only, no full-page raster background. Asset error retains background and text; no broken-image-driven layout shift.

## Step B — sign-in `/login` (implemented)

Shared AuthLayout: charcoal artwork/brand panel left, light form right; the approved heading is now “Welcome back.” with “Sign in to your VaultDrive.” Below: Email or username, Password with accessible show/hide, Sign in, separator, actual Google SDK button, Create account link, Terms/Privacy. Back to home is always visible.

Preserve existing field IDs, payloads, autocomplete and validated same-app return behavior. Retain identifier on failure. Keep password out of logs/storage. Disable conflicting submit while pending; use a spinner and meaningful busy label. Invalid credentials, network failure and OAuth cancellation are distinct. The Google SDK renders only with configured public client ID; its official appearance may differ from the picture. Do not invent Forgot password or email delivery.

At 768px and narrower, prioritize the form; reduce artwork to a compact brand introduction or omit it. Avoid fixed-height containers that hide submit behind keyboards. Error summary precedes submit and field errors use aria-describedby/aria-invalid. Password paste and managers work. Focus first invalid field after local validation.

## Step C — registration `/register` (implemented)

Reuse AuthLayout with left heading “Make room for what matters.” Right heading “Your vault starts here.” and “Create your free account. 1 GB to get started.” Username, Email address and Password only, visibility toggle, Create account, legal acknowledgement, Google, Sign in. Use exact server validation and byte limits; the image's password hint is illustrative and must not define a new policy.

Pending/error/success handling matches login. Preserve safe entered fields on validation/network errors. No invented verification email or success page: successful registration enters the actual workspace. Existing username/email conflicts stay readable next to the form. Legal links open the existing real pages.

## Step D — public file sharing `/share/:shareToken` (implemented)

PublicHeader → Shared file card → real file name/type/size and owner only where API returns it → preview region → Download → secondary Create account/Sign in → legal footer. Use a light shell and charcoal preview frame. No forced login for public downloads, fake encryption badges or implied control over already downloaded copies.

States: metadata skeleton; bounded preview loading; supported image/PDF/text/media; unsupported type with Download fallback; request failure with retry; missing/revoked/expired access with neutral unavailable message; download pending/failure. Content-ticket refresh is separate from share-token lifetime. Use existing safe delivery helpers, cancellation, permission checks and max text limits. Mobile preview uses available viewport without trapping native scroll; large documents never render as full-page thumbnails.

## Step E — Terms, Privacy, 404 (implemented)

Terms/Privacy: PublicHeader → document title/date → desktop contents navigation and readable article → footer. Preserve substantive legal wording and dates unless separately authorized. Sticky anchor offsets, semantic headings, 65–75ch prose, normal text selection; contents becomes a disclosure on phones. No decorative entrance on article paragraphs.

404: pearl composition, folder motif, clear “Page not found”, explanation, Back to home and Open my files where applicable. Preserve existing legacy redirects and real routes. Avoid a Go back control as the sole exit.

## Motion and state contract

Use Motion and CSS already installed. CSS owns the once-per-document decorative hero entrance, control feedback, menus and selected states; Motion owns intentional branch entrances. No competing animation owners. Enter once, interrupt naturally on navigation, clean up observers/listeners, and make current reduced-motion preferences effective. Main text and controls are never hidden pending an intersection event. Hover transforms maximum 2px and have a focus equivalent. Reduced motion removes displacement, stagger and smooth scrolling; all information and actions remain. Forced colors retains borders and focus.

Loading is local: image reserves its dimensions; auth buttons show pending state; public metadata uses correctly proportioned skeletons; existing private/upload loading remains intact. Shimmer pauses offscreen/hidden and becomes static for reduced motion. Never show fabricated completion percentages.

## Implementation order and acceptance

1. Save approved references and this plan. Reconcile newer approved auth titles with the master brief.
2. Implement landing art, header, hero and sample workspace; review representative desktop/phone renders against the accepted picture.
3. Complete organization, sharing, recovery, FAQ, final CTA and footer; review every section, actual controls, keyboard, menu, direct anchors and fast/reverse scroll.
4. Run landing-focused checks at 1440/768/390 plus narrow 320, reduced motion, image failure, signed-out and signed-in CTA states, no horizontal overflow, scoped accessibility, lint/build. Add meaningful behavior tests; do not rerun unrelated database/provider suites for this presentation change.
5. Update README and record actual checks/screenshots. Stop after landing. Next requested step is shared auth layout and login, then registration, then public share, then legal/404. No commit/push/deployment without instruction.

Phase 6 remains the final integrated check after all Step B–E implementations. A landing delivery does not mean all Phase 5 pages are done.

## Design review decisions

Taste read: tells, type, colour and layout references reviewed. Preserve user-approved purple and split hero despite generic style heuristics; the accepted reference outranks default alternatives. Design-system reference: existing VaultDrive foundation supplies typography, radius, focus and surfaces. Productivity references inform clear interface proof; editorial references inform varying scene layouts, without copying another brand's identity. No external design-system fetch or dependency is needed for an already approved system.

Humanizer pass: plain file/folder language; no fake testimonials, “unlimited” folder claims, instant performance claims, pricing, invented security promises or unsupported recovery guarantees. Recovery can fall back to root when an original folder is gone. Public links require no account; account shares require the intended signed-in account.

Independent pre-build review raised phone table legibility, anchor offsets/menu keyboard behavior, sample disclosure, truthful revocation copy, native FAQ semantics and immediately usable hero text. All accepted in the implementation contract above. Reviewer rechecks actual renders before handoff.
