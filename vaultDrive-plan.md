# VaultDrive Study Hub: Complete Plan

Goal: extend VaultDrive from a cloud storage app into a personal interview-prep hub, where PDFs, links, YouTube playlists, and AI-generated `.md` roadmaps live in one place, searchable, tagged, and safe to back up.

Based on the README. Verify field names and middleware against the actual code before implementing.

**Core rules**
- Use the app for your own prep from week one, so features come from real need and resume numbers are true.
- Don't start the next phase until the current one is deployed.
- DSA problems first each day, hub work second.

---

## Phase 0: Foundation (~1 day)

- [ ] Switch from `prisma db push` to `prisma migrate` (required before full-text search, and shows engineering maturity)
- [ ] Add DB indexes on `userId`, `folderId`, `deletedAt`, `name`
- [ ] Check slow queries with `EXPLAIN` and record before/after timings for your resume

---

## Phase 1: Study Hub Core (~1 week)

1. **Link items**
   - Add `FileKind` enum (`FILE`, `LINK`) to `File`, plus `url` and `notes` fields
   - Make Cloudinary fields nullable
   - Add `kind` guards to permanent purge, quota math, batch download, and preview
   - "Add link" modal with URL, title, notes, tags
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

## Phase 2: Prep-Specific Features (~1.5 weeks)

- **YouTube playlist import**
  - Paste a playlist link, fetch videos via YouTube Data API (`playlistItems.list`)
  - Store each video as a child item with a manual "watched" checkbox and a progress bar
  - The API cannot tell what you've watched, so tracking is manual
  - Free quota is about 10,000 units/day, which is plenty
- **Link metadata**
  - YouTube oEmbed for titles and thumbnails; Open Graph tags for other sites
  - **SSRF protection is required:** block private and internal IP ranges, enforce timeouts and size caps, allow only `http` and `https`
- **Roadmap checklists**
  - Turn markdown task lists (`- [ ]`) in your AI-generated plans into trackable items
  - Progress percentage per roadmap
- **Revision reminders**
  - Simple spaced repetition: 1, 3, 7, 14, 30 day intervals
  - Reuse the existing `Notification` model with a new `REVISION_DUE` type
  - Compute "due today" on app open instead of using cron (Render's free tier sleeps, so cron is unreliable)
- **Prep dashboard**: items by topic, revisions due, playlist and roadmap progress, study streak
- **Quick-add / command palette** (`Ctrl+K`): search, add link, new note
- **In-app note editor**: create and edit `.md` notes directly, so AI output can be pasted and saved without leaving the app

---

## Phase 3: Reliability (~1 week)

- **Export all**: stream a zip with `archiver`, including a `links.md` manifest and the folder structure (makes VaultDrive a real backup tool)
- **Import**: bulk-add links from a pasted list or a browser bookmarks HTML file
- **Version history for notes**: keep the last N versions of each `.md` file, with restore
- **Keep-alive and health checks**: `/health` endpoint with a free UptimeRobot ping to avoid Render cold starts
- **PDF text search (optional, hard)**: direct uploads mean the server never holds file bytes, so this needs a background job that fetches the PDF from Cloudinary and extracts text with `pdf-parse`. Do this last, or skip it.

---

## Phase 4: Engineering Polish (~1 week)

- **Playwright end-to-end tests** for the main flows: register, upload, tag, search, share, trash and restore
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
- [ ] README with screenshots or a GIF
- [ ] 2-minute demo video
- [ ] "Why I built this" section
- [ ] Architecture doc covering design decisions
- [ ] Pre-loaded demo account with sample data for recruiters (an empty live app doesn't impress)

---

## Timeline

About **6 weeks at 8-10 hours/week**, alongside your internship and DSA.

If time gets tight, keep this priority order:
1. Phase 0
2. Phase 1
3. Playlist import and revision reminders (Phase 2)
4. Export all (Phase 3)
5. Tests and CI (Phase 5)
6. Showcase (Phase 5)

Cut first: version history, PDF text search, bookmarks import, accessibility pass.

Note: tests and CI come last in this plan, so keep new code small and well-separated now to make it easy to test later.

---

## Requirements

**Packages**
- `react-markdown`, `remark-gfm`
- `archiver`
- `pino`
- Vitest or Jest, Supertest
- Playwright

**Accounts and keys**
- YouTube Data API key (Google Cloud)
- Sentry account
- UptimeRobot account

**Check before starting**
- Cloudinary free-plan limits for raw files (PDF, `.md`) and bandwidth
- Neon storage cap
- Render free-tier cold start behavior

---

## Resume Bullets (use only once true)

- Extended VaultDrive with tagging, link items, and in-app markdown rendering, used daily to manage interview-prep resources
- Implemented SSRF-safe link metadata fetching and spaced-repetition revision reminders
- Added full-text search with Postgres `tsvector` + GIN indexing, reducing search latency from X ms to Y ms
- Built automated test coverage and a CI pipeline for auth, sharing, and folder-hierarchy logic
