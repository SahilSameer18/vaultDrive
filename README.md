# 🛡️ VaultDrive

> A cloud storage web application built with React, Node.js, Express, PostgreSQL (Prisma), and Cloudinary. Includes soft-delete trash recovery with restore fallbacks, JWT authentication with token rotation, server-side search, multi-field sorting, pagination, nested folder trees with cycle guards, public share links, and direct presigned uploads.

[![Live Application](https://img.shields.io/badge/Live--Demo-Vercel-B8935A?style=for-the-badge&logo=vercel&logoColor=14161A)](https://vaultdrive-s.vercel.app)
[![API Backend](https://img.shields.io/badge/API--Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=14161A)](https://vaultdrive-pjca.onrender.com/api/v1)
![Author](https://img.shields.io/badge/Author-Sahil--Sameer-181717?style=for-the-badge&logo=github)
![Security](https://img.shields.io/badge/Security-Google--OAuth--2.0--%7C--JWT-00C853?style=for-the-badge&logo=google)
![Tech Stack](https://img.shields.io/badge/Stack-React--19--|--Node--|--Prisma--7-61DAFB?style=for-the-badge&logo=react&logoColor=14161A)
![Database](https://img.shields.io/badge/Database-Neon--PostgreSQL-4169E1?style=for-the-badge&logo=postgresql)
![Storage](https://img.shields.io/badge/Storage-Cloudinary-3448C5?style=for-the-badge&logo=cloudinary)

---

## 👨‍💻 Developer & Links

- **Developer**: **Sahil Sameer** ([@SahilSameer18](https://github.com/SahilSameer18))
- **Frontend (Live)**: [https://vaultdrive-s.vercel.app](https://vaultdrive-s.vercel.app)
- **Backend API**: [https://vaultdrive-pjca.onrender.com](https://vaultdrive-pjca.onrender.com)

---

## 📐 Architecture

```mermaid
flowchart TD
    %% ─── CLIENT TIER ───
    subgraph Client ["🖥️ CLIENT TIER (React 19 · Vite · Tailwind CSS)"]
        SPA["<b>VaultDrive SPA</b><br/>React 19 · Lazy Routes · Modals"]
        AXIOS["<b>Resilient Network Client</b><br/>Axios Interceptor · 401 Mutex Queue"]
        UPLOADER["<b>Direct Storage Client</b><br/>Chunked Uploads · SHA-256 Signatures"]
    end

    %% ─── API GATEKEEPER TIER ───
    subgraph Server ["⚙️ API & GATEKEEPER TIER (Node.js · Express 5)"]
        SEC["<b>Security & Traffic Control</b><br/>Helmet CSP · CORS · Rate Limiters"]
        AUTH_SVC["<b>Auth & Session Engine</b><br/>Dual JWTs · Indexed Session Lookup · Google OAuth"]
        TREE_SVC["<b>Folder Hierarchy Engine</b><br/>DAG Cycle Guard · O(H) Breadcrumbs"]
        GATEKEEPER["<b>Gatekeeper Streaming Proxy</b><br/>1h Time-Decay JWT · HTTP 206 Byte Ranges"]
        VERIFIER["<b>Zero-Trust Confirm Guard</b><br/>Namespace Isolation · Cloudinary Admin Probe"]
    end

    %% ─── STORAGE & DATA TIER ───
    subgraph DataTier ["🗄️ PERSISTENCE & STORAGE TIER"]
        PRISMA["<b>Prisma 7 ORM</b><br/>ACID Transactions · Connection Pooler"]
        POSTGRES[("<b>Neon PostgreSQL</b><br/>Adjacency Lists · Soft-Deletes · Bcrypt Hashes")]
        CLOUDINARY[("<b>Cloudinary Object Store</b><br/>Global Edge CDN · Raw Assets & Delivery")]
    end

    %% ─── RELATIONSHIPS & FLOWS ───
    SPA --> AXIOS
    SPA --> UPLOADER

    AXIOS -->|HTTPS API Requests| SEC
    SEC --> AUTH_SVC
    SEC --> TREE_SVC
    SEC --> GATEKEEPER
    SEC --> VERIFIER

    UPLOADER -.->|Direct Binary Upload · Bypasses API Upload Buffer| CLOUDINARY
    VERIFIER -->|Verify Real File Bytes| CLOUDINARY

    AUTH_SVC --> PRISMA
    TREE_SVC --> PRISMA
    VERIFIER --> PRISMA
    GATEKEEPER -->|Live Access Check| PRISMA
    GATEKEEPER -.->|Secure Pipe Stream| CLOUDINARY

    PRISMA --> POSTGRES

    %% ─── STYLING & PALETTE ───
    classDef clientStyle fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#F8FAFC,rx:8px,ry:8px;
    classDef serverStyle fill:#022C22,stroke:#10B981,stroke-width:2px,color:#F8FAFC,rx:8px,ry:8px;
    classDef securityStyle fill:#2A0A18,stroke:#F43F5E,stroke-width:2px,color:#F8FAFC,rx:8px,ry:8px;
    classDef storageStyle fill:#1C1917,stroke:#D97706,stroke-width:2px,color:#F8FAFC,rx:8px,ry:8px;
    classDef dbStyle fill:#1E1B4B,stroke:#6366F1,stroke-width:2px,color:#F8FAFC,rx:8px,ry:8px;

    class SPA,AXIOS,UPLOADER clientStyle;
    class AUTH_SVC,TREE_SVC,VERIFIER serverStyle;
    class SEC,GATEKEEPER securityStyle;
    class CLOUDINARY storageStyle;
    class PRISMA,POSTGRES dbStyle;
```

---

## ✨ Features

### Public workspace preview

The landing page introduces VaultDrive with a pearl and charcoal layout, self-hosted Manrope and responsive folder artwork. Visitors can filter example folders, inspect sample files, compare sharing options and try a restore example before registering. These demonstrations run locally and never upload files or change account data. Signed-in visitors can open My files directly. Keyboard navigation and reduced-motion alternatives are supported.

Public share links open a matching file page with an inline preview, full preview and download without sign-in. Text previews are limited to 10 KB and rendered as text; unsupported formats offer download. Loading failures can be retried, and revoked links show an unavailable state. Terms and Privacy use readable layouts with section navigation; missing pages provide a clear route home.

### 🗑️ Soft Delete & Trash Recovery
- **Recursive Soft Delete**: Deleting a folder marks its active descendants in one transaction with a shared deletion batch. Items already in Trash keep their original deletion history.
- **Hierarchical View**: The `/trash` route lists top-level trashed items. Nested files and subfolders remain grouped inside their parent folder card.
- **Folder Inspection**: Trashed folders can be opened in read-only mode to view contents.
- **Smart Restore**: Restoring a folder restores items from the same deletion batch; independently trashed items stay in Trash. Files and folders whose parent is missing or trashed return to **Root (`/dashboard`)**.
- **Permanent Purge**: Single-item deletion and "Empty Trash" use three storage deletion workers. Only successfully deleted assets lose their database records and quota charge. Failed items remain visible for retry; items whose permanent deletion has started cannot be restored.

### 🔍 Server-Side Search & Multi-Field Sorting
- **PostgreSQL Search**: Case-insensitive text search using Prisma `contains` (`mode: "insensitive"`).
- **6 Sorting Modes**: Database-level sorting by `createdAt` (Newest/Oldest), `name` (A–Z / Z–A), and `size` (Largest/Smallest).
- **Reliable Results**: Obsolete navigation and search requests are cancelled or ignored. Failed requests show an error and retry action instead of an empty vault. Selection is cleared when the displayed results, page, or sort order changes.
- **Global Search**: Search queries apply across the entire vault regardless of directory depth.

### Favourites and file filters

Star your own files and folders to keep them in `/favourites` across devices.
Removing a favourite does not delete it or change who can access it. Trash hides
favourites until restoration; permanent deletion removes them. Files and folders
have separate counts and pagination in this view.

File filters support type, upload date, size and sharing status. The server applies
filters before counting and paging; search and filters work together. Public links
and account shares are independent: a file can match either access filter, while
Private means neither is enabled. Size ranges use binary units (MiB). Folder lists
follow search and favourite scope; file type/date/size/access filters do not hide folders.

### 📄 Server-Side Pagination
- **Database Pagination**: Uses `skip` and `take` query parameters, returning pagination envelopes (`page`, `limit`, `totalCount`, `totalPages`).
- **Page Consistency**: Changing page size or sorting returns to page one. Refreshing after deletion moves an out-of-range page to the last available page; the page-size control stays available for single-page results.
- **UI Controls**: Items-per-page selector (`10`, `20`, `50`, `100`), page navigation buttons, and a page-size selector that remains available when results fit on one page.

### Workspace Management

- **Sharing**: Manage public links and account access independently. Shared with me provides preview and download; Shared by me provides access management. Recent uploads lists your newest uploads across folders.
- **Trash**: Browse deleted folders, restore items, or confirm permanent deletion. Failed storage cleanup stays visible and can be retried; items awaiting deletion cannot be restored.
- **Storage**: See retained files, Trash, upload reservations and profile assets against your quota. View large files searches across your vault; incomplete usage breakdowns are labelled.
- **Account settings**: Update your username, upload or remove an avatar, and change or set a password. Notifications support unread states, retry and mark-as-read controls.

### 🔐 Authentication & Session Management
- **Responsive Sign-in and Registration**: Shared pearl forms and charcoal artwork, clear field placeholders, password visibility, inline validation and distinct connection errors. Forms support autofill/password managers; registration accepts an optional `?email=` prefill. Google uses its official outlined button when configured.
- **Dual-Token System with Indexed Lookup**: 15-minute access tokens and 7-day refresh tokens delivered through HttpOnly cookies. PostgreSQL stores a SHA-256 hash of each complete refresh token; legacy bcrypt hashes upgrade on rotation.
- **Indexed Token Resolution**: JWT payload embeds a unique `tokenId`, enabling direct primary-key database lookups on `/auth/refresh` and `/auth/logout` to avoid scanning every active session.
- **Google OAuth 2.0**: ID token verification via `google-auth-library` with relational `OAuthAccount` schema. Matching emails are never automatically merged into an existing account.
- **Token Rotation**: Refresh rotation is atomic. The Axios interceptor queues concurrent requests, coordinates browser tabs with Web Locks where available, and clears authentication state when refresh returns `401`. Tokens are not returned in refresh JSON.
- **Rate Limiting**: Auth endpoints limited to 10 requests per 15 minutes; global API limited to 500 requests per 15 minutes.

### 📁 Folder & Workspace Navigation
- **Collapsible Desktop Sidebar (`Ctrl + B`)**: Dual-mode navigation allowing users to toggle between full labelled view (`232px`) and compact icon-only mode (`72px`) with persistent `localStorage` memory and `Ctrl+B` keyboard shortcut.
- **Directory Tree**: Sidebar directory navigation with expandable nodes, active state tracking, and branch lines.
- **Nested Hierarchy**: Support for arbitrary folder nesting with breadcrumb navigation.
- **Single-Query Breadcrumbs**: Breadcrumb paths built from a single indexed database query and in-memory map.
- **Cycle Prevention**: Ancestor check prevents moving a folder into one of its own descendants.
- **Mobile-First Touch Ergonomics**: Touch opening, an accessible item menu, visible selection controls and long-press selection on phones.

### ⚡ Upload Pipeline & Multi-File Batching
- **Direct Signed Uploads**: Browser-to-Cloudinary uploads using SHA-256 signatures (`sign-upload` → Cloudinary → `confirm-upload`), authenticated asset delivery, and overwrite protection.
- **Idempotent Confirmation**: Pending uploads are consumed transactionally, and repeated confirmations return the existing file.
- **Verified Server Confirmation**: Requires an unconsumed pending upload in the user's namespace and matching authenticated storage metadata. Provider failures are retryable errors. Expired unconfirmed assets are reconciled separately; existing registered assets are never deleted by confirmation retries.
- **Persistent Upload Queue**: One account-bound queue admits up to 10 unfinished files, with two global transfer workers and a 100 MiB limit per file. Chooser and whole-page drops use the same queue; each file keeps its destination when you navigate.
- **Upload Panel**: Minimize/reopen without cancelling. Cancel, retry, remove tracking and clear finished items explicitly. Progress measures actual transferred bytes; Saved appears only after server confirmation. A lost confirmation response can be checked again without sending another copy of the file.
- **Session Boundaries**: Uploads continue across internal page changes, including the landing page. Refreshing or closing the tab loses the queue; the browser may warn while work is unfinished. Sign-out asks whether to stay or stop uploads. Session expiry clears the queue immediately. Cancelled uploads may still consume reserved quota until reconciliation.
- **Multi-Item Selection & Floating Batch Action Bar**: Checkbox selection on both files and folders across Grid and List views with selected-state indicators, dynamic total byte count calculations, and keyboard shortcuts (`Ctrl+A` / `Cmd+A` to Select All, `Esc` to Deselect).
- **1-Click Batch Operations**:
  - 🗑️ **Atomic Batch Move-to-Trash**: Moves multiple selected files, folders, and recursive descendant subtrees to Trash in a single database transaction (`POST /api/v1/files/batch-trash`).
  - 📥 **Sequential Batch Download**: Checks and starts selected downloads one at a time, then lets the browser stream attachment bytes without buffering complete files in application memory. Browser settings control simultaneous transfers and multiple-download prompts.
- **Chunked Uploads**: Slices files ≥10MB into chunks with exponential backoff retries.
- **Storage Usage Checks**: A per-user database lock serializes reservations and confirmation against the 1 GiB quota. Usage includes active files, Trash, tracked avatars, pending uploads, and deferred avatar cleanup. File uploads require a declared size of at most 100 MiB; confirmation verifies actual bytes against both the reservation and the limit. Up to 20 unconfirmed uploads may be outstanding.
- **Visibility Toggle**: Switches files between `PRIVATE` and `PUBLIC`.
- **Drag-and-Drop**: Whole-page drag-and-drop overlay with batch file detection. Open dialogs own their drop interactions; modal drops never start a second background upload. Batch cancellation completes once all active workers settle, including confirmations that finish during cancellation.

### 🔔 Sharing & Permissions Management
- **Authorized File Delivery**: Owner and recipient API responses use 15-minute file tickets instead of raw storage URLs. Each content request rechecks current permissions and the issuing session.
- **Zero-Leak Gatekeeper Streaming Proxy (`/share/:shareToken/content`)**: Public share links never expose raw Cloudinary URLs to the client. Previews and downloads stream server-side through a single gatekeeper checkpoint with short-lived (1-hour), file-scoped JWT access tickets (`?access=<jwt>`), isolated secret verification (`SHARE_ACCESS_TOKEN_SECRET`), live `Content-Length` headers, and `Cache-Control: no-store`.
- **Bounded Streaming**: Storage requests abort on client disconnect or 30 seconds without upstream activity. Single byte ranges are validated; unsatisfiable ranges return `416`.
- **RFC 5987 / RFC 6266 Headers**: Dual ASCII & UTF-8 filename encoding with conditional `Content-Disposition: attachment` when `?action=download` is passed.
- **HEAD-Probe Token Auto-Recovery**: Client-side media players transparently probe 401/403 expirations via `HEAD` requests and silently re-mint fresh access tickets without disrupting viewing.
- **"Shared with Me" Dashboard (`/shared`)**: Dedicated view for all files shared with the user by other VaultDrive accounts.
- **"Shared by Me" Dashboard (`/shared-by-me`)**: Dedicated management dashboard for all files shared outward by the user—featuring `PUBLIC LINK` badges (with 1-click **Copy Link**) and `SHARED WITH N USERS` badges with quick access to permissions, preview, and access revocation.
- **Public Share Links**: 64-character hex share tokens for unauthenticated access at `/share/:shareToken`.
- **User-to-User Sharing**: Share files directly with registered users by username or email.
- **Access Guards**: Public links and shared-with-me access are suspended while a file is in Trash.
- **Notifications**: Alerts for `FILE_SHARED`, `ACCESS_REVOKED`, and `STORAGE_WARNING` (at 80% quota usage).

### 🧹 Automatic Token Lifecycle & Database Cleanup
- **Render-Optimized Startup Sweeper**: Automatically executes global expired refresh token cleanup on server boot, handling Render Free Tier sleep/wake cycles with 0 manual intervention.
- **Continuous 24-Hour Schedule**: Scheduled maintenance interval for active server sessions.
- **In-Session Pruning**: Authenticating sessions (login, register, Google OAuth, token refresh) prune stale tokens for that user before generating new tokens.

### 🧹 Upload and Avatar Cleanup
- Cancelled and expired uploads keep their quota reservation until their assets are reconciled. `npm run uploads:reconcile` previews expired uploads; `npm run uploads:reconcile -- --apply` removes them and retries queued avatar deletions. Run this periodically in your deployment.
- Avatar cleanup also runs after avatar replacement or removal. Provider failures leave durable records for the next retry.

### 👁️ Inline Multi-Format Media & Document Previews
- **Rich In-Browser Media Previews**: React portal overlays for Images (`.png`, `.jpg`, `.webp`, `.svg`, `.gif`), HTML5 Videos (`.mp4`, `.webm`, `.mov`), and Audio (`.mp3`, `.wav`, `.ogg`).
- **Document Access**: Embedded PDF previews and downloads for Office documents. Document URLs are not automatically sent to external viewer services.
- **Bounded Text Previews**: Text reads stop at 10 KB and cancel the remaining response. Closing a preview cancels its request; preview and download attempts can refresh an expired file ticket once.
- **Dark Code & Text Reader**: Syntax-friendly preview for code and text files (`.js`, `.jsx`, `.ts`, `.tsx`, `.html`, `.css`, `.json`, `.txt`, `.md`, `.py`, `.java`).

### 🏷️ File Renaming with Extension Protection
- **Extension Isolation**: Dedicated renaming interface splits filename into editable base name and locked extension badge, preventing accidental corruption of file type associations upon download.
- **In-Place Reactivity**: State updates in-place across directory trees without requiring full page refetches.

### 👤 Account Profile & Security Management
- **Custom Profile Pictures & Avatars**: Upload custom avatar images (`.png`, `.jpg`, `.webp` up to 5MB) directly to Cloudinary from `/profile` (`PATCH /api/v1/auth/avatar`), sync Google profile photos automatically for OAuth users, or revert to initial letter monograms anytime.
- **Server-Side Avatar Guards**: Backend validates `mimeType` against strict static image formats (`image/jpeg`, `image/png`, `image/webp`), verifies provider identity, format, ownership, and bytes against a pending avatar reservation, caps uploads at 5 MiB, and rate limits avatar changes to **4 uploads per 1 hour**. Replaced avatars enter a durable cleanup queue; their bytes remain charged until deletion succeeds.
- **Global `<UserAvatar />` Component**: Reusable circular avatar with automatic fallback to gold-accent monogram badges if an image fails to load.
- **Profile Updates**: Direct username modification (`PATCH /api/v1/auth/profile`) with real-time uniqueness validation.
- **Dual-Mode Password Security**: Google OAuth users can set a password to enable hybrid (Google + Email/Password) login. Existing password users must verify their current password via bcrypt before updating (`PATCH /api/v1/auth/change-password`).
- **Session Revocation**: Changing or setting a password preserves the current browser session and revokes other sessions. Access tokens and private file tickets from revoked sessions fail on subsequent requests.

### 📊 Storage & Analytics Dashboard
- **Visual Analytics Page (`/storage`)**: Category highlight cards (Documents, Images, Media, Other Files), circular SVG donut ring chart, and free space indicators.
- **High-Performance SQL Aggregation**: Dedicated `GET /api/v1/files/storage-stats` calculates quota and category breakdown directly inside PostgreSQL via raw SQL `GROUP BY` aggregations, replacing in-memory file loops.
- **Smooth Skeleton Loader**: Tailored `<StorageSkeleton />` matching page geometry to eliminate layout shifts on initial data load.

### Interface foundations

Shared controls use self-hosted Manrope, pill-shaped buttons, readable validation,
keyboard-friendly menus/dialogs, and reduced-motion support. The mixed appearance
pairs pearl surfaces with charcoal workspace surfaces; there is no theme switch.
Loading and notification components provide concise status messages without a timed intro.

Navigation uses brief content transitions and a moving desktop navigation indicator.
The landing page adds a staged headline entrance, section navigation and interactive
workspace demonstrations. Keyboard navigation stays immediate, and reduced-motion
preferences disable decorative movement. File filters, sorting and page size use
custom dropdowns with keyboard navigation, selected states and viewport-aware placement.

The file workspace uses a light header and curved sidebar, pastel folders, and a
charcoal file list/grid with a details panel. The sidebar can collapse on desktop;
smaller screens use a labelled navigation drawer. List/grid preference is saved
in the current browser.

On desktop, click a folder once to open it; choose Details in its item menu to
inspect it. Click a file once to inspect it; double-click, press Enter, or choose
Open to preview it. On touch screens, tap to open and use the item menu for
Details. Use Select items, a checkbox, Space, or a touch long-press for batch
selection. Supported files open in the built-in preview; other formats offer a
download. Deep folder paths keep earlier folders available in a breadcrumb menu.

Page changes retain the workspace shell while content loads. Skeletons and
preview placeholders follow the surrounding surface, with static alternatives
for reduced motion and forced colors. Failed reads provide recovery instead of
continuing to show a loading animation.

For frontend development, run the client with `npm run dev` and open `/__design`
to inspect the component gallery. It uses sample interactions without an API or
account and is excluded from production builds. Font files and their SIL
OFL licence are included in `client/public/fonts/`.

### 📜 Landing Page & Policy Pages
- **Decoupled Architecture**: Landing page modularized into 6 focused subcomponents (`LandingNavbar`, `HeroSection`, `CoreBenefits`, `ComparisonMatrix`, `FaqSection`, `LandingFooter`).
- **Policy Pages**: **Terms of Service** (`/terms`) and **Privacy Policy** (`/privacy`) linked from registration and the site footer.
- **Route Navigation Helper**: `ScrollToTop` ensures instant top-of-page rendering when navigating between marketing, legal, and application pages.

### 🌐 SEO, PWA & Search Privacy
- **Search Metadata**: Open Graph, Twitter Cards, and Schema.org `SoftwareApplication` structured JSON-LD for rich social share previews.
- **Search Bot Privacy (`robots.txt`)**: Allows search engines to index public landing pages while explicitly blocking crawlers from private user vaults, folders, and shared file tokens.
- **PWA Mobile Manifest**: Supports standalone mobile installation with custom golden vault brand favicon and dark `#14161A` theme.

---

## ⌨️ Keyboard and Accessibility

- Dialogs announce their purpose, contain keyboard focus, close with Escape, and restore focus to the opener. Background controls are inert while a dialog is open.
- File cards support Enter to open and Space to select. Popover menus support arrow keys and Escape; selection and privacy controls expose their state.
- Form labels are associated with inputs, errors and notifications are announced, and failed data loads provide retry actions. Desktop and mobile layouts mount only the active sidebar.

---

## 🛡️ Security Implementation

| Layer | Implementation Details |
| :--- | :--- |
| **HTTP Headers** | `helmet()` with tailored CSP whitelisting `self`, `*.cloudinary.com` (for direct uploads, avatars & authenticated in-vault media), `*.googleusercontent.com` (Google avatars), and `docs.google.com` (Office docs viewer). HSTS enabled in production. |
| **Authentication** | Dual-token JWT with full-token SHA-256 refresh hashes. Tokens use HttpOnly cookies and are omitted from refresh JSON. |
| **Token Lifecycle Cleanup** | Global expired token sweep on server boot (for Render sleep cycles), continuous 24h interval, and per-user stale token purge on session auth. |
| **Session Invalidation**| Password changes preserve the current session and revoke other sessions. Authenticated API requests and private file tickets check session state. |
| **Trash Access Guard** | Public share links, shared-with-me, and permanent delete endpoints return `404` for non-trashed or unauthorized assets. |
| **Input Sanitization** | `sanitizeFilename()` strips path traversal and invalid characters before upload. |
| **Payload Validation** | Zod validates bodies, path IDs, and list queries. File lists allow up to 100 items per page; batch trash accepts at most 100 selected IDs. Parsed query data is stored separately for Express 5 compatibility. |
| **Access Control (IDOR)** | `file.userId === req.user.id` verified on mutating operations. |
| **Sharing Authorization** | Three-tier check: owner → public (`isPublic`) → shared (`SharedFile` record). |
| **Cycle Guard** | Iterative traversal blocks circular folder moves. |
| **Rate Limiting** | Auth routes: 10 req/15min · Global API: 500 req/15min via `express-rate-limit`. |
| **File Delivery** | Scoped tickets, live permission checks, authenticated storage, attachment-only active content, nosniff, and sandbox CSP. |
| **CSRF Defense** | Exact Origin validation for browser mutations; originless cookie requests are rejected. Non-browser bearer clients may omit Origin. |
| **Cookies** | `httpOnly: true`, `secure: true`, `sameSite: none` for cross-domain auth. |

---

## 🏗️ Engineering Decisions

| Area | Choice | Reason |
| :--- | :--- | :--- |
| **Trash Handling** | Soft delete via `deletedAt` timestamp | Prevents accidental data loss and keeps trashed items grouped |
| **Restore Fallback** | Re-parent to root if parent folder is missing | Prevents orphaned references to deleted directories |
| **Refresh Tokens** | SHA-256 hash in database with embedded `tokenId` | Database breach does not expose usable refresh tokens; direct indexed lookup avoids scanning all session hashes |
| **401 Handling** | Queue-based Axios interceptor and cross-tab Web Locks | Coordinates refresh attempts and handles expired sessions without leaving stale signed-in UI |
| **Upload Pipeline** | Direct signed uploads to Cloudinary | Transfers file bytes directly from the browser and supports chunked uploads |
| **Upload Verification** | Fail-closed Cloudinary Admin API query | Confirms asset identity and provider metadata before persistence |
| **Search & Sort** | PostgreSQL indexes and query parameters | Offloads sorting and filtering from browser runtime |
| **Breadcrumbs** | Single query with in-memory map | Eliminates sequential N+1 queries per folder level ($O(H)$ resolution) |

---

## 🛠️ Technology Stack

| Component | Tech |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM v7, Axios, Tailwind CSS v4 |
| **Backend** | Node.js, Express v5, Helmet, express-rate-limit |
| **ORM** | Prisma 7 + `@prisma/adapter-neon` |
| **Database** | Neon PostgreSQL |
| **Storage** | Cloudinary SDK |
| **Auth** | JSON Web Token, BcryptJS, Google Auth Library |
| **Validation** | Zod v4 |

---

## 🚀 Local Setup

### Prerequisites
- Node.js v24+ (development verified with Node.js 24.21.0)
- Neon PostgreSQL database
- Cloudinary account

### 1. Clone & Install

```bash
git clone https://github.com/SahilSameer18/vaultDrive.git
cd vaultDrive

# Install dependencies
cd server && npm ci
cd ../client && npm ci
```

### 2. Environment Variables

**`server/.env`**:
```env
PORT=3000
NODE_ENV=development

DATABASE_URL="postgresql://user:pass@ep-pooler.region.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://user:pass@ep-direct.region.aws.neon.tech/neondb?sslmode=require"

ACCESS_TOKEN_SECRET="your-access-token-secret"
REFRESH_TOKEN_SECRET="your-refresh-token-secret"
SHARE_ACCESS_TOKEN_SECRET="your-share-access-token-secret"
ACCESS_TOKEN_EXPIRY="15m"
REFRESH_TOKEN_EXPIRY="7d"

CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"

CLIENT_URL="http://localhost:5173"
PUBLIC_API_URL="http://localhost:3000"
GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
```

**`client/.env`**:
```env
VITE_API_URL="http://localhost:3000/api/v1"
VITE_GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
```

You can put local frontend overrides in the ignored `client/.env.local`. Use the same public Google client ID as the backend and configure its authorized browser origin in Google Cloud. Restart Vite after changing environment values. If the Google client ID is missing or invalid, email sign-in remains available and the Google button is hidden. Never put a Google client secret in frontend environment variables.

### 3. Database Migration

```bash
cd server
npx prisma migrate deploy
npx prisma generate
```

The favourites feature requires migration `20261204000100_favourites`. Apply the
committed migrations to the intended development database before running the
updated backend, and include that migration in any later deployment rollout.
Existing files and folders default to not favourited. Prisma client generation
alone does not apply the migration to a database.


### 4. Run Development Servers

**Server**:
```bash
cd server && npm run dev
```

**Client**:
```bash
cd client && npm run dev
```

Open `http://localhost:5173` in your browser.

For existing installations, see the [deployment guide](server/PHASE_ONE_ROLLOUT.md)
for migration history, storage conversion, and CDN invalidation instructions. The
[storage and session deployment guide](server/STORAGE_AND_SESSIONS_ROLLOUT.md) covers
quota reservations, avatar cleanup, and session compatibility.

### 5. Development Checks

```bash
cd server
npm test
npx prisma validate
cd ../client
npm test
npm run lint
npm run build
```

Server development uses `node --watch`; no nodemon installation is needed.
Server tests use Node's built-in test runner, PGlite migration checks, and an isolated PostgreSQL 17 process for real Prisma transactions and query plans. They create and remove temporary test data and never use your configured Neon database.
Client tests use Node's test runner, jsdom, and Vite module loading to exercise React hooks, dialogs, uploads, and content delivery helpers.

---

## Deployment and Operations

- **Server startup:** required settings are validated before the API accepts traffic. Production requires HTTPS client/API origins and three distinct JWT secrets of at least 32 characters. DNS uses the host configuration.
- **Health checks:** `GET /health/live` reports process liveness; `GET /health/ready` verifies database access with a bounded probe and returns `503` during shutdown or database failure. These probes are independent of API traffic limits.
- **Shutdown:** `SIGTERM` and `SIGINT` stop accepting requests, allow active HTTP requests up to 10 seconds to finish, stop scheduled cleanup, and disconnect the database pool. Database queries have a five-second timeout.
- **Vercel frontend:** set the project root to `client`, supply an HTTPS `VITE_API_URL` ending in `/api/v1`, and use the committed build settings. `npm run build:vercel` produces static output with security headers derived from the configured API origin, including image, media, frame, and API access. It uses the [Vercel Build Output API](https://vercel.com/docs/build-output-api).
- **Google OAuth:** use matching backend/frontend client IDs, configure the frontend origin in the Google client settings, and keep OAuth secrets out of client environment variables.
- **Continuous checks:** `.github/workflows/checks.yml` runs tests, lint, production build, Prisma checks, dependency audits, and Chromium desktop/mobile journeys on pushes and pull requests. The workflow retains browser traces only when a check fails.

For installation, migration order, reconciliation, hosting configuration, and smoke checks, see the [deployment guide](docs/DEPLOYMENT.md).

### Browser Regression Checks

```bash
cd client
npx playwright install chromium
# Set VITE_API_URL=http://localhost:3001/api/v1 in this shell, then:
npm run build
npm run test:e2e
```

Browser tests run the built frontend and actual API against a disposable PostgreSQL database. Storage and Google requests use test substitutes. They cover registration, uploads, search, previews, sharing/revocation, trash/restore, folder navigation, dialog accessibility, and viewport bounds. They do not require production credentials. Multiple browser downloads remain subject to the browser's transfer policy.

---

## 📡 API Reference

### Authentication

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register new account |
| `POST` | `/api/v1/auth/login` | Public | Login with email/username + password |
| `POST` | `/api/v1/auth/google` | Public | Authenticate Google OAuth ID Token |
| `POST` | `/api/v1/auth/refresh` | Public | Rotate refresh token, issue access token |
| `POST` | `/api/v1/auth/logout` | 🔒 Protected | Revoke token and clear cookies |
| `GET` | `/api/v1/auth/me` | 🔒 Protected | Get current user profile |
| `PATCH` | `/api/v1/auth/profile` | 🔒 Protected | Update profile username |
| `PATCH` | `/api/v1/auth/avatar` | 🔒 Protected | Confirm verified avatar (`{ publicId, resourceType: "image" }`) or remove (`{ avatarUrl: null }`) |
| `PATCH` | `/api/v1/auth/change-password` | 🔒 Protected | Set or change password with verification |

### Folders

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/folders` | 🔒 Protected | List active folders (`?parentId=root` for root) |
| `GET` | `/api/v1/folders/:id` | 🔒 Protected | Get folder details, subfolders, and breadcrumbs |
| `POST` | `/api/v1/folders` | 🔒 Protected | Create folder (`{ name, parentId? }`) |
| `PATCH` | `/api/v1/folders/:id` | 🔒 Protected | Rename or move folder |
| `DELETE` | `/api/v1/folders/:id` | 🔒 Protected | Move folder and contents to Trash |

### Files

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/files` | 🔒 Protected | List files (`?folderId`, `?search`, `?sortBy`, `?sortOrder`, `?page`, `?limit`) |
| `GET` | `/api/v1/files/storage-stats` | 🔒 Protected | Get aggregated storage quota and category breakdown from database |
| `POST` | `/api/v1/files/sign-upload` | 🔒 Protected | Reserve bytes and request signed upload parameters (`filename`, `mimeType`, `size`, optional `folderId`, `purpose: "file"` or `"avatar"`) |
| `POST` | `/api/v1/files/confirm-upload` | 🔒 Protected | Confirm upload and save file metadata |
| `GET` | `/api/v1/files/:id` | 🔒 Protected | Get file by ID |
| `GET` / `HEAD` | `/api/v1/files/:id/content` | Scoped file ticket | Recheck live owner/recipient/public access and stream protected content |
| `PATCH` | `/api/v1/files/:id` | 🔒 Protected | Rename file or update properties |
| `DELETE` | `/api/v1/files/:id` | 🔒 Protected | Move file to Trash |
| `POST` | `/api/v1/files/batch-trash` | 🔒 Protected | Atomic batch move of multiple files and folders to Trash |
| `GET` | `/api/v1/files/shared-with-me` | 🔒 Protected | List files shared with current user |
| `GET` | `/api/v1/files/shared-by-me` | 🔒 Protected | List files shared outward by current user (public or with specific users) |
| `GET` | `/api/v1/files/share/:shareToken` | Public | Access file metadata via public share token (zero CDN URL leak) |
| `GET` | `/api/v1/files/share/:shareToken/content` | Public | Stream secure file bytes / download via Gatekeeper (`?access=<jwt>`, `?action=download`) |
| `POST` | `/api/v1/files/:id/share-link` | 🔒 Protected | Generate public share link |
| `DELETE` | `/api/v1/files/:id/share-link` | 🔒 Protected | Revoke public share link |
| `GET` | `/api/v1/files/:id/share-user` | 🔒 Protected | List users with explicit access |
| `POST` | `/api/v1/files/:id/share-user` | 🔒 Protected | Share file with user |
| `DELETE` | `/api/v1/files/:id/share-user/:targetUserId` | 🔒 Protected | Revoke user access |

Favourites use `PATCH /api/v1/files/:id/favourite` and
`PATCH /api/v1/folders/:id/favourite`, each with an explicit boolean
`{ "isFavourite": true }` (or `false`). Only the active item's owner can change it.

`GET /api/v1/files` accepts `favourite=true|false`, `type` (one category or a
comma-separated list: image/video/audio/pdf/document/archive/other), ISO
`dateFrom` (inclusive) / `dateTo` (exclusive), byte `minSize` / `maxSize`
(inclusive), and `sharing=private|public|shared`, alongside existing search,
sort and pagination parameters. `GET /api/v1/folders?favourite=true` accepts
server-side search and its own page/limit. Ordinary folder-tree queries retain
their existing scope.

### Trash & Recovery

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/trash` | 🔒 Protected | List top-level trashed items and stats |
| `GET` | `/api/v1/trash/folder/:id` | 🔒 Protected | Inspect trashed folder contents |
| `PATCH` | `/api/v1/trash/:id/restore` | 🔒 Protected | Restore item with parent fallback |
| `DELETE` | `/api/v1/trash/:id` | 🔒 Protected | Permanently delete item |
| `DELETE` | `/api/v1/trash/empty` | 🔒 Protected | Empty trash; provider failures return `503` with partial results for retry |

### Notifications

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | 🔒 Protected | Get user notifications and unread count |
| `PATCH` | `/api/v1/notifications/read-all` | 🔒 Protected | Mark all notifications as read |
| `PATCH` | `/api/v1/notifications/:id/read` | 🔒 Protected | Mark single notification as read |
| `DELETE` | `/api/v1/notifications/:id` | 🔒 Protected | Delete notification record |

---

## 🗄️ Database Schema

```
User
 ├── files[]          (one-to-many, active & trashed)
 ├── folders[]        (one-to-many, active & trashed)
 ├── sharedFiles[]    (files shared with this user)
 ├── notifications[]  (recipient notifications)
 ├── refreshTokens[]  (full-token SHA-256 hashes, multi-device)
 ├── pendingUploads[] (reserved bytes and upload purpose)
 ├── assetDeletions[] (durable avatar cleanup queue)
 └── oauthAccounts[]  (multi-provider OAuth bindings)

OAuthAccount
 └── user             (linked user account)

File
 ├── user             (owner)
 ├── folder?          (optional parent — null = root)
 ├── isFavourite     (owner preference, defaults to false)
 ├── sharedWith[]     (SharedFile records)
 └── deletedAt?       (soft-delete timestamp — null = active, timestamp = in Trash)

Folder
 ├── isFavourite     (owner preference, defaults to false)
 ├── user             (owner)
 ├── parent?          (self-referential — null = root)
 ├── children[]       (nested subfolders)
 └── deletedAt?       (soft-delete timestamp — null = active, timestamp = in Trash)

SharedFile
 ├── file             (what is shared)
 └── user             (who it's shared with)

Notification
 ├── user             (recipient)
 └── actor?           (sender/triggering user)
```

---

## 📜 License & Copyright

Designed and engineered by **Sahil Sameer** ([@SahilSameer18](https://github.com/SahilSameer18)).
