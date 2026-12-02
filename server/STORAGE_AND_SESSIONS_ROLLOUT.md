# Storage and session deployment

Apply this change together with its matching client build. It changes upload
reservations, avatar confirmation, and session validation.

## Database and deployment

1. Back up the database and confirm the earlier storage protection rollout is
   complete; see [the existing guide](PHASE_ONE_ROLLOUT.md).
2. Pause writes while deploying the migration and server. Old server instances do
   not reserve bytes or populate deletion batches and must not keep accepting
   mutations alongside the new server.
3. From `server`, run `npx prisma migrate deploy` and `npx prisma generate`.
   The migration is `20261202000200_storage_and_sessions`. It adds avatar tracking,
   reserved upload bytes, a durable avatar cleanup queue, trash deletion batches,
   purge markers, and indexes for sessions and reservations.
4. Deploy the server and matching client, then resume writes.

Existing deleted files and folders receive batch IDs derived from their original
deletion timestamps. This preserves groups where that history still exists; it
cannot reconstruct deletion history overwritten before this migration.

Outstanding legacy upload signatures reserve 100 MiB each until confirmed or
reconciled. Quota totals can therefore rise after migration. Trash also retains
its quota charge. No user files are automatically removed to reduce usage.

Existing access tokens without a session ID receive `401`; the updated client
refreshes them using the existing refresh cookie. Legacy bcrypt refresh hashes
upgrade to full-token SHA-256 hashes on their next successful rotation. Existing
private file tickets must be fetched again because they lack a session ID. Public
share tickets continue to use live sharing checks without a signed-in session.

## Upload and avatar maintenance

Run `npm run uploads:reconcile` to preview expired unconfirmed uploads. After
reviewing that inventory, `npm run uploads:reconcile -- --apply` deletes expired
unconfirmed assets and their reservations, and retries queued avatar deletion.
Schedule the apply command periodically in the deployment environment. Each run
handles up to 100 expired uploads and 20 queued avatar deletions; repeat it to
drain a larger backlog. Provider failures keep the relevant record for retry.

Reservations last two hours. Cancelled or abandoned uploads keep their bytes
charged until reconciliation verifies cleanup; expiry alone does not free space.
The quota accounts for registered assets and declared reservations. Direct storage
uploads can temporarily exceed declared bytes before confirmation rejects them;
reconciliation and provider-side account limits remain operational controls.

Avatars uploaded through the new flow are verified and tracked by provider ID and
size. Replacing or removing one queues its old asset for deletion, retaining its
quota charge until storage confirms deletion. Google profile pictures remain
external URLs. Legacy custom avatar URLs have no trusted stored provider identity
or size: inventory those assets separately before any manual backfill or cleanup;
this migration intentionally does not infer ownership from URLs or delete them.

## Behavior to verify after deployment

- Upload a small file and confirm that reserved bytes become retained file bytes.
  Moving it to Trash keeps usage unchanged; successful permanent deletion frees it.
- Trash a child independently, then its parent. Restoring the parent leaves the
  independently trashed child deleted. Uploads and moves into Trash are rejected.
- Simulate a storage deletion failure in a test environment. Failed files remain
  visible and charged, restore is blocked after purge starts, and retry completes
  deletion without repeating successful database removals.
- Upload, replace, and remove an avatar. Verify actual provider format/bytes and
  cleanup records rather than accepting a client-supplied URL.
- Sign in on two devices. Change the password on one: that device stays signed in;
  the other device's next API/private-media request fails. Test an expired access
  cookie in two tabs and confirm refresh recovers without duplicate UI logout.
- Check a media range request, an unsatisfiable range (`416`), a disconnected
  client, and an unavailable storage upstream.

## Local verification and limits

The automated suite covers controller behavior, serialized transaction and
rollback scenarios with a database test double, real Express 5 HTTP validation,
real HTTP streaming against a controlled upstream, and the migration chain in
PGlite. Client adapter tests cover concurrent refresh, cross-tab coordination,
expiry, conflicts, and network failures. Lint, production build, Prisma validation,
and client generation are also available as local checks.

These checks do not replace a deployment smoke test with Neon, Cloudinary, Google
OAuth, real browser cookies, and multiple running API instances. Production
migrations and provider cleanup are not performed by the test suite.
