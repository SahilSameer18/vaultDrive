# VaultDrive Packs — complete eight-phase implementation plan

Prepared December 8, 2026. **Status: proposed plan; no Packs code, migrations or product screens have been implemented.**

This document specifies a new product workflow. It is separate from the completed six-phase UI redesign and the proposed A–F [product quality improvement plan](PRODUCT_QUALITY_PLAN.md). Existing cloud-storage functionality remains the foundation. These eight phases are numbered P1–P8 to avoid confusing them with earlier work.

## 1. Product purpose

**Working proposition:** VaultDrive helps people prepare complete file packages, deliver a clearly identified version and resolve missing items or requested changes.

Nontechnical explanation:

> Create a pack for an application, submission or client delivery. Add the documents it needs, see what is missing, and share a finished delivery. Recipients can acknowledge it or ask for changes.

The first demonstration workflow is a **project submission**: report, presentation, source archive and demo video. A client handoff and job application are alternative templates using the same model, not separate products or sets of infrastructure. Templates provide examples, not authoritative legal, employer or institution requirements.

### What makes this a distinct direction

The product moves from file organisation to completing a purpose-driven task. Its differentiator is the connected preparation/completeness/delivery workflow, not a claim that checklists, approvals or file requests have never existed elsewhere. Dropbox already supports file requests; Google Drive supports approval workflows. Treat that as evidence that isolated additions alone will not establish uniqueness. [Dropbox](https://help.dropbox.com/share/create-file-request), [Google](https://support.google.com/drive/answer/9387535?co=GENIE.Platform%3DDesktop&hl=en).

### Product outcomes

- An owner can answer “What is missing?” without inspecting every folder.
- A recipient knows which delivery version they are viewing and what it contains.
- Changing the working pack never silently changes an already published manifest.
- Feedback belongs to the delivery it concerns.
- Someone can supply a missing document without receiving access to unrelated files.
- The existing vault remains useful independently of Packs.

## 2. Scope and explicit product decisions

### Included across P1–P8

Private packs, checklist requirements, attachments referencing owned files, server-derived readiness, built-in/custom reusable templates, published delivery manifests, authenticated recipients, optional public read-only delivery links, version-specific acknowledgements/change requests, in-app notifications, and controlled requests for files from named registered contributors.

### Deferred beyond these eight phases

Anonymous guest uploads, email/OTP identity verification, outbound email/SMS automation, paid integrations, signatures/legal proof of acceptance, co-editing/team roles, arbitrary comment threads/annotations, AI document analysis, content correctness checks, malware-free guarantees, end-to-end encryption, folder-wide sharing, real-time collaboration, ZIP generation, external storage imports, global file-content versioning and archival retention independent of source files.

Anonymous public **viewing** is included in P5. Anonymous public **uploading** is deferred: it needs its own abuse, identity, quarantine/scanning and operating-cost decision. Public viewers cannot submit an authenticated acknowledgement. Nobody should mistake a display name entered by a guest for a verified identity.

### Preserve current behavior

- Keep pearl/white/charcoal surfaces, Manrope, violet accents, curved panels, established controls and reduced-motion behavior.
- Desktop folders open on one click. Files retain one-click inspection and double-click/Open preview. Mobile behavior stays intact.
- Existing uploads, quota reservations, favourites, search, Trash, account sharing and public file links remain functional.
- Packs attach **individual files owned by the pack owner**. No dynamic “everything in this folder” attachment and no re-sharing files merely shared with the owner.
- Packs do not change source filenames, folders, ownership, public flags or existing `SharedFile` grants.
- Files added to multiple packs consume storage once. Pack metadata does not duplicate file bytes. Existing file-size/account-quota configuration stays authoritative.

This is documentation authorization only. Do not begin implementation, migrate production, publish, buy services, send invitations/messages or modify users' existing assets as a side effect of saving the plan. Later implementation authorization covers its stated phase. Destructive and external operations retain their own scope checks. Never commit or push without request.

## 3. Core concepts and lifecycle

| Concept | Meaning |
| --- | --- |
| Pack | Owner's editable working collection for a purpose, separate from a physical folder |
| Requirement | Named checklist item: e.g. “Project report”; required/optional, attachment count and optional file constraints |
| Attachment | Reference connecting an owned file to a requirement |
| Readiness | Current, server-derived attachment completeness; not proof of document correctness |
| Template | Reusable checklist configuration, with no file bytes, recipients or access tokens |
| Delivery | Published, immutable manifest of one pack revision; numbered per pack |
| Recipient grant | A named account's access to one delivery, independent of the source file's sharing grants |
| Public delivery link | Revocable, high-entropy bearer access to one delivery only |
| Review response | Named recipient's acknowledgement or request for changes against one delivery |
| File request | Invitation for a named registered contributor to submit a candidate file for a requirement |
| Submission | Owner-controlled, quota-accounted candidate file awaiting acceptance into the working pack |

### Pack lifecycle

`ACTIVE → ARCHIVED → ACTIVE` where archive is reversible. Archive prevents draft edits, publication and new file-request confirmations. It does not silently revoke existing deliveries; archiving UI explicitly says published access remains until revoked. Outstanding upload reservations are settled/reconciled under the existing bounded cleanup rules.

Deleting a pack requires it to be archived, all delivery access withdrawn and all file requests closed. It deletes the pack workflow history after explicit confirmation, not underlying vault files. Referenced candidates/accepted uploads remain ordinary owner files until separately moved to Trash. Delete UI explains history loss. No new Pack Trash hierarchy is needed in v1.

### Readiness, separate from lifecycle

Required items use a minimum attachment count of one by default. An item is satisfied only when enough attached files are owned, active, available and meet configured metadata constraints. Optional items never lower the required-item completion ratio.

Report counts such as “3 of 4 required items complete,” per-item missing/invalid reasons and optional-file counts. If there are no required items, show “No required items configured,” not a misleading 100% indicator. Publication still needs at least one available attached file. Empty requirements do not imply readiness.

Readiness never claims that a résumé is current, a document is authentic, an archive is safe, or source code is correct. File-type labels are metadata classifications, not malware or content-verification results. An optional owner-entered due date is a scheduling hint, not a sharing expiry or automatic deletion rule.

### Delivery lifecycle and immutability

`PUBLISHED → WITHDRAWN`. Withdrawal is terminal; publish a new delivery to share again. Published delivery number, requirement text, item membership and file name/size/type snapshots never change. Access grants/links and current availability can change. Feedback is appended/version-scoped.

The pack remains editable after publication. Its overview shows the latest delivery and whether the draft has newer edits. Publishing a new delivery does not automatically withdraw older deliveries or grant them to earlier recipients. “Delivery 2” is not interchangeable with “Delivery 1.” Each recipient URL selects an explicit delivery; do not silently resolve historical links to the newest draft.

## 4. Storage, deletion and concurrency contracts

### Fixed manifest is not a backup

Use references to existing immutable upload assets, not binary copies. Current direct uploads use unique asset identities and disallow overwrite; publication must preserve that invariant. Any future binary-replacement feature must allocate a new `File`/asset identity rather than changing bytes behind published items.

| Source change | Working pack | Published delivery |
| --- | --- | --- |
| Rename file | Reflect current source name | Keep snapshotted published name |
| Move file between owned folders | Reference remains valid | Membership unchanged |
| Detach/replace requirement attachment | Update readiness and revision | Existing manifest unchanged; new publication needed |
| Move source file/folder to Trash | Item becomes unavailable; readiness recalculated | Manifest retained; recipient streaming denied while source is trashed |
| Restore source | Current working reference can become valid again | Same published asset can become available again while delivery access remains active; never reactivate withdrawn access |
| Permanent purge | Preserve readable missing-reference state | Retain manifest metadata with an unavailable item; never silently substitute another file |
| Delete account | Revoke all pack access and apply the existing account/data policy | Do not promise permanent delivery retention after account deletion |

Use nullable source references (`onDelete: SetNull`) plus immutable manifest metadata where history must survive file purge. Never cascade a file purge into deleting a published manifest. Working attachment records can retain a missing-file label so the owner knows what to repair.

Warn before Trash/permanent deletion when referenced by published deliveries; enforce the actual access denial server-side. Detection must include folder-descendant batch operations and maintenance purge paths. Do not block user deletion indefinitely. Explain that recipients may already retain downloaded copies and that restore can make an otherwise active delivery item accessible again. Owners can withdraw the delivery first if that is unwanted.

### Transaction boundaries

- Every draft edit includes `expectedRevision`; atomic update increments `Pack.revision`. A stale revision returns `409` with a refresh/review action, preserving unsaved input where possible.
- Attachment writes validate pack ownership, source ownership and availability in the same transaction. Lock ordering follows existing account-mutation conventions.
- Publish uses the existing owner-row transaction/lock pattern plus revision validation, so source deletion/pack edits cannot produce a mixed manifest. Do not call Cloudinary, email or other external services inside database transactions.
- Publish includes a client-generated idempotency key, unique per pack and bound to a normalized payload fingerprint. Retrying an identical operation returns the same delivery; reusing the key for different content returns `409`. Delivery numbers have a database uniqueness constraint.
- Readiness is re-evaluated at publish, not trusted from the last browser render. Missing required items block publication; no “publish incomplete anyway” override in v1.
- Existing purge, confirmation and quota mutations must keep their account lock conventions; new paths cannot bypass them.
- Avoid adding a generic event bus, background-job framework or distributed cache unless a demonstrated requirement exceeds existing tools. See [Prisma transaction/OCC guidance](https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions).

## 5. Permissions and access boundaries

| Capability | Owner | Named delivery recipient | Public delivery viewer | Named file-request contributor |
| --- | --- | --- | --- | --- |
| Edit pack/requirements/templates | Yes | No | No | No |
| Read draft and owner notes | Yes | No | No | Only the specific request instructions, never the draft |
| Attach existing owner files | Yes | No | No | No arbitrary attachment into owner's vault |
| Publish/withdraw/manage access | Yes | No | No | No |
| Read published manifest/files | Yes | Granted delivery only | Active linked delivery only | Only if separately granted recipient access |
| Acknowledge/request changes | Owner sees responses, cannot impersonate recipient | Yes, while grant/delivery active | No | Only if also a named recipient |
| Upload requested candidates | Normal upload | Only with a separate request | No | Authenticated account, open request and remaining limits |
| Browse other submissions/files | Yes | No | No | No |
| Accept/reject a submission | Yes | No | No | No |

Account grants are per delivery; knowing a pack ID, file ID or another user's email never grants access. Request contributors and delivery recipients are distinct roles. Use consistent not-found/unavailable responses to limit information disclosure.

### Delivery content handling

Do not add recipients to `SharedFile` or mark files public just to implement Packs. That would leak access outside delivery scope and complicate revocation. New content routes require an exact delivery-item membership check and live checks for delivery state, grant/link validity, source ownership and source availability on every GET/HEAD/range request.

Reuse the streaming implementation and browser preview format support. Add a separate ticket type for delivery access if tickets are needed; include delivery/item/viewer/session or link identity and a short lifetime. Never accept existing `file_access` tickets as delivery grants or vice versa. Tickets are not the sole revocation check. Revocation stops new authorised reads; it cannot retract bytes already downloaded or necessarily interrupt a response already streaming.

Return explicit pack/delivery DTOs with selected metadata. The current global `protectFileResponses` serializer automatically creates ordinary file tickets for full `File`-shaped objects. Do not return raw Prisma `File` objects in new responses and accidentally invoke the wrong access policy. Never expose Cloudinary URLs/public IDs or persist short-lived content URLs in manifests.

Public links use at least 32 random bytes, stored as a digest rather than a reusable raw token. Return the raw link at creation/rotation only; if lost, rotate it rather than retaining plaintext for redisplay. Support explicit expiry and revocation checks, no indexing, no token-bearing analytics/referrers/logs. Public links are optional and off by default. No password-protection or download-prevention promise in this scope.

Revoking pack/delivery access does not revoke an independent existing file share or link. Explain this in the UI instead of suggesting global access removal. Changing a file's ordinary sharing settings likewise does not secretly rewrite delivery grants.

## 6. Proposed data model

These are additive model contracts, not a final executable Prisma migration. Resolve naming with existing conventions in P1. Use foreign keys, explicit deletion semantics, timestamps and owner-bound indexes; keep arbitrary JSON out of security-critical relationships.

| Model | Main fields / relationships | Constraints and purpose |
| --- | --- | --- |
| `Pack` | id, ownerId, title, description, optional dueAt, archivedAt, revision, createdAt, updatedAt | Index owner/status/update time; positive bounded revision |
| `PackRequirement` | id, packId, title, instructions, required, minimumFiles, maximumFiles, optional maxBytes/allowedExtensions, position | Bounded counts; stable id; ordered within pack; no MIME-based safety claim |
| `PackAttachment` | id, requirementId, fileId nullable, sourceNameAtAttach, createdAt | Unique requirement/file where present; missing-reference state retained; active ownership checked on write/read |
| `PackTemplate` | id, ownerId nullable for built-ins, key/version, title, description, createdAt | Built-in templates immutable per version; user templates owner-private |
| `PackTemplateRequirement` | templateId, text/constraints/order fields | Copies configuration on instantiate; never live-links future template edits |
| `PackDelivery` | id, packId, number, sourceRevision, title/description snapshots, publishedAt, withdrawnAt, idempotencyKey, payloadFingerprint | Unique pack/number and pack/idempotencyKey; no manifest PATCH |
| `DeliveryRequirement` | deliveryId, snapshotted text/constraints/order | Explicit immutable requirement snapshot |
| `DeliveryItem` | deliveryRequirementId, sourceFileId nullable, publishedName, sizeBytes, mimeType, order | Snapshot metadata and stable source identity; file purge sets reference null |
| `DeliveryRecipient` | deliveryId, userId, grantedBy, createdAt, revokedAt | Unique delivery/user; account foreign keys; no implicit access to later deliveries |
| `DeliveryLink` | deliveryId, tokenDigest, expiresAt, revokedAt, createdAt | Unique digest; bounded links, initially one active public link per delivery |
| `DeliveryReview` | deliveryId, recipientId, response sequence, kind, plain-text message, createdAt, idempotencyKey | Append-only authenticated responses; unique replay key; latest response per recipient derived |
| `PackFileRequest` | packId, requirementId, contributorId, instructions, expiresAt, closedAt, maximumFiles/totalBytes, targetFolderId nullable, createdAt | Owner/invitee scope; target belongs to owner; parent changes/revocation checked at confirm |
| `PackSubmission` | requestId, fileId nullable, contributorId, state, createdAt, decidedAt, note | Pending/accepted/rejected; unique request/file and confirmation identity |
| `PackEvent` | packId, optional deliveryId/requestId, actorId nullable, type, bounded safe details, createdAt | Minimal owner-visible workflow timeline, not comprehensive forensic logging |

Extend `PendingUpload` with a validated purpose/request/submission context and trusted contributor identity only when P7 is implemented. Its quota owner remains the pack owner. Extend notifications with explicit nullable pack/delivery/request references; existing file notifications continue to work and must not be misinterpreted by new UI routing.

### Proposed v1 product bounds

Centralise and document these defaults in implementation; tune with realistic fixtures rather than scattering magic numbers: 100 active packs per owner, 50 requirements per pack, 10 attachments per requirement and 100 delivery items total, 20 named recipients per delivery, 10 open file requests per pack, 5 candidate files per request, 140-character titles, 2,000-character instructions/descriptions and 2,000-character review messages. Request byte budgets may never exceed existing owner quota and configured upload limits. List endpoints default to 20/max 100 rows. Server validators enforce all limits.

Publication must not silently omit attachments over a bound. Return an actionable validation error. Due dates and request/link expiry are stored as UTC instants and displayed with an explicit timezone; owner due date and access expiry remain separate concepts.

## 7. UX structure and page inventory

Add **Packs** to the sidebar without renaming My files. Existing default login destination stays `/dashboard`; a verified internal return path can preserve an incoming delivery/request link through login. No open redirects. On desktop, pack cards open on one click; file thumbnails within packs preserve existing file behavior and provide explicit Open/Details controls.

| Route / surface | Proposed structure |
| --- | --- |
| `/packs` | Heading/context → Create pack → status/search/sort → pack cards/list → pagination; each card shows title, required-item count, due date if set, latest delivery and draft-changes indicator |
| `/packs/new` | Choose blank/built-in/user template → name/purpose → preview requirements → Create; avoid a long onboarding wizard |
| `/packs/:packId` | Breadcrumb/title/actions → readiness summary → Overview / Checklist / Deliveries / Requests / Activity tabs as phases ship; Overview contains missing-item actions and latest delivery context |
| Checklist tab | Required/optional groups → requirement title/instructions/count/constraints → attached file rows → Choose existing / Upload; explicit edit/reorder controls |
| Owner file picker | Owner-scoped server search/filter/pagination, active eligible files only, selection count and constraints, confirm/cancel; keyboard accessible and no full-vault fetch |
| `/packs/templates` | Built-ins and own saved templates → preview/create/edit/delete private templates; no public template marketplace |
| Publication dialog | Draft revision/readiness recheck → exact item list/count → unavailable/conflict explanation → Publish delivery; owner explicitly grants access afterward |
| `/packs/:packId/deliveries/:deliveryId` | Version label/date → fixed manifest and availability → access controls → recipient responses → withdraw; separate current draft shortcut |
| `/deliveries` | Authenticated “Deliveries shared with me,” paginated; active and withdrawn/unavailable states without leaking new content |
| `/deliveries/:deliveryId` | Named recipient page: pack/delivery identity → required-item manifest → preview/download → acknowledgement/change request in P6 |
| `/delivery-links/:token` | Anonymous read-only view of one delivery; clear version, unavailable/revoked/expired handling; no drafts or other recipient identities |
| `/file-requests` | Authenticated “Requests for you,” with status/expiry and direct actions |
| `/file-requests/:requestId` | Requester's identity → exact requested item/instructions/limits → upload progress → submitted candidates/status; no source-vault browse |
| Owner request review | Request list with quota/candidate status → safe preview/download of own candidates → Accept/Reject with reason |
| Existing details/menus | “Add to pack” on eligible owned files, with an existing pack/requirement picker; source file info can show owner-only pack usage |
| Existing notifications | Deep links to specific delivery/request; after revocation show accurate unavailable state |
| Landing/help/privacy | Explain the prepare/check/deliver workflow with honest sample data; keep working vault entry points; update access/submission/retention explanations |

Pack-only controls remain hidden until their phase exists. Never ship disabled placeholder tabs or buttons implying future functionality is available. Direct route URLs and mutations remain server-protected even if controls are hidden.

### Shared design/component specification

Reuse `Button`, fields, Select, tabs, dialogs, menu/focus utilities, skeletons, preview/download logic and established API error handling. Add only domain components: `PackCard`, `ReadinessSummary`, `RequirementItem`, `FilePicker`, `DeliveryManifest`, `RecipientAccess`, `ReviewResponse` and `SubmissionQueue` where responsibilities justify them.

Keep current font/token architecture. App body/controls target existing readable roles, not a new typography system. Status uses both text and icon, not color alone. Required counts use tabular numerals. Destructive withdrawal/deletion has distinct language and confirmation; sending a file request is separate from sharing a delivery.

Desktop: overview/checklist occupies the main column; secondary summary/details may use a narrow side region when space permits. Tablet: reduce to one useful main column before content becomes cramped. Mobile: stacked checklist/file rows, visible primary action, no required horizontal scrolling and existing menu/sheet patterns. Test at 1440/1024/768/390/360/320px with long names and zoom.

### States and motion for every new surface

Implement initial loading, cached refresh, empty, no-results, validation, save pending/success, network failure/retry, unauthorised/unavailable, revision conflict, offline interruption and partial batch outcomes where relevant. Keep the shell and entered form data stable.

Use brief existing transitions: ~120ms control feedback, ~160–180ms menu/state changes, ~180–220ms panel/dialog transitions. Readiness responds after authoritative save; never animate a fake progress sequence. A concise “Requirement complete” status can supplement a subtle count change. No confetti per upload, repeated page-wide stagger or blocking celebratory animation. Reduced motion removes displacement; every important change has text/semantic feedback. Native keyboard and screen-reader interaction takes precedence over visual effects.

## 8. API map and error contract

Paths are proposed under `/api/v1`; final method/path naming is settled with validators in P1. All owner endpoints enforce ownership in queries/mutations, not after fetching unrelated users' data.

| Area | Proposed endpoints |
| --- | --- |
| Private pack CRUD | `GET/POST /packs`; `GET/PATCH/DELETE /packs/:packId`; archive/unarchive through validated PATCH |
| Requirements | `POST /packs/:packId/requirements`; `PATCH/DELETE /packs/:packId/requirements/:requirementId`; atomic ordered-id reorder endpoint |
| Attachments | `POST /packs/:packId/requirements/:requirementId/attachments`; `DELETE .../attachments/:attachmentId`; bounded replace operation |
| Readiness | Included with pack detail and mutation responses; `GET /packs/:packId/readiness` for explicit fresh review |
| Templates | `GET/POST /pack-templates`; `GET/PATCH/DELETE /pack-templates/:templateId`; pack create accepts template/version |
| Delivery publication/history | `POST/GET /packs/:packId/deliveries`; `GET /packs/:packId/deliveries/:deliveryId`; `POST .../:deliveryId/withdraw` |
| Named access | Owner `POST/DELETE .../deliveries/:deliveryId/recipients[/userId]`; `GET /deliveries/received`; recipient `GET /deliveries/:deliveryId` |
| Public delivery links | Owner create/rotate/revoke link subresource; public `GET /delivery-links/:token` |
| Delivery content | Authenticated `GET/HEAD /deliveries/:deliveryId/items/:itemId/content`; equivalent token-scoped public content route |
| Review | `GET/POST /deliveries/:deliveryId/reviews`; owner history response omits unrelated private recipient data |
| File requests | Owner `GET/POST /packs/:packId/requests`; `PATCH .../requests/:requestId` for close/expiry limits; invitee `GET /file-requests/received`, `GET /file-requests/:requestId` |
| Submission upload | `POST /file-requests/:requestId/sign-upload`; `POST /file-requests/:requestId/confirm-upload`; owner accept/reject submission endpoints |
| Activity | `GET /packs/:packId/events`, owner-only pagination; contributor gets only their own submission state |

Errors: existing response envelope; stable codes and field errors for invalid input, `401` unauthenticated, access-safe `404`, `409` revision/idempotency/state conflict, quota-exceeded conflict matching existing conventions, and `429` bounded requests. Preserve temporary upstream/provider failure as a retryable service error, not “file missing” or a successful empty result. Do not retry mutations automatically without an idempotency guarantee.

## 9. Eight implementation phases

Every phase below includes a working vertical slice, scoped checks, documentation and a reviewable handoff. Only P8 runs the full final matrix. Required security/data-integrity checks are not postponed to avoid test time. Future phases do not start merely because an earlier phase finishes.

### P1 — domain contracts, additive schema and private pack foundation

**Goal:** an account can create and manage private packs without affecting its vault.

Work:

1. Confirm the terminology, lifecycle, permissions, limits, source-deletion policy and minimal create/list/detail compositions from this document. Resolve consequential ambiguities before schema work, not during UI wiring.
2. Add the first additive migration: Pack and the requirement/attachment relationships needed for the next slice, with deletion semantics and owner/revision indexes. Do not prebuild every future table or migrate legacy file ownership.
3. Add owner-bound validation, controller/service and route modules following current Express/Zod/Prisma patterns. Establish revision conflict handling and scoped list paging/search/sort.
4. Add `packsApi`/request hooks reusing cancellation/stale-response handling. Integrate `/packs`, blank create, detail shell and sidebar entry with working loading/empty/error states.
5. Support rename, description, optional due date and archive/unarchive. Delete a never-published archived pack after explicit confirmation; later references tighten deletion eligibility as phases add them.
6. Add isolated synthetic fixtures and record baseline migration/query behavior. No production deployment.

**Acceptance:** User A cannot enumerate/edit User B's pack, duplicate title is allowed without confusing IDs, long/Unicode input is bounded, stale edit returns 409, empty list differs from a request failure, and delete/archive never deletes source files.

**Scoped checks:** validator/service/ownership tests; migration apply/Prisma validate/generate in disposable PostgreSQL; client build/focused lint; one desktop/mobile create/archive/reopen journey. Review rendered changed states in a single batch and confirm observed fixes once.

**Handoff:** schema decisions, route/UI screenshots, exact checks, known limits and suggested commit message. P1 is private pack foundation only; no readiness/public-delivery promise yet.

### P2 — requirements, file references and trustworthy readiness

**Goal:** the owner can build a checklist, attach existing files and immediately understand what is missing.

Work:

1. Requirement CRUD, required/optional toggle, minimum/maximum counts, optional size/extensions, descriptions and accessible ordering controls. Provide buttons for moving items; drag may be an enhancement only.
2. Owner-only file picker with server pagination/search/filter and clear eligibility reasons. Use selected IDs, not whole-vault payloads; validate every ID server-side.
3. Attach/detach/replace files transactionally using current revision. Duplicate attachment to the same requirement is blocked; the same file may satisfy separate requirements, with an explicit UI indication and no duplicated bytes.
4. Add one server readiness function reused by pack detail, mutation responses and later publication. Required completion counts requirements, not raw number of files. Check missing, trashed, purging and deleted references.
5. Recompute availability from authoritative source data. On refocus/explicit refresh show stale items accurately; no stored boolean “ready” that remains true after deletion.
6. Checklist rows expose the attached file's existing inspect/open behavior. Add a pack attachment's Details and Detach actions without changing ordinary source-file sharing.

**Acceptance:** Two of three valid required items displays 2/3; optional items cannot inflate it; zero required items is explicit; ownership or availability changes invalidate eligibility; replacing/detaching does not delete source bytes; selection in the file picker cannot bypass constraints.

**Scoped checks:** readiness truth table, cross-owner IDs, concurrent edits and source Trash/purge cases; one real checklist/picker flow including keyboard and narrow width. Existing file/folder opening regression stays intact.

**Handoff:** first demonstrable “what is missing?” workflow with fixed synthetic data and honest limits on content/type verification.

### P3 — reusable templates, pack-aware uploads and first useful release

**Goal:** make preparing a complete pack practical enough to use, not just a database demonstration.

Work:

1. Seed versioned built-in templates: Project submission, Job application and Client handoff. Each has editable example requirements with a visible “adapt this checklist” explanation. Avoid soliciting identity/financial documents by default.
2. Save a working checklist as a private user template; instantiate by copying configuration only. Edit/delete a user template without changing existing packs. Template duplication creates a new identity.
3. Add Choose template to create flow and template preview with actual requirement counts. No dead template cards or fake categories.
4. Integrate the existing upload coordinator with an optional owner-bound pack/requirement destination context. Upload files normally to the owner's chosen folder, then attach only confirmed saves. Route changes may preserve the queue; closing the browser still has existing limits.
5. If upload succeeds but attachment fails or revision changes, keep the saved file, show “Uploaded, not added to pack” and provide an idempotent Attach retry. Do not reupload or silently orphan the result.
6. Add eligible file-menu “Add to pack,” with an existing pack/requirement picker. Add pack search/filter, sensible overdue/upcoming labels and first-run guidance without inventing reminder emails.

**Acceptance:** A user can create a project pack from a template, fill its requirements through existing files and uploads, leave/return without queue corruption and see a truthful ready state. Templates contain no source files or recipients. A rejected attachment never loses a confirmed uploaded file.

**Scoped checks:** template isolation/versioning, upload-confirm-attach retry and cancellation, navigation during upload, full/near quota and long checklist layout. Compare a concise desktop/mobile completion recording.

**Release boundary:** P1–P3 is the first useful private Packs MVP. It may be evaluated with synthetic content before publication/review/request scope is built. Do not advertise delivery or recipient features yet.

### P4 — fixed delivery versions and publication integrity

**Goal:** publish a clear, repeatable record of exactly what was prepared.

Work:

1. Add delivery/requirement/item snapshot models and uniqueness constraints in a separate migration. No automatic migration of ordinary folders into packs.
2. Build atomic publication with revision verification, fresh readiness checks, source availability and idempotency payload binding. Choose per-pack sequential delivery numbers under the account transaction lock.
3. Add pre-publication review and success page. A lost response can be retried safely without creating a second delivery. Reject missing required items and empty content with actionable explanations.
4. Add owner-only delivery history/detail, fixed filenames/requirement text and explicit current availability. Show draft changes after publication using revisions, not unreliable client timestamps.
5. Add withdrawal and safe pack deletion preconditions. Withdrawal deactivates future delivery access; history stays until deliberate eligible pack deletion.
6. Add reference-aware owner warnings in source file/folder Trash/purge flows, including batch descendants, plus unavailable-state handling. No retention lock or silent copying of bytes.

**Acceptance:** Concurrent publish attempts cannot duplicate numbers; duplicate retry keys do not duplicate deliveries; renaming/detaching a source does not mutate a manifest; replacing a file requires a new delivery; Trash/purge behavior matches the table in section 4. Tests prove a concurrent source deletion cannot publish a mixed snapshot.

**Scoped checks:** real PostgreSQL concurrency/idempotency/deletion tests; snapshot immutability; owner history/dialog flow and pending/retry states. Review database operations for external calls inside transactions.

**Handoff:** working owner-only delivery versions. No external access enabled until P5 completes its access checks.

### P5 — recipient delivery portal and revocable access

**Goal:** deliver a specific version without exposing the draft or unrelated vault content.

Work:

1. Add named-account recipient grants, optional digest-backed public links, expiry/revocation and exact delivery membership checks. Named invites select existing accounts; no automatic email service or anonymous identity proof.
2. Implement separate delivery DTOs and content authorization. Reuse byte streaming/preview support, but require live pack/delivery/grant/link/source checks on every content request. Test against ordinary file ticket/serializer confusion.
3. Build Deliveries shared with me, named recipient page and anonymous read-only link page. The recipient sees version/title/manifest and available file previews/downloads, not owner-private notes or other recipients' identities.
4. Preserve internal incoming URLs across sign-in with a strict same-origin path allowlist. Existing login race protection stays in place. A revoked incoming link cannot become valid just because login succeeds.
5. Expose access and content availability honestly. Existing independent file grants remain independent. When generating a public link, warn that anyone holding it can access permitted content.
6. Add link rotation, public metadata noindex/referrer handling, rate limits and token-safe logs. Do not create live links in screenshots or demo fixtures.

**Acceptance:** Unrelated account, wrong delivery item ID, ordinary file ticket and expired/revoked link all fail access safely; old delivery links never show the latest draft; withdrawal/revocation blocks new GET/HEAD/range reads; source Trash hides the file even for a valid delivery recipient. Ordinary source links continue according to their own existing policy.

**Scoped checks:** owner/recipient/public/unrelated-account matrix, token tampering, range/head/expired-ticket behavior and browser preview/download journeys. Check keyboard/mobile recipient layout and direct links.

**Handoff:** a working read-only external delivery workflow. Explain that revocation cannot retract downloaded copies and that unsupported formats retain the explicit download fallback.

### P6 — acknowledgements, change requests and activity

**Goal:** connect recipient feedback to the exact delivery it concerns.

Work:

1. Add append-only recipient review responses with delivery/recipient identity, timestamp, idempotency key, response kind and bounded plain-text message. Use “Acknowledge receipt” and “Request changes,” not “legally sign” or “prove read.”
2. Allow a named active recipient to submit a new response that supersedes their previous response in the summary while retaining history. Withdrawal/revocation prevents new responses. Owner cannot forge a recipient response.
3. Require a useful message for requested changes; acknowledgement may include an optional note. Avoid rich HTML, mentions and comment-thread complexity.
4. Show responses per recipient/version; aggregate as “2 of 3 acknowledged,” “Changes requested” or “Awaiting responses.” Do not equate acknowledgement with content acceptance or approval of later versions.
5. Add owner-visible pack activity for significant transitions and in-app notifications with safe deep links. Keep event creation in the relevant transaction; notification retry/deduplication must not duplicate a publish/review action.
6. Owners may mark a change request resolved in a new draft/delivery note, but cannot overwrite the original response. Publishing Delivery 2 starts its own recipient-response state after explicit grants.

**Acceptance:** Feedback on Delivery 1 remains attached to Delivery 1; public viewers cannot post reviews; duplicate submissions are safe; revoked users cannot reply; UI never claims tracking a verified read from a page view or download.

**Scoped checks:** response authorization/idempotency/XSS-as-text, concurrent responses, withdrawal/revocation races, existing notification compatibility, and one sender/recipient change-request journey on desktop/mobile.

**Handoff:** prepare → publish → share → respond workflow, ready for evaluation with a small named group when explicitly authorised.

### P7 — controlled missing-file requests and submissions

**Goal:** collect a missing item from a named contributor without giving them vault access or unlimited owner-funded uploads.

Work:

1. Add owner file-request creation targeting one requirement and one registered contributor. Define instructions, expiry, candidate count/byte budget and owner destination folder. Closing/revoking is immediate for new signing/confirmation; reopening requires an explicit new expiry/limit review.
2. Build Requests for you, a contributor request page and owner submission review. Contributor sees only the requester/instructions/limits and their own submissions. No other request participants or vault files.
3. Extend existing signing/reservation/confirmation paths with a strict request-upload purpose. Server derives owner/request/namespace from authenticated membership; never accept arbitrary `ownerId`, asset path or destination from the browser. Require an owner-consented reservation before provider upload.
4. At confirmation, verify asset identity/delivery type/size, actor, request state, expiry, remaining budget, owner quota, target scope and idempotency under owner locking. Two contributors/requests cannot overspend the same quota. Contributor uploads consume the requesting owner's quota, not the contributor's ordinary vault quota.
5. Confirm to an owner-controlled File record plus a pending submission, not an automatic completed requirement. Candidate files remain owner-private and cannot appear in a public delivery or fulfil readiness before acceptance.
6. Owner accepts: validate constraints/revision and attach the candidate transactionally. Owner rejects: record a reason and leave an explicit owner-managed file/discard action; never silently permanently delete a confirmed file. If no attachment slot remains, leave the candidate pending with an actionable conflict.
7. Handle request closure/expiry/archive/deleted requirement/full quota after signing: confirmation does not publish or attach; retain safe reconciliation state for uncertain provider assets and release reservations only through the existing correct cleanup rules. Closing a request is not an immediate guarantee that every previously signed provider upload has stopped.
8. Abuse controls: authenticated invitees only, per-owner/invitee/request/IP limits, safe bounded filenames, constrained types/size/counts and no executable inline rendering. Validate upload types beyond user-supplied headers where feasible; signatures/provider metadata do not prove malware safety. Owner acceptance is workflow review, not a virus scan. Keep anonymous collection off; broader distribution/scanning requires a separate validated threat/cost decision. [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

**Acceptance:** Contributor cannot browse owner files, overwrite an existing asset, change destination, confirm another contributor's upload or make a candidate public. Duplicate confirmation is safe; budgets/quota hold across races; expired/revoked requests cannot accept finalisation; owner can resolve a failed attach without reupload. Candidate cleanup and quota totals remain truthful.

**Scoped checks:** real DB quota/reservation races, cross-request/actor/asset substitution, closed/expired/archive transitions, abandoned signing/reconciliation, confirmation retry, reject/accept partial errors and an invitee-to-owner flow. No real user files or production migration for these tests.

**Handoff:** full signed-in missing-file collection workflow. Documentation explicitly states that contributors need accounts and that antivirus scanning/anonymous uploads are not shipped capabilities.

### P8 — complete product integration, validation and release handoff

**Goal:** prove the complete workflow and explain the new product identity truthfully.

Work:

1. Finish cross-page navigation, file details “Used in packs” context, status wording, notices and help. Update the landing demonstration/story to show preparation → missing-item resolution → published delivery. Keep sample data labelled; approve any material landing composition/artwork replacement before integration.
2. Update README/product docs, API contracts, permissions/deletion/retention explanations, deployment/migration instructions, backup/recovery limitations and support troubleshooting. Correct factual legacy copy only against implemented behavior; do not invent compliance/security promises. Interview guide changes remain a separately requested task.
3. Complete meaningful CI coverage for new backend/frontend suites and a bounded Packs desktop/mobile journey. Add selected stable visual snapshots and keyboard/reduced-motion checks, reusing the A–F quality plan's methods without relabelling unfinished A–F tasks as complete.
4. Run full client/server suites, lint/build, Prisma validation/migration checks, production dependency checks and deployment-artifact build. Investigate failures; do not “fix” them with fixed sleeps, weakened assertions or unbounded retries.
5. Run the end-to-end scenario below with owner, recipient, contributor and unrelated account; include empty/typical/large fixtures, pending operations, revision conflicts and provider failures. Confirm existing storage/login/folder/file/sharing/Trash flows still work.
6. Evaluate performance/accessibility of the new routes: bounded queries/DOM, no N+1 recipient/readiness fetching, stable loading layout, readable long names, keyboard/assistive semantics, 320px reflow, reduced motion and representative browser engines. State actual device/engine coverage, not assumed coverage.
7. Prepare human usability tasks. Recruit/message people only with explicit instruction. Observe whether people understand missing items, delivery versions, source deletion and acknowledgement; do not fabricate user feedback. Resolve severe/repeated issues, not every feature suggestion.
8. Prepare an additive migration rollout and feature-flagged deployment proposal with a backup/restore check, deployment compatibility, rollback limits, monitoring and disposable hosted smoke accounts/assets. Actual production deployment/migrations/provider writes need explicit applicable authorization. Keep Packs disabled if a required access check fails.

**Full demonstration:** Create a project pack from a template → attach report and presentation → see source archive missing → request it from a named contributor → candidate uploaded/reserved/confirmed → owner accepts → readiness becomes complete → publish Delivery 1 → grant recipient → recipient requests a correction → owner replaces one draft attachment → publish Delivery 2 → grant it explicitly → recipient acknowledges → revoke Delivery 1 access → verify it fails while unrelated ordinary file shares remain unchanged.

**Failure demonstration:** Old session refresh arrives after login; source file is trashed/purged; publication response is lost; two editors/windows race; upload is signed before request closes; owner hits quota; recipient loses access mid-preview; a revoked link is reopened; notification points to an unavailable delivery. Each outcome must be accurate and recoverable where recovery is actually possible.

**Acceptance:** All required product capabilities have evidence; no known critical access/data-integrity blocker; old vault functionality passes relevant regressions; docs match what is shipped. If human testing, real devices, live Cloudinary/Google or hosting access is unavailable, label that validation pending. “Implementation complete locally” is different from “production verified.”

**Final handoff:** what changed, exact checks/results, migration status, screenshots/recordings, remaining constraints, release steps and a concise suggested commit message. No automatic commit/push/deploy and no promise of a numerical 9+ score simply because phases finish.

## 10. Cross-phase verification and documentation policy

- Keep the user's preference for speed: scoped tests/build/lint and a bounded render review per changed slice; broad final suites at P8. Do not rerun all tests for documentation or cosmetic-only edits.
- Add regression tests for meaningful permissions, readiness, concurrency, quota, deletion and retry behavior in the phase that introduces them. These cannot wait until P8.
- Compile new components before wiring imports into the user's live development page. Preserve unrelated changes and running services.
- Use isolated PostgreSQL/provider fixtures for mutating tests. Do not alter real users' data to produce screenshots.
- Record evidence at `docs/design/packs/phase-N/` only when produced, and phase notes at `docs/design/packs/PHASE_N_HANDOFF.md`. Do not create empty evidence files that look like completed checks.
- Update README after a phase only for actually available product/setup changes. Findings and test logs belong in phase records. Maintain this document's progress table; preserve earlier records as history.
- For review rounds: inspect desktop/mobile together, fix observed issues in a batch, confirm once; further passes need a specific unresolved defect.
- Before any production schema change: verify additive compatibility, appropriate backup and migration plan; never use `db push` or destructive rollback as a substitute for controlled migrations.

## 11. Rollout and dependencies

| Milestone | Earliest completed phases | User-facing claim allowed |
| --- | --- | --- |
| Private pack/checklist evaluation | P1–P3 | Prepare a pack and see missing required attachments |
| External delivery evaluation | P1–P5 | Publish and share a specific delivery version |
| Named recipient response evaluation | P1–P6 | Acknowledge receipt or request changes on a delivery |
| Complete planned workflow | P1–P7 | Collect candidate files from named registered contributors |
| Release candidate | P1–P8 local checks plus authorised hosted validation as available | Only capabilities and operational checks actually completed |

Suggested migrations are incremental: P1 core private pack tables; P3 templates; P4 delivery snapshots; P5 grants/links; P6 reviews/events/notification references; P7 requests/submissions/upload context. P2 may need constraint refinements. Validate each migration and rollback/application-version compatibility before rollout. No default new paid service or package is selected.

The A–F quality plan remains available for deeper visual/performance/user research work. Implementing Packs does not automatically complete it. Avoid doing two broad programmes simultaneously: finish the selected Packs slice, then coordinate any overlapping quality work explicitly.

## 12. Risks and decisions to revisit with evidence

| Risk / decision | Planned handling |
| --- | --- |
| Product becomes another general storage clone | Make preparation/readiness/versioned delivery the primary Packs story; validate with real tasks |
| Too much work before useful value | Ship/evaluate the private P1–P3 slice before building recipient/request infrastructure |
| Users assume immutable means permanent backup | Explain fixed manifest versus current source availability before publication and source deletion |
| Users misunderstand acknowledgement | Explicit receipt response, not legal signature, verified reading or acceptance of all content |
| Anonymous uploads seem essential | Separate future scope; do not quietly remove identity/abuse controls to meet a marketing promise |
| Existing serializer bypasses new access rules | Explicit DTOs and separate content scopes with tests for wrong ticket types |
| Late upload/close or publish/delete race | Existing account locks, revision checks, confirmation validation, idempotency and reconciliation |
| Readiness checks become slow | Bounded structures, batched source lookups, appropriate indexes and measured query plans before caching |
| User wants permanent retention after purge | Separate storage-copy/retention/quota proposal; current plan intentionally promises no archive |
| Feature/asset/provider decisions change scope | Document the concrete choice and its cost/privacy/data consequences before implementation |

## 13. Progress and next action

| Phase | Status |
| --- | --- |
| P1 — Private pack foundation | Not started |
| P2 — Requirements and readiness | Not started |
| P3 — Templates and uploads | Not started |
| P4 — Fixed delivery versions | Not started |
| P5 — Recipient portal and access | Not started |
| P6 — Responses and activity | Not started |
| P7 — Controlled file requests | Not started |
| P8 — Integration and release handoff | Not started |

**Next action after plan review: implement P1 only when requested.** No implementation is implied by saving this plan. A successful portfolio demonstration should be explainable as: “I built a system for preparing complete document packs, publishing a specific delivery and resolving missing files—not just storing documents.” Use the final phrase only after the corresponding workflow is built.
