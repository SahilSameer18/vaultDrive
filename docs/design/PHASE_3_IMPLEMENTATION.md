# Phase 3 — favourites, filters and persistent uploads

Implemented December 4, 2026. Source work is complete with scoped checks. Phase4 has not started. No dependencies, commits, pushes or deployments were added/performed. Existing Phase2 curved-header changes were preserved; the interview guide is unchanged.

## Features delivered

- Owner-only file/folder favourites stored as `isFavourite`, visible/menu stars, explicit boolean mutations, pending guards and optimistic rollback. Removing a favourite never deletes the file. Trashed favourites return after restore; purged records disappear.
- `/favourites` lists owned files across locations. Files and folders have separate counts/pages; folders are limited to12 per UI page. Borrowed and public metadata does not reveal the owner's favourite preference.
- Server-side type/date/size/sharing/favourite constraints before paging and counting. Type API accepts one category or a comma-separated union; UI selects one category. Private means no public link and no account shares; public and account-sharing filters are independent.
- Size cutoffs are1048575 /1048576–10485760 /10485761 bytes. Last7/30day presets include today and use local calendar-midnight bounds converted to UTC, start inclusive/end exclusive.
- One account-owned upload coordinator above routes. Two global workers, ten unfinished items and100MiB per file; zero-byte files rejected consistently with the server. Chooser and global drops use the same admission path and captured destination. Folder drops snapshot FileList before awaiting destination lookup.
- Persistent panel with minimize/reopen, transfer progress, signing/uploading/confirming/saved states, cancel/retry/remove/clear-finished and failure recovery. Failed/uncertain items count as unfinished until removed/resolved; settled entries release binary references and retained summaries are bounded.
- Confirmation timeout30seconds. Lost-response retry reuses the same asset/publicId payload instead of uploading another copy. In-flight confirmation cannot be undone by Cancel; saved-after-cancel is explicit. A queued confirmation retry retains uncertain tracking when cancelled.
- Session expiry/account changes stop old work and suppress stale callbacks. Both header and settings sign-out protect unfinished uploads with Stay / Stop uploads and sign out. Supported beforeunload warning; no refresh/tab-close resumption. Existing expired-upload reconciliation remains responsible for abandoned provider assets/reservations.
- Updated README product/API/setup guidance. No Move-to-folder UI or Phase4 management-page redesign was added.

## Checks actually run

- Client production build — passed.
- Focused ESLint on changed components, hooks, API helpers, coordinator and scoped test files — passed.
- `node --test test/file-filters.test.js test/upload-coordinator.test.js` in client —10 checks passed (3 filter boundaries/calendar queries,7 queue concurrency/cancellation/session/idempotency checks).
- `node --test test/favourite-queries.test.js` in client —2 React-hook API scope/pagination checks passed.
- Targeted existing modal-drop fixture in `test/phase-three.test.js` — passed with the provider harness updated for the shared queue. Full file/suite not claimed.
- `npx prisma validate` and `npx prisma generate` in server — passed.
- `node --experimental-test-module-mocks --test test/favourites-filters.test.js` in server —3 checks passed, including migration/query/count/ownership and rename/move/Trash/restore/purge lifecycle against disposable PostgreSQL. The initial sandbox attempt failed before DB startup; the permitted rerun passed and removed the temporary database.
- Server controller syntax and diff whitespace checks — passed.
- Focused mocked-browser module smoke for the reported import error — dashboard and Favourites rendered with no page errors; Manrope loaded. No real account/provider data or mutations were used.

## Reported import error

Windows resolved `./FileFilters` to the similarly named helper `fileFilters.js` instead of the JSX component. Renamed the helper to `fileFilterQuery.js` and made component/helper imports explicit. The Manrope preload already has correct font/type/crossorigin attributes; after dashboard rendering was restored, the font was observed loaded. Other unmigrated public pages still use their existing typography until Phase5.

## Required database rollout

Migration `server/prisma/migrations/20261204000100_favourites/migration.sql` adds defaultfalse flags and owner/deletion/favourite indexes. The agent applied it only to the disposable test database. A subsequent read-only check confirmed the configured database already has both columns and a completed migration-history record for it; no additional favourites migration is needed there.

For another environment that does not yet have this migration, follow the normal setup from server:

```sh
npx prisma migrate deploy
npx prisma generate
```

Use the intended environment's connection configuration. Existing data remains intact and starts not favourited. Deployment/production rollout remains separately authorized; a generated Prisma client does not update an existing database.

## Deferred verification

Full client/server regression suites, complete browser/accessibility/visual review, hosted CI, real provider delivery, production migration and performance checks remain for Phase6/deployment as planned. Scoped checks do not prove those environments or every UI state.

Suggested commit message:

```text
feat: add favourites, server-side filters and persistent uploads
Keep uploads across navigation with safe confirmation retries and session cleanup.
```

## Approved repair of legacy file previews

The reported PDF had deliveryType upload, so the protected content endpoint refused it. Read-only diagnosis found60 such records,59active and1trashed. The user explicitly authorized the existing storage protection migration for all60, including its old-direct-URL invalidation effect.

The first attempt stopped before asset conversion because the migration helper expected a flat404; the installed Cloudinary Admin SDK wraps it under error. Fixed nested/flat error handling in the migration helper and authenticated metadata lookup, with7 focused provider/operations checks passed. Resumed the approved `npm run storage:protect -- --apply`; it completed successfully for all60.

Postcheck: all60 database rows have authenticated delivery;59 remain active. The named PDF's protected URL returned206/application/pdf with a valid PDF signature. The migration updates only deliveryType/url, preserving asset public IDs and file ownership, folders, sizes and sharing records. This is a live provider/data change explicitly approved by the user; no application deployment was performed.

Client content errors now read a bounded API reason (including a1byte diagnostic GET after failed HEAD) instead of misreporting all failures as expired access. The focused failed-HEAD regression check and lint passed; production build passed again. These are scoped operational checks, not complete browser/user-session verification.

A final four-worker tiny-range delivery check succeeded for all59 active files (59successful,0failed). This checked signed provider delivery only; existing browser sessions and every preview format were not exhaustively tested.
