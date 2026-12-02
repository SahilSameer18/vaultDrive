# Phase 1 rollout and verification

This change prepares security foundations. Phases 2–4 are not implemented. In
particular, total-retained-storage quota/concurrency, password-change session
semantics, bulk deletion retries, and general frontend behavior remain outstanding.

## Before deploying

- Use Node 24 or newer. Set CLIENT_URL to the exact frontend origin, plus
  PUBLIC_API_URL to the backend origin without `/api/v1` (Render may use its
  RENDER_EXTERNAL_URL instead). Set all existing database, OAuth, storage, and
  token secrets through the deployment's environment settings.
- Back up the database. Inventory duplicate File.publicId values before migration:
  `SELECT "publicId", COUNT(*) FROM "File" GROUP BY "publicId" HAVING COUNT(*) > 1;`
  The migration deliberately fails on duplicates instead of deleting user records.
- If the database was created using db push rather than migrations, reconcile its
  migration baseline before running migrate deploy. Do not mark unapplied SQL as
  applied. The missing trash columns/indexes use IF NOT EXISTS for existing schemas.
- Run `npm ci`, `npx prisma generate`, `npx prisma validate`, and `npm test` in server;
  run `npm ci`, `npm run lint`, and `npm run build` in client. Tests use Node's
  built-in runner and module mocks; they do not connect to production services. The
  PGlite development dependency executes the full SQL migration chain in embedded
  PostgreSQL and tests safe duplicate handling. Live Neon lock contention remains
  a separate deployment-environment check.
- On a disposable PostgreSQL/Neon test database, apply the complete migration chain
  with `npx prisma migrate deploy`. Verify the new unique index and PendingUpload
  table, and repeat confirmation simultaneously to exercise real row locking.

## Storage cutover (maintenance window)

1. Apply the database migration with `npx prisma migrate deploy`.
2. Stop old upload writers, then run `npm run storage:protect` to inventory legacy
   file assets without changing storage. This command needs database/provider access.
3. Review the inventory and run `npm run storage:protect -- --apply`. This converts
   originals and derived delivery to authenticated storage and requests CDN
   invalidation. It does not delete file records. The operation can be resumed if a
   provider move succeeds before its database update. Do not resume old writers.
4. Deploy the updated server and client together. Files still marked `upload` fail
   closed with 503 rather than silently using a public delivery URL. New file
   uploads are authenticated; profile images are intentionally public and use the
   separate vaultAvatars namespace.
5. Verify with provider access: unsigned original and transformed legacy URLs must
   fail after invalidation propagates; new unsigned URLs must fail immediately.
   API previews/downloads must work for owners and granted recipients, including
   image/PDF/video and range requests. Revoke sharing and retry an existing ticket.
   Already downloaded files cannot be recalled.

Existing public URLs remain a risk until the provider conversion and cache
invalidation finish. A local code change cannot retroactively protect remote assets.
Previously automatically linked OAuth accounts should be reviewed separately; this
patch blocks new automatic linking, not historical credentials.

## Upload reconciliation

`npm run uploads:reconcile` inventories up to 100 expired unconfirmed uploads.
`npm run uploads:reconcile -- --apply` removes expired assets and then their pending
records, preserving work on provider failure. It locks each pending row, rechecks
expiry, and refuses to delete assets referenced by a File. Run repeatedly or schedule
operationally after reviewing the dry-run. The expiry includes a margin beyond
Cloudinary's signature validity. No automatic storage cleanup runs at application boot.

## Remaining security decisions

- Google login cannot automatically attach to an existing password account. Users
  must use the existing sign-in method; explicit account linking and email delivery
  verification require a separately designed workflow.
- File tickets last 15 minutes and are checked against live file permissions.
  Session-level revocation and transparent private-media ticket renewal remain
  Phase 2/3 work. These tickets and auth cookies must not be logged.
- Public links do not have passcodes or configurable expiry. Files are not
  end-to-end encrypted. Marketing/legal copy now describes those limits.
- The scoped Effect 3.22.6 override patches Prisma 7's transitive ReDoS advisory
  without forcing the incompatible Prisma downgrade suggested by npm audit.
