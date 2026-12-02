# Deployment

## Runtime and installation

Use Node.js 24 or later. The local development checks use Node.js 24.21.0.
Install from both lockfiles with `npm ci` in `server` and `client`.

Copy each `.env.example` to its package's `.env` and replace placeholders. Never
commit real environment files. The browser receives every `VITE_` variable, so
only the public API URL and Google client ID belong there.

The server requires `DATABASE_URL`, three JWT secrets, the Cloudinary cloud name,
API key and secret, and `GOOGLE_CLIENT_ID`. Production also requires HTTPS
`CLIENT_URL` and `PUBLIC_API_URL` origins (no paths); Render's external URL can
supply the latter. Generate three different random secrets of at least 32
characters. Token lifetimes require positive durations with units, such as `15m`
and `7d`. The unused Google client secret is not required for ID-token sign-in.

`DIRECT_URL` is the direct PostgreSQL URL used by Prisma migration commands;
`DATABASE_URL` is the pooled Neon URL used by the running application. Keep the
migration URL in the deployment job when it is not needed by the runtime.

## Database rollout

Back up the database before deploying migrations to an existing installation.
From `server`, run:

```bash
npx prisma migrate deploy
npx prisma generate
```

Follow [storage protection](../server/PHASE_ONE_ROLLOUT.md) and
[storage/session compatibility](../server/STORAGE_AND_SESSIONS_ROLLOUT.md) for
legacy deployments. Pause writes while replacing incompatible old server
instances; do not mix instances that use different quota or trash rules.
Do not use `prisma db push` as a production migration strategy.

## Backend hosting

Set the configured port or accept the default `3000`, then run `npm start` from
`server`. Startup validates configuration and database connectivity before
listening. DNS resolution follows the host configuration.

Use `/health/live` for liveness and `/health/ready` for readiness. Readiness checks
the database with a two-second response deadline and returns a generic `503` on
failure or shutdown. The pool has five-second connection/query timeouts. Health
routes run outside the API rate limiter; infrastructure should still restrict
unnecessary public probe traffic.

Send `SIGTERM` or `SIGINT` for shutdown. The API stops accepting traffic and drains
active HTTP requests for up to ten seconds before closing remaining connections,
then stops maintenance and disconnects the database. Allow additional time for
bounded database work in your hosting termination grace period.

Production cookies require HTTPS and cross-site cookie support when frontend and
API use different sites. Configure the exact frontend origin in `CLIENT_URL` and
in Google's authorized JavaScript origins. The Google client ID must match in the
server and frontend. Real Google sign-in and browser cookie policy need a hosting
smoke test; mocked provider tests cannot verify these settings.

Run `npm run uploads:reconcile` to review expired uploads, and schedule
`npm run uploads:reconcile -- --apply` for actual expired-upload and deferred-avatar
cleanup after reviewing the storage rollout guide. Scheduling remains a hosting
responsibility; server session cleanup does not reconcile storage assets.

## Frontend hosting

For Vercel, set the project root to `client` and let the committed `vercel.json`
select `npm run build:vercel`. Configure an HTTPS `VITE_API_URL` ending in `/api/v1`
and the public `VITE_GOOGLE_CLIENT_ID`. Remove old dashboard overrides that force
an output directory or replace the repository's build command.

The build creates `.vercel/output/static` and a version-3 routing configuration.
Its security headers derive the API origin from the same production environment
used by Vite. API, image, media, and iframe directives therefore permit protected
file tickets on your backend without embedding a particular Render hostname.
Static assets are checked before the SPA fallback route.

The generated output uses the
[Vercel Build Output API](https://vercel.com/docs/build-output-api/configuration).
For other static hosts, `npm run build` produces `dist`; configure SPA fallback
and the headers from `client/scripts/security-headers.js` using that host's header
mechanism. Do not use `vite preview` as a public production server.

After hosting, inspect actual response headers and exercise an authenticated
image, PDF, media seek, native download, public link, and revoked link. Local
header-generation tests do not prove that hosting dashboard settings were applied.

## Verification and CI

`npm test` in `server` runs controller/security tests, PGlite migration tests, and
real Prisma transaction tests. Real database tests start their own PostgreSQL 17
cluster on loopback, deploy the committed migrations, and remove only their newly
created temporary directory. They ignore configured production database URLs.
The embedded wrapper package has a beta version suffix; its database binaries are
pinned to the PostgreSQL 17 line. Run these tests as an ordinary user, not root.

`npm test`, `npm run lint`, and `npm run build` in `client` verify the React hooks,
DOM behavior, delivery helpers, source rules, and production compilation.

For browser tests, install Chromium with `npx playwright install chromium`, set
`VITE_API_URL=http://localhost:3001/api/v1` in the build shell, run `npm run build`,
then `npm run test:e2e`. Ports `3001` and `4173` must be free. Tests use the built
frontend, real API controllers and Prisma queries, disposable PostgreSQL, and
storage/Google substitutes. They do not upload to Cloudinary or register Google
accounts. Provider substitutes exist only in the test entry point.

The GitHub Actions workflow runs these checks on pushes and pull requests with a
read-only token, plus full dependency audits that fail on high/critical advisories.
Browser traces contain disposable test data and are retained for seven days on
failure. Re-run the workflow in GitHub after pushing; a local pass is not a hosted
CI run or branch protection configuration.

## Operating limits

Rate limiting is per API instance, rather than a shared distributed store. Folder
operations load account-scoped metadata; very large accounts still need measured
query/latency work. Offset pagination and substring search are retained. Public
share links do not have passcodes or configurable expiry, email verification and
self-service account closure are not implemented, and files are not end-to-end
encrypted. Monitor storage cleanup backlogs, provider errors, readiness failures,
and database capacity rather than inferring production guarantees from test data.
