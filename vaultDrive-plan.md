# VaultDrive Knowledge Vault: Complete Plan

**One-line goal:** extend VaultDrive from a cloud storage app into a knowledge vault for developers, where files, links, and markdown notes live in one place, organized with tags, found with fast search, and safe to back up.

**Scope rule:** this is a storage and organization product. It stores, organizes, finds, and exports things. It does not track progress, streaks, or reminders (that belongs in PrepStack).

Based on the README. Verify field names and middleware against the actual code before implementing.

**Core rules**
- Use the app for your own prep resources from week one, so features come from real need and resume numbers are true.
- Don't start the next phase until the current one is deployed.
- DSA problems first each day, hub work second.

---

## Before You Start (~1 hour)

- [ ] Tag the current code as `v1.0` (`git tag v1.0 && git push --tags`)
- [ ] Create a `hub` branch and do all work there
- [ ] Keep Vercel and Render deploying from `main` until the hub is stable
- [ ] Copy this file into the repo as `docs/PLAN.md`
- [ ] Decide the tagline (see the one-line goal above)

---

## Phase 0: Foundation (~1 day)

- [ ] Switch from `prisma db push` to `prisma migrate` (required before full-text search, and shows engineering maturity)
- [ ] Add DB indexes on `userId`, `folderId`, `deletedAt`, `name`
- [ ] Check slow queries with `EXPLAIN` and record before/after timings for your resume

---

## Phase 1: Vault Core (~1 week)

1. **Link items**
   - Add `FileKind` enum (`FILE`, `LINK`) to `File`, plus `url` and `notes` fields
   - Make Cloudinary fields nullable
   - Add `kind` guards to permanent purge, quota math, batch download, and preview
   - "Add link" modal with URL, title, notes, tags
   - A YouTube playlist is just a link item (no per-video tracking)
2. **Tags**
   - `Tag` model, many-to-many with `File`, unique on `[userId, name]`
   - Tag chips in upload and link modals, sidebar tag filter, `?tag=` on `GET /files`
3. **Markdown rendering**
   - `react-markdown` + `remark-gfm`, no `rehype-raw` (keeps it XSS-safe)
   - Code highlighting and table of contents
   - Raise the preview cap for `.md` files (e.g. 500KB)
4. **Search**
   - Step 1: `OR` search over name, notes, and tag names
   - Step 2: Postgres full-text search (`tsvector` + GIN index) with ranked results and highlighted matches
5. **Favorites / pinned and recently opened** items

---

## Phase 2: Capture & Organization (~1 week)

- **Link metadata**
  - YouTube oEmbed for titles and thumbnails; Open Graph tags for other sites
  - **SSRF protection is required:** block private and internal IP ranges, enforce timeouts and size caps, allow only `http` and `https`
- **In-app note editor**: create and edit `.md` notes directly, so AI-generated plans can be pasted and saved without leaving the app
- **Quick add / command palette** (`Ctrl+K`): search, add link, new note
- **Bulk tagging**: select multiple items and add or remove tags at once (reuses your multi-select bar)
- **Import**: bulk-add links from a pasted list or a browser bookmarks HTML file

---

## Phase 3: Reliability (~1 week)

- **Export all**: stream a zip with `archiver`, including a `links.md` manifest and the folder structure (makes VaultDrive a real backup tool)
- **Version history for notes**: keep the last N versions of each `.md` file, with restore
- **Keep-alive and health checks**: `/health` endpoint with a free UptimeRobot ping to avoid Render cold starts
- **PDF text search (optional, hard)**: direct uploads mean the server never holds file bytes, so this needs a background job that fetches the PDF from Cloudinary and extracts text with `pdf-parse`. Do this last, or skip it.

---

## Phase 4: Engineering Polish (~1 week)

- **Playwright end-to-end tests** for the main flows: register, upload, add link, tag, search, share, trash and restore
- **OpenAPI / Swagger docs** generated from your Zod schemas
- **Structured logging** (`pino`) with request IDs, and **Sentry** (free tier) for error tracking
- **Security hardening**
  - CSRF protection (you use `sameSite: none` cookies)
  - Per-route rate limits for the new endpoints
  - Audit of the `kind` guards
- **Accessibility pass**: keyboard navigation, focus states, axe check
- **Performance numbers**: Lighthouse scores and API timings before and after indexes

---

## Phase 5: Testing, CI & Showcase (~1 week)

### Automated tests (Vitest or Jest + Supertest)
Cover your best logic first:
- [ ] Folder cycle guard
- [ ] Soft-delete and restore fallback
- [ ] Refresh-token rotation
- [ ] Share-access checks (owner, public, shared)
- [ ] Link and tag endpoints, including `kind` guards
- [ ] SSRF protection on link metadata fetching

### GitHub Actions CI
- [ ] Run lint, tests, and build on every push and pull request
- [ ] Add a CI status badge to the README

### Showcase
- [ ] Rewrite the README, landing page, and FAQ for the knowledge vault positioning
- [ ] README screenshots or a GIF
- [ ] 2-minute demo video
- [ ] "Why I built this" section
- [ ] Architecture doc covering design decisions
- [ ] Pre-loaded demo account with sample data for recruiters (an empty live app doesn't impress)

---

## Timeline

About **4-5 weeks at 8-10 hours/week**, alongside your internship and DSA.

If time gets tight, keep this priority order:
1. Phase 0
2. Phase 1
3. Link metadata, note editor, and quick add (Phase 2)
4. Export all (Phase 3)
5. Tests and CI (Phase 5)
6. Showcase (Phase 5)

Cut first: version history, PDF text search, bookmarks import, accessibility pass.

Note: tests and CI come last in this plan, so keep new code small and well-separated to make it easy to test later.

---

## Requirements

**Packages**
- `react-markdown`, `remark-gfm`
- `archiver`
- `pino`
- Vitest or Jest, Supertest
- Playwright

**Accounts**
- Sentry
- UptimeRobot

**Check before starting**
- Cloudinary free-plan limits for raw files (PDF, `.md`) and bandwidth
- Neon storage cap
- Render free-tier cold start behavior

---

## Resume Bullets (use only once true)

- Extended VaultDrive into a knowledge vault with link items, tagging, and in-app markdown rendering, used daily to organize interview-prep resources
- Implemented SSRF-safe link metadata fetching for YouTube and web links
- Added full-text search with Postgres `tsvector` + GIN indexing, reducing search latency from X ms to Y ms
- Built a streaming export-all backup and automated test coverage with a CI pipeline for auth, sharing, and folder-hierarchy logic
