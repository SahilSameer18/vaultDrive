# VaultDrive — Technical Interview Mastery & System Design Guide

> **Author / Project:** VaultDrive (Cloud Storage and File Sharing Project)
> **Target Audience:** Project interviews, from basic questions to deeper follow-up questions.
> **Writing style:** Written in **clear, simple English** with everyday analogies so you can easily understand, remember, and confidently speak it out loud during interviews. Each answer explains what the project does, why it does it, what can go wrong, and what could be improved. You do not need to memorize fancy words.

---


## How to use this guide

This is your full project interview guide. Read the basic story first, then the
code flows, then the questions. The later questions help you handle follow-ups.
You can study from this file without opening the other documentation. Source
links are there when you want to check the code yourself.

For each topic, practise this order:

1. **What:** explain the feature in one sentence.
2. **How:** walk through one real request from the browser to the database.
3. **Why:** explain why you chose this approach.
4. **What if:** explain a failure, a trade-off, or a limit.
5. **Proof:** explain how you checked the behavior.

**Important:** “We have built this” and “I would build this next” are different
answers. This guide marks the difference. Do not claim production traffic,
performance numbers, or features that have not been measured or built.

**Your 30-second project introduction:**
> “VaultDrive lets users upload files, arrange them in folders, share them, and
> recover them from Trash. I used React for the browser, Express for the API,
> PostgreSQL with Prisma for records, and Cloudinary for file storage. The browser
> uploads files directly to storage. My API checks ownership, storage space, and
> access before accepting or serving a file. I also worked on failures, concurrent
> requests, automated tests, and deployment checks.”

**Your two-minute version:**
> “The main challenge was making several systems agree. A file upload can succeed
> in storage while the database request fails. Two uploads can start at the same
> time and try to use the same free space. A file may still have an old sharing
> link after the owner removes access. I handled these cases with upload
> reservations, database locks, provider checks, retry-safe confirmation, live
> access checks, and cleanup records. On the frontend, I handled stale requests,
> loading and error states, cancellation, keyboard use, and page changes. I tested
> the important flows with unit tests, a real temporary PostgreSQL database, and
> desktop/mobile browser tests. I would still check real hosting, cookies, Google
> login, and storage settings before calling a live deployment verified.”

## 📑 Table of Contents

1. [Module 1: The Core Mental Model (The Big Picture in Plain English)](#module-1-the-core-mental-model-the-big-picture-in-plain-english)
2. [Module 2: High-Level System Architecture & Flow](#module-2-high-level-system-architecture--flow)
3. [Module 3: Database Design and Rules (Prisma & PostgreSQL)](#module-3-database-design-and-rules-prisma--postgresql)
4. [Module 4: Deep Dive into the 6 Core Engineering Algorithms](#module-4-deep-dive-into-the-6-core-engineering-algorithms)
   - [4.1 Nested Folders & The Graph Cycle Guard](#41-nested-folders--the-graph-cycle-guard)
   - [4.2 High-Speed Breadcrumbs ($O(H)$ In-Memory Tree Walk)](#42-high-speed-breadcrumbs-oh-in-memory-tree-walk)
   - [4.3 Direct Uploads with Server Permission](#43-direct-uploads-with-server-permission)
   - [4.4 Checking Access Before Sending File Content](#44-checking-access-before-sending-file-content)
   - [4.5 Smart Root Re-Parenting on Trash Restore](#45-smart-root-re-parenting-on-trash-restore)
   - [4.6 Handling Several Expired Requests Together](#46-handling-several-expired-requests-together)
5. [Module 5: The "Why X Instead of Y?" Trade-Offs Matrix](#module-5-the-why-x-instead-of-y-trade-offs-matrix)
6. [Module 6: Security, Login, and Keeping Users Separate](#module-6-security-login-and-keeping-users-separate)
7. [Module 7: Future Improvements and Scaling Choices](#module-7-future-improvements-and-scaling-choices)
   - [7.1 Cleaning Up Unfinished Uploads (Current Design and Next Steps)](#71-cleaning-up-unfinished-uploads-current-design-and-next-steps)
   - [7.2 Content-Addressable Storage & Deduplication (V2 Architecture)](#72-content-addressable-storage--deduplication-v2-architecture)
   - [7.3 Automated 30-Day Trash Purging & Lifecycle Policies (V2 Architecture)](#73-automated-30-day-trash-purging--lifecycle-policies-v2-architecture)
   - [7.4 Asynchronous Bulk Subtree Deletions & Queue Batching (V2 Architecture)](#74-asynchronous-bulk-subtree-deletions--queue-batching-v2-architecture)
8. [Module 8: Interview Questions: Basics to Deeper Design](#module-8-interview-questions-basics-to-deeper-design)
9. [Module 9: Production Questions and Failure Cases](#module-9-production-deep-dive-scenarios-scale-failure-modes-cost--data-integrity)
10. [Module 10: Five Stories You Can Tell](#module-10-star-method-engineering-stories-5-spoken-scenarios)
11. [Module 11: Final Revision Checklist](#module-11-final-master-summary-checklist)
12. [Module 12: Full Request Walkthroughs](#module-12-full-request-walkthroughs)
13. [Module 13: More Questions and Follow-Ups](#module-13-more-questions-and-follow-ups)
14. [Module 14: Quick Revision and Honest Answers](#module-14-quick-revision-and-honest-answers)

---

## Module 1: The Core Mental Model (The Big Picture in Plain English)

### What is VaultDrive?
VaultDrive is a secure cloud drive (like Google Drive or Dropbox) built with **React 19**, **Node.js / Express**, **PostgreSQL (via Prisma ORM)**, and **Cloudinary Object Storage**.

### The Golden Rule of VaultDrive's Architecture
> **"The Browser uploads directly. The Gatekeeper authorizes. The API does not receive the whole upload file."**

### Everyday Analogy: The Valet Parking vs. The Moving Truck
- **One possible approach: upload through the API:**
  A user wants to store a 100 MB video. They send the 100 MB video to your Node.js server. Your Node.js server holds the 100 MB file inside its computer RAM memory, and then sends it over the internet to Cloudinary.
  *The risk:* If the API keeps ten complete 100 MB files in memory, that is about 1 GB just for those file buffers. That can exhaust a small server. Uploading through an API is still a valid choice if it streams carefully, uses disk, or needs to inspect file bytes. I chose direct upload to keep that traffic away from this API.
- **The approach used in VaultDrive:**
  Your Node.js server acts like a **Valet Ticket Booth**. When a user wants to upload, the server gives them a signed upload permission (a storage signature). The user takes that pass and sends the 100 MB file **directly to Cloudinary's global cloud servers**. The upload bytes go from the browser to Cloudinary, so the API does not hold the complete upload. It still uses memory for requests, records, and later download streams. It reserves space before upload and stores verified file information after confirmation.

---

## Module 2: High-Level System Architecture & Flow

```text
                       React browser
                       /     |     \
        1. API requests      |      2. Upload file bytes directly
                     /       |       \
           Express API       |      Cloudinary storage
             |      \        |         /
             |       \  3. Verify asset information
             |        \ 4. Read/delete provider assets
             |
       PostgreSQL + Prisma
       (users, folders, files,
        shares, sessions, work)

5. For private/public-link delivery:
   Browser -> API access check -> Cloudinary bytes -> API stream -> Browser

PostgreSQL stores records. It does not send file bytes to Cloudinary.
```

### End-to-End File Upload Lifecycle in 4 Simple Steps:
1. **Pre-Flight Signature (`POST /api/v1/files/sign-upload`):**
   The client tells the backend: *"I want to upload a 25 MB PDF called report.pdf."*
   The backend checks:
   - Is the file $\le 100\text{ MB}$?
   - Is the destination active, and does the user have enough room in the 1 GiB quota?
   - Under a database lock, reserve the declared bytes in `PendingUpload`. Trash and other retained assets still count.
   If yes, the backend returns a signed timestamp and provider signature.
2. **Direct Storage Upload:**
   The browser sends the raw file binary directly to Cloudinary's upload API using the provider signature.
3. **Zero-Trust Server Confirmation (`POST /api/v1/files/confirm-upload`):**
   Cloudinary returns the asset's public ID and URL to the client. The client sends this to the backend.
   **The Zero-Trust Boundary:** Rather than blindly trusting the client's reported size, the backend:
   - Enforces that `publicId` strictly matches the user's namespace (`vaultDrive/${userId}/...`).
   - Verifies the asset directly with Cloudinary's Admin API to retrieve the *actual verified byte count* and secure URL.
   - Checks actual bytes against the reservation and the file limit, then converts reserved bytes into a file record under the same account lock. A failed confirmation does not blindly delete assets; expired unconfirmed uploads have a separate cleanup process.
   - Records the verified information in PostgreSQL. A repeated valid confirmation returns the existing file instead of creating another one.
4. **Instant Dashboard Update:**
   The upload queue records the result and sends one `vault:files-changed` event. The explorer refreshes its data without a full browser page reload.

---

## Module 3: Database Design and Rules (Prisma & PostgreSQL)

The database schema is defined in [schema.prisma](server/prisma/schema.prisma). These examples explain the important fields; the complete schema contains the remaining relations and indexes.

### 1. `User` Model
- Stores `id`, `email`, `username`, `passwordHash`, `avatarUrl`, `avatarPublicId`, and `avatarSize`. The last two fields let the server track a custom avatar and clean up its old storage asset.
- Connects via 1-to-Many relations with `Folder`, `File`, `RefreshToken`, `SharedFile`, and `Notification`.

### 2. `Folder` Model (Self-Referential Tree)
```prisma
model Folder {
  id        String    @id @default(cuid())
  name      String
  userId    String
  parentId  String?
  parent    Folder?   @relation("FolderTree", fields: [parentId], references: [id])
  children  Folder[]  @relation("FolderTree")
  files     File[]
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  deletedAt DateTime? // null = active folder, timestamp = in Trash
  deletionBatchId String? // which deletion moved this item to Trash
  purgeRequestedAt DateTime? // permanent deletion has started
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  @@index([userId])
  @@index([parentId])
  @@index([userId, deletedAt])
}
```
- **Self-referential pointer (`parentId`):** Every folder knows who its direct parent is. If `parentId == null`, the folder sits in the user's top-level **Root** directory.
- **Why this design?** This is called an **adjacency list**: each folder stores its parent ID. Renaming changes one row. Moving changes one parent value, but the full request also checks ownership, the destination, and possible loops. It is not an O(1) request overall. Nesting is flexible, but very deep trees and large accounts still have memory and rendering limits.

### 3. `File` Model
- Stores `name`, `size` in bytes, `mimeType`, `resourceType` (`image`, `video`, `raw`), `url`, unique `publicId`, and `deliveryType`. `deletionBatchId` and `purgeRequestedAt` track recovery and permanent deletion.
- **`shareToken`:** A unique, cryptographically random 64-character hex string generated with Node's native `crypto.randomBytes(32).toString('hex')`. This token allows public sharing without exposing sequential database numbers.
- **`deletedAt`:** If this field contains a date, the file is in the **Trash**. If it is `null`, the file is active.

### 4. `SharedFile` Model (Fine-Grained Multi-User Sharing)
- Maps a `fileId` to a `userId`.
- Uses a composite unique constraint: `@@unique([fileId, userId])`.
  *Why?* This makes it impossible at the database level to accidentally share the same file with the same user twice.

### 5. `RefreshToken` Model and Direct Session Lookup
- Each row represents one session and stores its ID, user ID, token hash, and expiry.
- New refresh tokens use a **SHA-256 hash of the full token**. Passwords still use bcrypt.
- The token carries a `tokenId`, so the server can look up one row by its primary key.
  It does not compare the token with every session. An indexed lookup is not a promise of fixed response time.
- The server compares complete token hashes in constant time. Older bcrypt refresh hashes are accepted once and upgraded during rotation.
- Access tokens contain a session ID too. Revoking that session blocks later authenticated requests and private file tickets.

### 6. `PendingUpload`: Space Set Aside Before Upload
- Stores the exact provider ID, user, declared bytes, purpose (`file` or `avatar`), expiry, and confirmation time.
- It reserves space while the browser talks to Cloudinary. Otherwise two uploads could both see the same free space.
- An unused reservation stays charged until cleanup confirms that the asset is removed. Time passing alone does not prove that provider storage is empty.

### 7. `AssetDeletion`: Remember Cleanup That Still Needs to Happen
- Stores an old avatar's provider ID, delivery type, resource type, size, and owner.
- If provider deletion fails, the row stays for a later retry. Those bytes still count.
- This is a small durable work queue: “durable” means a server restart does not erase the record.

### 8. `OAuthAccount` and `Notification`
- `OAuthAccount` connects a verified provider identity to a user. A matching email does not automatically link accounts.
- `Notification` stores in-app events such as sharing, access removal, and storage warnings. It is not an email or push-notification service.

**Database follow-ups:**
- **Why PostgreSQL?** Files, owners, folders, shares, and sessions have clear relationships. Foreign keys and transactions help keep those records consistent.
- **Does a foreign key prove ownership?** No. It proves that a referenced row exists. The API must also check that it belongs to the right user.
- **Why a unique provider ID?** It stops two file rows from claiming the same storage asset. This is also why future shared-blob deduplication would need a different model.
- **Does SQL roll back a Cloudinary upload?** No. PostgreSQL and Cloudinary are separate systems. The app needs pending work, cleanup records, and retries between them.
- **Why Prisma?** It provides a clear schema, generated query methods, and migrations. It does not remove the need to understand SQL, indexes, locks, or query plans.

---

## Module 4: Deep Dive into the 6 Core Engineering Algorithms

These are the main algorithms to understand. Read the example, explain it in your own words, and then practise the follow-up questions.

---

### 4.1 Nested Folders & The Graph Cycle Guard

**File Location:** [folder.controller.js](server/src/controllers/folder.controller.js)

#### The Problem:
Imagine you have this structure:
`Folder A` $\rightarrow$ inside is `Folder B` $\rightarrow$ inside is `Folder C`.
Now, what happens if a user tries to move `Folder A` inside `Folder C`?
You get a **Circular Loop (Cycle)**! `A` is inside `C`, and `C` is inside `A`. The folder tree disappears from the screen, and any code trying to read it will loop forever and crash the server with an `Out of Stack Space` crash.

#### How VaultDrive Solves It:
Before moving a folder, the backend runs `checkCircularDependency`:

```javascript
const checkCircularDependency = async (folderId, targetParentId, userId, tx) => {
  const folders = await tx.folder.findMany({
    where: { userId }, select: { id: true, parentId: true },
  });
  const parents = new Map(folders.map((folder) => [folder.id, folder.parentId]));
  const visited = new Set([folderId]);
  let current = targetParentId;
  while (current) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = parents.get(current);
  }
  return false;
};
```

#### How to explain this in an interview:
> *"To support nested folders while preventing graph cycles, I implemented a Directed Acyclic Graph (DAG) validator. When a user moves Folder X into Folder Y, the algorithm starts at Folder Y and climbs up the `parentId` chain until it reaches the Root. If it ever encounters Folder X during this ascent, it immediately rejects the operation with an HTTP 400. The check and the move run inside a transaction that locks the owning user row. This is important: a correct check can still fail under concurrent requests if it runs outside the lock. A visited set also stops the walk if old data already has a loop."*

---

### 4.2 High-Speed Breadcrumbs ($O(H)$ In-Memory Tree Walk)

**File Location:** [folder.controller.js](server/src/controllers/folder.controller.js)

#### The Problem (The Classic N+1 Database Anti-Pattern):
When a user opens a folder 5 levels deep (`Root > Work > Projects > 2026 > Q1`), the frontend needs to show breadcrumbs so the user can click back.
A naive developer does 5 separate database queries one after another:
1. Query parent of Q1 $\rightarrow$ gets 2026.
2. Query parent of 2026 $\rightarrow$ gets Projects.
3. Query parent of Projects $\rightarrow$ gets Work...
*Result:* 5 slow database round trips. If network latency is 40ms, the user waits 200ms just for breadcrumbs!

#### How VaultDrive Solves It:
We execute **exactly ONE query** to get all folder IDs and names for that user, put them in a JavaScript `Map`, and walk up the tree entirely in memory:

```javascript
// 1. Single database query
const allUserFolders = await prisma.folder.findMany({
  where: { userId, deletedAt: null },
  select: { id: true, name: true, parentId: true },
});

// 2. Build O(1) lookup Map in memory
const folderMap = new Map(allUserFolders.map((f) => [f.id, f]));
const breadcrumbs = [];
let currId = folder.parentId;

// 3. Walk up parent pointers and stop if old data contains a loop
const seen = new Set();
while (currId && folderMap.has(currId) && !seen.has(currId)) {
  seen.add(currId);
  const p = folderMap.get(currId);
  breadcrumbs.unshift({ id: p.id, name: p.name });
  currId = p.parentId;
}
breadcrumbs.push({ id: folder.id, name: folder.name });
```

#### How to explain this in an interview:
> *"Instead of doing sequential N+1 database queries to resolve ancestor paths, I batch-query the user's active folder metadata in a single indexed query. I load it into an in-memory hash map (`Map<string, Folder>`) and resolve the breadcrumb hierarchy in $O(H)$ time, where $H$ is the tree height. The ancestor metadata takes one query, not one query per parent. Fetching the folder details is another query. Building the map costs O(F) for F account folders. Walking H ancestors costs O(H); the current repeated `unshift` calls can add O(H²) array movement. For very deep paths I would collect entries and reverse once. I would not call the whole endpoint O(H) or claim a measured latency without a benchmark."*

---

### 4.3 Direct Uploads with Server Permission

**File Location:** [file.controller.js](server/src/controllers/file.controller.js) & [cloudinary.upload.js](server/src/utils/cloudinary.upload.js)

#### How It Works Step-by-Step:
1. The user picks a file on their computer.
2. The browser sends file name, size, and type to `POST /api/v1/files/sign-upload`.
3. The server locks the user's database row, reads retained usage, and reserves the declared size:
   ```javascript
   await withUserLock(userId, async (tx) => {
     await requireActiveFolder(tx, folderId, userId);
     const usage = await storageUsage(tx, userId);
     assertQuota(usage.totalBytes + size);
     // Create PendingUpload before returning signed parameters.
   });
   ```
4. Retained usage means active files + Trash + tracked avatar + pending bytes + queued avatar cleanup.
   A normal transaction alone is not enough: two transactions could both read the same old total.
   The user-row lock makes one wait for the other.
5. The server signs the allowed upload settings with the storage **API secret**, using SHA-256:
   ```javascript
   const signature = cloudinary.utils.api_sign_request(
     paramsToSign, process.env.CLOUDINARY_API_SECRET, "sha256"
   );
   ```
   The public API key identifies the account; the API secret must stay on the server.
   **Precision follow-up:** the installed Cloudinary SDK hashes its canonical parameter string plus the API secret. Do not describe this SDK method as a standard HMAC primitive. The app explicitly selects SHA-256.
   The signature covers the target provider path, delivery type, timestamp, and `overwrite: false`.
6. The browser uploads directly, then asks the API to confirm. The API checks provider information
   and consumes the pending record once. Confirmation retries return the same file.

#### Why use this approach?
- **Less upload traffic through the API:** the API does not receive the whole file.
- **A clear check after upload:** a browser can lie about bytes or a URL, so provider verification matters.
- **The cost:** the system now has a multi-step flow, a provider check, reservations, and cleanup work.
  Direct upload is useful here, but not automatically the best choice for every product.

#### Follow-up questions
- **Can someone change the target path?** Changing signed settings should fail provider signature checks. The server also checks its pending record and account namespace at confirmation.
- **Can someone upload more bytes than declared?** A direct provider request can temporarily store them. Confirmation rejects bytes above the reservation or limit; cleanup must remove the unconfirmed asset later. Application quota is not the same as a provider-side billing cap.
- **Can the same signature be reused?** It is time-bound, not a single-use provider token. The fixed public ID and overwrite protection limit repeated use; database confirmation is separately single-use and retry-safe.
- **Why not delete on every failed confirmation?** A retry might refer to a file already registered successfully. Blind deletion could destroy a valid file.

---

### 4.4 Checking Access Before Sending File Content

**File Location:** [file.controller.js](server/src/controllers/file.controller.js)

#### The Problem:
If you give users a raw Cloudinary public URL (`https://res.cloudinary.com/...`), two major security flaws happen:
1. **Access outside the app:** An old public-delivery URL can keep working after the application removes sharing. Deleting or changing the provider asset and its cached copies is a separate operation.
2. **Bypassed access rules:** Knowing a cloud name is not itself a credential leak. The real problem is serving a private asset without checking the app's current access rules.

#### How VaultDrive Solves It with The Gatekeeper Pattern:
Public share links NEVER point to Cloudinary. They point to your secure Gatekeeper endpoint:
`/api/v1/files/share/:shareToken/content?access=<JWT_TOKEN>`

Here is the exact security lifecycle:
1. **1-Hour Time-Decay JWT:** When someone views the share page, the server mints a temporary 1-hour JWT ticket tied strictly to that `shareToken`.
2. **Live Database Verification:** For each content request, the Gatekeeper checks PostgreSQL:
   ```javascript
   const file = await prisma.file.findUnique({ where: { shareToken } });
   if (!file || !file.isPublic || file.deletedAt || file.purgeRequestedAt) {
     throw new ApiError(404, "This file is no longer available or revoked");
   }
   ```
   A later request sees the revoked state and is rejected. A response already streaming, or a copy already downloaded, cannot be pulled back. The one-hour ticket does not expire the share link; an active link can obtain a new ticket.
3. **HTTP 206 Byte-Range Seeking:** For video and audio streaming, browsers send a `Range: bytes=0-1048576` header. The Gatekeeper forwards this header to Cloudinary and pipes the chunk back with HTTP 206:
   ```javascript
   // Simplified: the real helper also handles ranges, timeouts and disconnects.
   await pipeline(Readable.fromWeb(response.body), activity, res, { signal });
   ```
4. **RFC 5987 / 6266 Unicode Filenames:** If a file is named with special characters (like Hindi, Japanese, or accents: `मेरी_फ़ाइल.pdf`), standard HTTP headers can corrupt the name. VaultDrive uses the modern RFC standard:
   ```javascript
   res.setHeader(
     "Content-Disposition",
     `${dispositionType}; filename="${asciiSafeName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`
   );
   ```
5. **HTTP HEAD Probes:** Modern browsers and video players send a lightweight `HEAD` request first to check the file size without downloading the body. After authorization, `HEAD` returns stored size information without downloading the provider body. It is a check, not a promise that a later GET cannot fail.

---

### 4.5 Smart Root Re-Parenting on Trash Restore

**File Location:** [trash.controller.js](server/src/controllers/trash.controller.js)

#### The Problem:
1. A user creates a folder called `Folder B` inside `Folder A`.
2. The user moves `Folder B` to the Trash.
3. Later, the user moves `Folder A` to Trash. If a parent is permanently purged, its remaining trashed descendants are also part of that purge; do not assume a child survives it.
4. Now the user clicks **"Restore"** on `Folder B`.
Where should `Folder B` go? Its parent `Folder A` does not exist anymore!
If you try to restore it with the old `parentId`, the database throws a Foreign Key Error, or the folder becomes a "ghost" folder that never shows up on the screen.

#### How VaultDrive Solves It:
When restoring any item, VaultDrive checks if the original parent is alive:

```javascript
let targetParentId = folder.parentId;

if (folder.parentId) {
  const parentFolder = await prisma.folder.findUnique({
    where: { id: folder.parentId },
  });
  // If the parent was deleted or is currently in Trash, fall back to Root!
  if (!parentFolder || parentFolder.userId !== userId || parentFolder.deletedAt || parentFolder.purgeRequestedAt) {
    targetParentId = null; // Re-parent to Root
  }
}
```

#### How to explain this in an interview:
> *"When restoring an item from trash, there is an edge case where the original parent container was purged or remains trashed. Instead of leaving orphan records or causing foreign key violations, my restore handler inspects parent liveness. If the parent is unavailable, it dynamically re-parents the restored subtree to the user's Root directory (`parentId = null`)."*

---

### 4.6 Handling Several Expired Requests Together

**File Location:** [sessionRefresh.js](client/src/api/sessionRefresh.js) and [axios.js](client/src/api/axios.js)

#### The Problem:
When a user opens the Dashboard, the frontend fires **4 API calls at the exact same moment**:
1. `GET /files`
2. `GET /folders`
3. `GET /files/storage-stats`
4. `GET /notifications`

Suppose the 15-minute access token just expired. All 4 requests get an `HTTP 401 Unauthorized` at the exact same millisecond.
If you don't handle this properly, your app will send **4 separate `/auth/refresh` calls at the same time**. The database will receive multiple refresh requests, the tokens will collide, and the user will be kicked out to the login screen!

#### How VaultDrive Solves It (One Refresh, Other Requests Wait):
This example teaches the queue idea. The real helper also marks retries before queueing, checks `/auth/me`, coordinates tabs, handles refresh conflicts, and reports session expiry. Modules 12 and 13 explain those steps.

We use an in-memory queue and a refresh flag in the Axios response interceptor:

```javascript
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve();
  });
  failedQueue = [];
};

// Inside interceptor:
if (isRefreshing) {
  // Subsequent requests are put on pause inside a Promise queue
  return new Promise((resolve, reject) => {
    failedQueue.push({ resolve, reject });
  })
    .then(() => api(originalRequest))
    .catch((err) => Promise.reject(err));
}

originalRequest._retry = true;
isRefreshing = true;

try {
  await api.post("/auth/refresh"); // Only ONE refresh call fires!
  processQueue(null);              // All paused requests replay smoothly!
  return api(originalRequest);
} catch (refreshError) {
  processQueue(refreshError);
  return Promise.reject(refreshError);
} finally {
  isRefreshing = false;
}
```

#### How to explain this in an interview:
> "When several requests fail because the access token expired, I do not want each one to refresh separately. The first request starts recovery, and the others wait in a queue. If recovery succeeds, they retry. If the session is revoked or expired, they fail. A network error needs different handling because it does not prove that the user has been signed out."

---

## Module 5: The "Why X Instead of Y?" Trade-Offs Matrix

When interviewers ask *"Why did you choose this architecture?"*, use these direct comparisons:

| Architectural Choice | What We Chose (VaultDrive) | What We Rejected (The Alternative) | Why We Chose Ours (The Real Trade-Off) |
| :--- | :--- | :--- | :--- |
| **Folder Hierarchy Model** | **Adjacency List** (`parentId` pointer) | **Materialized Path** (`/work/project/2026`) | The parent change is one row, but a move also validates the destination and checks for loops. A materialized path can make subtree reads easier, but moves can require updating descendant paths. |
| **File Upload Pipeline** | **Direct Client Signed Upload** | **Server-side Multer Buffering** | Direct upload avoids keeping a complete upload in API memory. Streaming through the API is also possible; it adds transport work but may be needed for scanning or special processing. |
| **Asset Delivery** | **Gatekeeper Streaming Proxy** | **Raw Direct CDN URLs** | Raw CDN URLs are permanent and public. If a user revokes access or deletes a file, anyone with the old URL can still view it. Gatekeeper checks database authorization on **every single request**. |
| **Token Storage** | **Full-token SHA-256 Hash in PostgreSQL** | **Plain Text in Redis / DB** | If a database backup is ever leaked or compromised, plain-text refresh tokens give attackers full account access. A hash avoids storing usable refresh credentials. Passwords need slow hashing because people choose guessable passwords; signed refresh credentials are high entropy. Signing-key protection still matters. |
| **Database Engine** | **PostgreSQL (ACID Relational)** | **MongoDB (NoSQL Document)** | File systems are inherently relational trees. Relational foreign keys and atomic multi-row transactions (`prisma.$transaction`) help keep related records consistent. Quota still needs a lock or another safe way to serialize competing writes. SQL transactions do not include provider storage operations. |
| **Authentication Flow** | **Dual JWTs in HttpOnly Cookies** | **Single Long-Lived JWT in LocalStorage** | HttpOnly cookies stop ordinary page JavaScript from reading the token. They do not make XSS harmless: injected code can still make requests as the user. Cross-site cookies also need CSRF protection. |

| **Browser framework** | **React components and hooks** | Plain DOM manipulation | Shared state and reusable screens help this app. React still needs careful request cleanup and accessible HTML. |
| **Frontend build** | **Vite single-page app** | Adding a server-rendering framework now | A separate browser app and API fit the current project. Server rendering can help other content/SEO needs but adds another rendering path. |
| **API framework** | **Express middleware and controllers** | A larger framework layer | A few clear layers are easy to follow here. Express does not automatically give us validation, access rules, or safe error handling. |
| **Quota updates** | **One database lock per account** | An unlocked read then create | Prevents two requests using the same available bytes. Busy same-account writes wait, which is a real cost. |
| **Trash usage** | **Count retained bytes** | Free Trash without restore protection | The provider still stores the bytes. Counting them keeps upload and restore space consistent. |
| **File lists** | **Offset pages** | Cursor pages now | Page numbers fit the existing UI. Large offsets and changing data have limits; cursors require a stable order and a different navigation contract. |
| **Validation** | **Zod in the API** | Trust browser forms | Anyone can call the API directly. Frontend validation helps the user; backend validation protects the operation. |
| **Provider cleanup** | **Stored work and safe retry** | Assume SQL rolls back provider calls | Separate systems fail separately. Remembering partial work gives the next attempt something reliable to finish. |
| **Downloads** | **Native attachments** | A full browser Blob for every file | Avoids a complete application-memory copy. The browser controls transfers and multiple-download prompts. |
| **Notifications** | **Polling plus focus/app events** | WebSockets immediately | Simple for in-app notifications. It adds repeat requests and delay; push may fit a later real-time requirement. |
| **Tests** | **Small/DOM, database, and browser layers** | Only mocked unit tests | Fast tests locate small failures. Real database/browser tests catch another class of issues. Provider configuration still needs live checks. |

---

## Module 6: Security, Login, and Keeping Users Separate

### 1. Defense Against Insecure Direct Object References (IDOR)
- **The Threat:** What if User A changes the URL from `/folder/123` to `/folder/456` or modifies `/api/v1/files/789` to access User B's private data?
- **The Reality in the Codebase (An Important Architectural Nuance):**
  - **Folders (`folder.controller.js`):** Queries check ownership and return **HTTP 404 Not Found**:
    ```javascript
    const folder = await prisma.folder.findUnique({ where: { id } });
    if (!folder || folder.userId !== req.user.id || folder.deletedAt) {
      throw new ApiError(404, "Folder not found or in trash");
    }
    ```
    *Why 404 is ideal:* A 403 Forbidden reveals that the resource exists, whereas a 404 conceals resource existence completely.
  - **Files:** Update and trash operations use ownership checks that commonly return 404 for an unavailable active item. Some sharing and file-detail paths return 403 for an existing item without enough access. Do not say every endpoint has identical status behavior.
- **How to explain it:**
  > “The token identifies the caller. A separate check decides whether that caller
  > may access this particular file. For a private file, knowing its ID is not
  > enough. Status codes vary across some endpoints, so I would check each path
  > before claiming that all existence information is hidden.”

**Follow-ups:**
- **Why a random ID if you also check ownership?** It reduces easy guessing, but it is not authorization.
- **Can a public link skip all checks?** It skips user sign-in, but still checks the signed content ticket, current share token, trash state, and purge state.
- **Do browser-only checks help?** They help usability. They do not protect an API from a direct HTTP request.

### 2. Rate Limiting Protection
- Configured in [rateLimit.middleware.js](server/src/middlewares/rateLimit.middleware.js):
  - **General API (`generalLimiter`):** **500 requests per 15 minutes** per IP.
  - **Auth Endpoints (`loginLimiter`, `registerLimiter`):** **10 attempts per 15 minutes** (with `skipSuccessfulRequests: true` on login to avoid penalizing legitimate users).
  - **Avatar Uploads (`avatarLimiter`):** **4 updates per 1 hour** to prevent CDN abuse.

### 3. Helmet & Content Security Policy (CSP)
- Configured in [app.js](server/src/app.js).
- Limits which origins may load scripts, images, media, and frames. The frontend build includes the configured API origin because private file tickets are served by the API. Unsafe file types are attachments, and file responses get separate sandbox and `nosniff` headers. CSP is an extra layer, not a replacement for safe rendering or access checks.

### 4. CSRF, Sessions, and Avatars
- Browser mutations must send the configured frontend Origin. Missing, `null`, or foreign origins are rejected for cookie sessions, including public sign-in routes. CORS alone is not this check.
- Password changes keep the current session and revoke other sessions. Private media tickets are tied to a session too.
- Custom avatars must come from the owner's pending upload and pass actual image-format and byte checks. Arbitrary client-supplied avatar URLs are rejected. Old tracked avatars use a retryable cleanup queue. Legacy URLs without a trusted provider ID need separate inventory.
- API traffic limits are held in each server instance; adding more instances needs shared limiting if the same global limit is required.

---

## Module 7: Future Improvements and Scaling Choices

> Start by explaining what is built today. Then explain what you would change if the workload grew. Do not describe a future idea as an existing feature.

---

### 7.1 Cleaning Up Unfinished Uploads (Current Design and Next Steps)

#### The Scenario / Question:
> *"What happens if a user's 50 MB upload to Cloudinary succeeds 100%, but their laptop battery dies or their Wi-Fi disconnects before their browser can call `POST /api/v1/files/confirm-upload`?"*

#### What is built now
- Signature issuance creates a pending row and reserves bytes for two hours.
- Confirmation checks provider information and consumes that row. A repeat confirmation is safe.
- `uploads:reconcile` previews expired, unconfirmed uploads. `--apply` removes unreferenced provider assets and then the pending records; it also retries queued avatar cleanup.
- Confirmed records are checked before cleanup. A failed provider deletion keeps the reservation for a retry.

#### What still needs operating setup or future work
- A command in the repository is not a running schedule. Hosting must schedule reconciliation.
- More scale may need workers, metrics, retry delays, and a wider provider inventory.
- Expiry is not proof of deletion. Do not free charged bytes while provider cleanup is still uncertain.
- A future reconnect feature could save safe pending state in IndexedDB and retry confirmation. Do not store long-lived session secrets there or blindly reuse an expired signature.

#### How to answer the follow-up
> “If the browser disappears after upload, the provider asset may exist before a
> file row exists. The pending row keeps the reservation visible to the server.
> Cleanup checks expired work later. This makes failures recoverable, but it does
> not make a database and a storage provider one atomic transaction.”

---

### 7.2 Content-Addressable Storage & Deduplication (V2 Architecture)

#### The Scenario / Question:
> *"Suppose 100 enterprise users save the exact same 100 MB company handbook PDF into their individual VaultDrive accounts. How would you prevent storing 10 GB of redundant data?"*

#### What VaultDrive Currently Implements:
- Files are isolated on a per-user basis. Each upload receives a unique UUID-based public ID (`vaultDrive/${userId}/${fileId}-${name}`). Each user's uploads are independent and isolated.

#### The Real-World Limitation:
- Storing duplicate copies of identical files across multiple users wastes cloud storage and bandwidth.

#### A possible future design:
1. **Client-Side SHA-256 Hashing:** Before uploading, the browser computes a cryptographic hash of the file using the native Web Crypto API:
   ```javascript
   const buffer = await file.arrayBuffer();
   const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
   const fileHash = Array.from(new Uint8Array(hashBuffer))
     .map(b => b.toString(16).padStart(2, "0")).join("");
   ```
2. **Hash Pre-Check Endpoint:** The client sends `fileHash` to the backend during `POST /sign-upload`.
3. **A possible shared-asset design, not built today:**
   - The backend checks: `SELECT * FROM "File" WHERE "contentHash" = :fileHash LIMIT 1`.
   - If a matching file already exists, skip Cloudinary upload entirely!
   - Introduce a separate stored-blob table and owner references. The current unique `File.publicId` rule does not allow several file rows to point to the same asset.
   - Decide how logical user quota differs from physical provider bytes. Validate server-side content identity; a client hash alone does not prove that someone owns a file. Cross-user deduplication can leak whether content exists.
4. **Reference-Counted Deletion:** Remove a shared physical asset only when no valid references remain. Make updates transactional and cleanup retryable. Browser hashing also has CPU and memory costs; the example above reads the whole file and is not a zero-memory operation.

---

### 7.3 Automated 30-Day Trash Purging & Lifecycle Policies (V2 Architecture)

#### The Scenario / Question:
> *"Trash is currently soft-deleted via `deletedAt`. How would you implement automated 30-day data retention policies without locking active database tables?"*

#### What VaultDrive Currently Implements:
- When files or folders are moved to Trash, their `deletedAt` field is set. The `/trash` view displays top-level items, and users can selectively restore or permanently purge items via `DELETE /trash/empty`.

#### The Real-World Limitation:
- Without automated retention policies, abandoned trashed files accumulate indefinitely unless the user manually clicks "Empty Trash".

#### A possible future design:
1. **Decoupled Background Cleanup Worker:** Schedule a nightly worker running during low-traffic windows (e.g., 2:00 AM UTC).
2. **Chunked Two-Phase Batch Processing:**
   - Query expired items in small batches of 200 to avoid long-lived database locks:
     ```javascript
     const expiredFiles = await prisma.file.findMany({
       where: { deletedAt: { lt: thirtyDaysAgo } },
       take: 200,
       select: { id: true, publicId: true, resourceType: true }
     });
     ```
3. **Cloud Asset Destruction First, DB Second:**
   - Batch-delete the physical assets on Cloudinary first via `cloudinary.api.delete_resources(publicIds)`.
   - Upon confirmation, purge the database rows (`deleteMany`). If the worker crashes after provider deletion, the database row may still exist. Keep a purge marker, treat “asset already absent” as success, and retry the database step. No ordering alone guarantees that the two systems always match.

---

### 7.4 Asynchronous Bulk Subtree Deletions & Queue Batching (V2 Architecture)

#### The Scenario / Question:
> *"If an enterprise user deletes a project folder that contains 10,000 files across 50 nested subfolders, how do you prevent database lock contention?"*

#### What VaultDrive Currently Implements:
- Moving a subtree to Trash runs in a database transaction with a user-row lock. Permanent purge marks work first, deletes provider assets outside that transaction with three workers, then removes successful database rows. Failed work stays retryable.

#### The Real-World Limitation:
- For enterprise folders containing 10,000+ files, large updates hold locks, generate write work, and can delay conflicting mutations. PostgreSQL's normal reads generally use MVCC, so do not say that every read is blocked by every update.

#### A possible future design:
1. **A root deletion marker with safe visibility rules:**
   - Before returning success for a root marker, make all descendant access and mutation checks respect it. Hiding only the root card does not protect still-active child files.
2. **Asynchronous Background Cascade:**
   - Record the job reliably with the database change, then send it to a worker. Otherwise a crash between commit and queue submission can lose the work. A possible worker call is:
     `queue.add("cascadeFolderTrash", { folderId, userId })`.
3. **Batched Downstream Processing:**
   - The worker marks child files and folders in batches of 500 rows using `UPDATE "File" SET "deletedAt" = ... WHERE "folderId" IN (...)`.
   - Smaller batches can shorten lock duration. They do not remove all contention. Make jobs retry-safe and define what restore means while a deletion job is running.

---

## Module 8: Interview Questions: Basics to Deeper Design

These questions move from basic project understanding to deeper design choices. Practise the main answer first, then answer the follow-ups without reading.

---

### Q1 (Level 1 - Core): "Why do you use both an Access Token and a Refresh Token instead of just one token?"
**Model answer you can say:**
> “The access token is short-lived and is used on normal API requests. The refresh
> token lasts longer and lets the browser get a new pair without asking the user
> to log in again. Both use HttpOnly cookies. The database stores a hash of the
> refresh token and a session record. Requests check that session too, so logging
> out or revoking a session can block later requests before the access JWT expires.”

**Follow-ups:**
- **Why not one long-lived access token?** A stolen token would be useful for longer. Short access life limits that period, and a stored session gives us a way to revoke it.
- **Why use JWTs if you also query the database?** JWTs let us check signatures and expiry, but our revocation rules need session state. This is not a fully stateless design. An opaque server-side session would also be a reasonable design.
- **What happens on logout?** The matching session is removed and cookies are cleared. It is not “log out every device.”
- **What happens when a password changes?** The current browser gets rotated tokens for its existing session. Other sessions are removed. Their later API and private media requests fail.

---

### Q2 (Level 2 - Engineering): "How did you prevent Node.js from crashing when multiple users upload 100 MB files at the same time?"
**Model answer you can say:**
> “The browser uploads the file directly to Cloudinary. My API checks the request,
> reserves space, and gives it signed upload settings. After upload, the API checks
> the provider's actual file information before saving the record. This avoids
> holding a complete upload in API memory. It does not mean that the server uses
> no memory or cannot run out of resources.”

**Follow-ups:**
- **Could the API stream uploads instead?** Yes. Streaming through the API can be useful for scanning or processing. It still adds network and connection work to that server.
- **What is the trade-off of direct upload?** More steps, provider dependence, interrupted confirmations, and cleanup work.
- **How many concurrent uploads are supported?** The browser queue uses two workers. That is a client setting, not a measured server-wide user limit. Limits still have to be enforced on the server.

---

### Q3 (Level 2 - Security): "Why use bcrypt for passwords but SHA-256 for refresh tokens?"
**Model answer you can say:**
> “Passwords and refresh tokens are different. People choose passwords that can be
> guessed, so I use bcrypt with work factor 12 to make each guess expensive. A
> refresh JWT is already a hard-to-guess signed credential, so I store SHA-256 of
> the whole token. The old bcrypt refresh approach could ignore bytes after its
> 72-byte limit. Hashing the complete token avoids that problem.”

**Follow-ups:**
- **Why not store the token itself?** A database read would expose usable credentials. A stored hash avoids that direct exposure.
- **Why is SHA-256 not suitable for normal passwords?** It is fast, so an attacker can try many common password guesses quickly. Random credentials do not have the same human-password dictionary problem.
- **How is the hash compared?** New token hashes use a constant-time comparison: the comparison should not reveal a matching prefix through timing.
- **What about old sessions?** Legacy bcrypt refresh hashes are accepted for rotation and replaced with full-token hashes. New passwords are also limited to 72 UTF-8 bytes, not 72 visible characters.
- **Does hashing protect a leaked JWT signing key?** No. Signing keys need separate protection and rotation planning.

---

### Q4 (Level 3 - Systems): "How does your folder system prevent infinite loops when a user moves a folder?"
**Model answer you can say:**
> “Each folder stores its parent ID. Before moving a folder, I walk upward from
> the new parent. If I reach the folder being moved, the move would make a loop,
> so I reject it. I also keep a visited set so old bad data cannot make the walk
> continue forever. The check and update run under the same account database lock.”

**Follow-ups:**
- **Why lock?** Two moves can each look safe before either commits. The lock makes the second move check the state left by the first one.
- **How many parent queries?** The updated check fetches account parent metadata once and walks a map. It does not query one ancestor at a time.
- **Can different users move folders at the same time?** Yes. Locks are on different user rows. Two changes within the same account wait for each other.

---

### Q5 (Level 3 - Concurrency): "How does your frontend handle multiple simultaneous 401 Unauthorized errors?"
**Model answer you can say:**
> “Several requests may fail together when the access cookie expires. The first
> starts refresh and the others wait in a queue. After refresh, they retry once.
> The browser can also coordinate tabs with Web Locks. On the server, refresh is
> atomic, so two stale requests cannot both rotate the same old token successfully.”

**Follow-ups:**
- **What does atomic mean here?** The session-hash change commits as one database operation within the locked transaction, or it rolls back.
- **What happens in a second tab?** It can first check whether another tab already refreshed the shared cookie. A refresh conflict is retried once with the latest cookie.
- **What if Web Locks are unavailable?** The per-tab queue still works, and the server still protects token rotation. Cross-tab coordination has a weaker fallback.
- **What if the network fails?** Reject the waiting requests with an error, but do not automatically treat a network failure as proof that the user was logged out.

---

### Q6 (Level 3 - Edge Cases): "What happens if a user restores a file from Trash whose original folder was permanently deleted?"
**Model answer you can say:**
> “Restore first checks the old parent. If that parent is missing, trashed, or
> being purged, the item returns to root. For a folder, I also use the deletion
> batch ID. Restoring a parent should not restore a child the user had already
> put in Trash separately.”

**Follow-ups:**
- **Why not restore every child?** That could undo a separate deletion the user wanted to keep.
- **Does restore need new quota?** The bytes were already counted while in Trash. Restore changes visibility, not retained storage.
- **Can a file survive permanent purge of its trashed parent?** Not if it is still included in that selected subtree. The root fallback applies to items that still have a record, not to items already permanently deleted.
- **Can something be restored after purge starts?** No. The provider may already have removed its bytes. Retry the purge instead.

---

### Q7 (Level 3 - Performance): "How does VaultDrive construct breadcrumbs without triggering the N+1 query problem?"
**Model answer you can say:**
> “I fetch the user's active folder IDs, names, and parent IDs once, build a map,
> and follow parent links in memory. That avoids one network round trip per
> ancestor. The folder details themselves are fetched separately. I include the
> cost of loading the map when explaining the whole endpoint.”

**Follow-ups:**
- **What is the cost?** Loading and mapping F folders costs O(F). Following H ancestors visits H entries. The current `unshift` calls can also move existing array entries, so very deep paths have extra array work.
- **What would you improve for very large accounts?** Measure a recursive SQL query or another hierarchy model. Do not assume loading every folder stays cheap forever.
- **Is it always under one millisecond?** No measured production claim is available. Fewer round trips is a design fact, not a latency guarantee.

---

### Q8 (Level 4 - Scale/Staff): "How would you scale VaultDrive to 10 Million users?"
**Model answer you can say:**
> “I would first ask about active users, file sizes, upload rate, downloads, and
> the size of each account. Ten million registered users alone does not tell me
> the load. I would measure the busiest paths, set service targets, and then
> improve the bottlenecks rather than adding every distributed-system tool.”

**A reasonable order:**
1. Monitor errors, latency, database connections, bytes, and cleanup backlogs.
2. Add shared rate limiting before relying on several API instances.
3. Move long provider cleanup to reliable workers with safe retries.
4. Measure cursor pagination, account search indexes, and folder-query changes.
5. Evaluate storage/CDN choices, caching, and partitioning from the measured workload.

**Follow-ups:**
- **Can permissions use an old cache or read replica?** Not if that would break the promised revocation behavior. Keep security decisions on an authoritative path, or design reliable invalidation and an explicit staleness policy.
- **Does partitioning mean sharding?** No. Partitions can still live in one database. Sharding spreads data across separate database nodes.
- **What is built today?** A small application with per-account locks and local regression checks, not a proven ten-million-user deployment.

---

### Q9 (Level 4 - Security): "How do you defend against Cross-Site Request Forgery (CSRF) and Cross-Site Scripting (XSS)?"
**Model answer you can say:**
> “For browser changes, the API checks the exact Origin before doing the work.
> That helps prevent another website from using a user's cookies to make changes.
> CORS controls which browser origins can read responses; it is not enough by
> itself for CSRF. For XSS, React escapes normal text, tokens are HttpOnly, CSP
> limits content sources, and unsafe uploaded types are not freely served inline.”

**Follow-ups:**
- **Why care when cookies use SameSite?** Production uses `SameSite=None` with `Secure` for the cross-site setup, so explicit request checks matter.
- **Does HttpOnly stop all XSS damage?** No. A script may still make authenticated requests even if it cannot read the cookie.
- **Are SVG and HTML treated like safe text pages?** No. Active or unknown types get attachment handling and restrictive headers. Code previews render text rather than executing it.
- **Does hiding a button protect an endpoint?** No. Server-side validation and permission checks are still required.

---

### Q10 (Level 4 - Architecture): "How would you implement End-to-End Encryption (E2EE) like Proton Drive?"
**Model answer you can say:**
> “VaultDrive is not end-to-end encrypted today. To add that, the browser would
> encrypt file bytes before storage and the server would not hold the decryption
> key. I would use a reviewed encryption and key-sharing design rather than invent
> one. The hard part includes key recovery, sharing, password changes, and which
> search or preview features still work on encrypted data.”

**Follow-ups:**
- **Is HTTPS the same thing?** No. HTTPS protects data travelling between endpoints. The service can still read plaintext it receives.
- **Would changing a login password automatically change every file key?** Not necessarily. A design can use separate file keys and wrap them with another key. That key-management design must be explicit.
- **What happens if the user loses the key?** A real zero-knowledge design may make recovery impossible unless a safe recovery method was built in.
- **Would this be a small feature change?** No. It changes upload, preview, sharing, recovery, and parts of the data model.

---

## Module 9: Production Deep-Dive Scenarios (Scale, Failure Modes, Cost & Data Integrity)

These questions check whether you can explain what happens with more data, a failed service, a higher bill, or two requests at the same time.

---

### Category 1: Scale & Volume

#### Q11: "Your Postgres File and Folder tables hit 500 Million rows. How does query performance change, and what do you do?"
**What they want to know:** Can you explain how more rows affect reads, writes, indexes, and maintenance?

**Model answer you can say:**
> “I would inspect real query plans and workload before choosing a storage layout.
> Today the file and folder tables have owner, parent, and owner/deletion-state
> indexes. They do not have every possible combined index. More rows can mean
> more disk reads, larger indexes, longer maintenance, and higher connection load.”

**Follow-ups:**
- **Why not index every column?** Indexes take space and add work to inserts, updates, and deletes.
- **What did you actually measure?** A local PostgreSQL plan with 10,000 files across 100 accounts selected existing account/deletion indexes. That does not prove behavior at 500 million rows.
- **Would a read replica solve writes?** No. It can help suitable reads, but it can lag and does not remove the primary's write work.
- **Why partition by user?** It may help account-scoped access, but constraints, joins, uneven account sizes, and migration cost still matter. Test the design rather than promising a fixed speedup.

---

#### Q12: "One power user uploads 50,000 files into a single directory. Does your UI and API hold up, and where does your backend choke?"
**What they're testing:** Identifying the difference between flat list pagination and recursive in-memory tree traversal bottlenecks.

**Model answer you can say:**
> “File listing is paginated with a server limit of 100 items, so the browser does
> not render every file at once. Large page offsets still cost work, and a large
> folder graph still takes memory when loaded for traversal. These are different
> problems; pagination does not solve both.”

**Follow-ups:**
- **What would cursor pagination change?** Instead of skipping thousands of old rows, ask for rows after a known sort value and ID. It needs a stable order, a suitable index, and a clear next-page API.
- **Is cursor pagination literally O(1)?** No. It avoids work that grows with the skipped offset; index lookup, returned rows, and filters still have costs.
- **Would a recursive SQL query always win?** No. Compare plans, account size, result size, and latency. It can reduce data moved to Node, but it still uses database resources and needs a loop guard or depth policy.
- **Can 50,000 tiny files fit the quota?** Possibly. A byte quota is not a file-count or folder-count limit.

---

### Category 2: Failure Modes & Reliability

#### Q13: "Cloudinary suffers an outage. What happens to new uploads, and what happens to existing shared links?"
**What they're testing:** Blast-radius awareness, graceful degradation, and error propagation across third-party dependencies.

**Model answer you can say:**
> “The API can still sign locally while storage is down, but the browser upload
> will fail. Confirmation fails closed if the API cannot verify the asset. A
> content stream can return 502 or 504 before headers, or close a broken stream
> after headers have already gone out. A failed purge keeps its database state so
> it can be retried.”

**Follow-ups:**
- **Does a successful HEAD mean GET will work?** No. HEAD authorizes stored information without fetching all provider bytes. Storage can fail afterward.
- **Are there automatic circuit breakers?** Not currently. A circuit breaker would temporarily stop repeated calls to a failing dependency; its retry policy would need design and testing.
- **Do failed uploads free reserved bytes immediately?** No. The provider may still hold an asset. Reconciliation is the safe cleanup step.
- **Can errors expose provider credentials?** They should not. Unexpected API errors are generic, and logs avoid raw tokens and request URLs.

---

#### Q14: "Your refresh-token cleanup cron (`tokenCleanup.js`) stops running for a week. What happens?"
**What they're testing:** Real operational failure modes vs. hypothetical catastrophic assumptions.

**Model answer you can say:**
> “Expired sessions are still rejected by their expiry checks even if cleanup has
> not removed their rows. The table grows until cleanup runs again. The current
> code sweeps on boot and daily, with some per-user pruning during sign-in. It
> does not currently use a separate distributed cleanup service.”

**Follow-ups:**
- **Are expired rows already dead tuples?** Not just because time passed. They are ordinary rows until an update or delete makes old versions eligible for PostgreSQL cleanup.
- **Does DELETE lock the whole table against every reader?** Normal DELETE uses row/write locks; it does not generally block all ordinary reads. Large deletes still create write-ahead-log work, row contention, and vacuum work.
- **How would you handle a large backlog?** Delete bounded batches, watch database load, and repeat with a retry policy. The expiry index helps find candidates.
- **Can several app instances run cleanup?** The deletion is safe to repeat, but duplicate work and load are reasons to coordinate maintenance at larger scale.

---

#### Q15: "Two users send requests to `checkCircularDependency` for the same folder at the exact same millisecond. Can a race condition occur?"
**What they're testing:** Candor, concurrency awareness, and deep understanding of database isolation levels and race conditions.

**Model answer you can say:**
> “That race existed in the older read-then-update design. The current move runs
> under a PostgreSQL lock on the owner's User row. The first move finishes before
> the second checks the updated parent graph. We test competing A-into-B and
> B-into-A moves with real Prisma transactions, and one is rejected.”

**Follow-ups:**
- **Why a database lock rather than a JavaScript flag?** A flag in one Node process does not coordinate another server instance.
- **Why the User row?** It gives all same-account hierarchy and storage changes one stable lock target. It is simple, but a very busy account can become a bottleneck.
- **Why not a Redis lock?** The database already owns the transaction and data. A second locking system adds failure and coordination work. A different design may be worthwhile later, but it is not needed for this fix.
- **Does the guard repair a pre-existing loop?** No. A visited set prevents an endless walk. Repairing bad data is a separate task.

---

### Category 3: Cost & Infrastructure

#### Q16: "Cloudinary charges per GB of storage and bandwidth. How do you control infrastructure costs as user data grows?"
**What they're testing:** Cloud economics, cost-aware systems architecture, and lifecycle data management.

**Model answer you can say:**
> “The current app controls retained bytes with a quota that includes Trash,
> pending uploads, tracked avatars, and failed avatar cleanup. It also limits file
> size and outstanding signatures. Reconciliation helps clean up interrupted
> uploads. Download bandwidth is a separate cost; a storage quota alone does not
> cap how often a shared file is downloaded.”

**Follow-ups:**
- **Is deduplication implemented?** No. Sharing one physical blob between owners needs a different model, reference tracking, and privacy checks.
- **Is 30-day automatic Trash deletion implemented?** No. Users purge Trash manually. A retention worker is a future feature with policy and recovery questions.
- **Can you turn on public immutable caching to cut cost?** Current file delivery uses `no-store` so later requests can respect revocation. Caching changes that trade-off; another CDN also does not magically remove every provider cost.
- **Does the quota equal the provider invoice?** No. Provider billing can include bandwidth, transformations, unconfirmed bytes, and account-level pricing.

---

#### Q17: "How would you migrate VaultDrive off Cloudinary to AWS S3 or Cloudflare R2?"
**What they're testing:** Architectural modularity and vendor lock-in avoidance.

**Model answer you can say:**
> “Storage-specific helpers make a migration easier, but it is not a one-line
> swap. I would design a provider interface for signing, checking information,
> streaming, and deleting. Then I would migrate existing objects, preserve access
> rules, compare the copied bytes, and switch reads only when the new copy is ready.”

**Follow-ups:**
- **Does S3 HEAD prove file safety?** It confirms stored object information. Content type can be caller-controlled and does not replace malware scanning or careful preview rules.
- **Would the schema need changes?** Possibly. The current schema and URLs carry Cloudinary assumptions such as resource and delivery type. A provider field and object-key model may be needed. I would not promise zero migration.
- **How would you avoid data loss?** Copy first, verify, keep migration progress, support retry/rollback, and remove the old copy only after the new path is proven.
- **What else changes?** Browser upload code, chunk handling, provider verification, retry behavior, CDN policy, and old public links all need checks.

---

### Category 4: Data Integrity & Compliance

#### Q18: "How do you handle a file record and its provider asset getting out of sync?"
**What they're testing:** Distributed consistency, two-phase commits, and orphan asset reconciliation.

**Model answer you can say:**
> “I cannot make Cloudinary and PostgreSQL one atomic database transaction. I make
> partial failures visible and safe to retry instead. Pending rows remember uploads
> before confirmation. File identity is unique. Purge markers and avatar cleanup
> records remember deletions. A retry can finish the remaining step without
> deleting a valid, already confirmed file.”

**Follow-ups:**
- **Storage deletion succeeds, but SQL fails—then what?** The row and purge marker can remain. A retry treats an already missing provider asset as deleted and tries the row removal again.
- **SQL commits a file but the response is lost—then what?** Confirmation can return the existing file on retry, rather than creating a duplicate.
- **How is this different from rollback?** SQL rollback restores database changes in that transaction. It cannot undo a provider call already completed elsewhere.
- **Is this exactly-once execution?** No. Calls can repeat. The goal is retry-safe effects for the stored identity and remembered work, not a blanket exactly-once guarantee.

---

#### Q19: "When a user deletes their account, what happens to their files? How do you handle GDPR compliance?"
**What they're testing:** Foreign key cascading, GDPR 'Right to be Forgotten', and asynchronous cleanup pipelines.

**Model answer you can say:**
> “Self-service account closure is not implemented. Some database relationships
> have cascade deletion, but removing a user row would not by itself remove all
> provider files. I would not present database cascade as a complete account
> deletion or compliance feature.”

**A future design would need:**
1. Re-authenticate the user and record the deletion request.
2. Stop new writes and revoke sessions and sharing as appropriate.
3. Inventory provider assets and queue retryable deletion work.
4. Complete metadata cleanup according to the retention and backup policy.
5. Track failed work and give the user a truthful completion state.

**Follow-ups:**
- **Why not delete the User row first?** Cascading away the only asset inventory can make later cleanup difficult.
- **What about backups or legal retention?** Those need a defined policy and appropriate review. A code sample cannot establish legal compliance.
- **What if storage is down?** Keep durable deletion work and retry it. Do not claim the provider has deleted bytes before it confirms the result.

---

## Module 10: STAR Method Engineering Stories (5 Spoken Scenarios)

Use these stories when an interviewer asks: *"Tell me about a challenging problem you worked on."*

---

### Story 1: Sending Uploads Straight to Storage

- **Situation:** Passing every upload through the API adds file traffic and can use extra server memory. Buffering whole files makes that worse.
- **Task:** Let the browser send file bytes straight to storage while the API still controls permission and storage limits.
- **Action:** I added a signed upload flow. The API checks the user, reserves space, and signs the allowed upload details. The browser uploads to Cloudinary, then asks the API to confirm it. The API checks the provider's result before saving the file record.
- **Result:** The API does not need to receive and hold the whole upload. The code and browser flow show this; I have not measured a production memory saving.

---

### Story 2: Handling Several Expired Requests Together

- **Situation:** Several requests can fail together when an access token expires. If each request tries to refresh separately, the requests can interfere with token rotation.
- **Task:** Refresh once for the waiting requests in that browser context, then retry them safely.
- **Action:** I used an `isRefreshing` flag and a Promise queue. The first request starts recovery; others wait for its result. The real helper also checks the current session, coordinates tabs, and handles refresh conflicts.
- **Result:** Regression tests cover concurrent refresh, conflicts between tabs, expired sessions, and network failures. A valid session can recover; a revoked session still fails.

---

### Story 3: Checking Uploads Before Saving Them

- **Situation:** A browser can send a false file size or another asset ID. Trusting those values could break ownership checks or storage limits.
- **Task:** Check the completed upload without sending its full contents through the API.
- **Action:** I check the reserved provider ID and user-specific path, then ask Cloudinary for the actual file details. A database lock makes competing quota changes take turns. Unique provider IDs and retry-safe confirmation prevent duplicate file records. Unfinished uploads have a separate cleanup command.
- **Result:** Tests reject invalid information and over-quota confirmations. A real PostgreSQL test checks that two reservations cannot both spend the same free space. Temporary provider assets still need cleanup.

---

### Story 4: Preventing Loops in Nested Folders

- **Situation:** Moving folder A into its own child B would create a loop: A contains B, and B contains A. Two competing moves can also create a loop if both checks use old data.
- **Task:** Keep folder moves valid, including when requests arrive together.
- **Action:** Before a move, I walk up the proposed parent's chain. I reject the move if it reaches the moved folder or repeats a folder. The check and write share the account's database lock, so competing moves take turns.
- **Result:** Tests cover cycle attempts, large folder traversals, and competing moves in PostgreSQL. This protects supported API operations; manual database edits still need care.

---

### Story 5: Restoring Items When Their Old Folder Is Unavailable

- **Situation:** A user may restore an item while its old parent folder is still in Trash or has been removed.
- **Task:** Make the restored item visible in a valid location.
- **Action:** The restore code checks the old parent. If it is unavailable, the restored item goes to the user's root (`parentId = null`). Children deleted separately stay in Trash.
- **Result:** Regression tests check root fallback and separately deleted children. A file whose permanent deletion has started cannot be restored as if its bytes were still safe.

---

## Module 11: Final Master Summary Checklist

Before your interview, make sure you can explain these seven topics:

- [ ] **Upload flow:** Explain signing, reserved space, direct upload, provider checks, confirmation, and cleanup.
- [ ] **Folder rules:** Explain parent IDs, ownership checks, loop prevention, and the account lock.
- [ ] **File access:** Explain private sessions, public shares, short-lived content tickets, and live database checks. A ticket expiring does not mean the share link expires.
- [ ] **Login recovery:** Explain how waiting requests share one refresh attempt and how the app handles tabs, revocation, and network errors.
- [ ] **Trash and storage:** Explain why trashed files still count, how restore chooses a parent, and how permanent deletion handles provider failures.
- [ ] **Proof and limits:** Explain what unit, database, browser, and keyboard checks cover, and what still needs real hosting/provider checks.
- [ ] **Future choices:** Discuss scaling, file deduplication, and account deletion as possible improvements. Keep them separate from features already built.


---

## Module 12: Full Request Walkthroughs

Use these when the interviewer says, “Walk me through the project from the moment
a user clicks a button.” Explain the records that change as well as the screens.

### 12.1 Registration, Login, and a Protected Request

**Registration:**
1. React keeps the entered username, email, and password in form state.
2. The browser sends `POST /api/v1/auth/register`.
3. Origin checks, rate limits, and Zod validation run before the controller.
4. The controller checks for an existing email/username, hashes the password with bcrypt, and creates the user.
5. It creates a session and signs an access/refresh pair. It sets cookies and returns safe user details, not the password hash.
6. `AuthContext` stores the safe user details and opens the dashboard.

**Login:**
1. `POST /api/v1/auth/login` accepts email or username and a password.
2. The server finds the account and compares the password using bcrypt.
3. Before creating the session, it checks that the stored password did not change during the request.
4. It sets cookies and returns safe details. Invalid credentials return an error.

**Protected request:**
1. The browser sends its cookie. Supported non-browser clients can use a bearer access token.
2. Middleware verifies the JWT, checks the stored session, and loads safe user details.
3. The controller checks access to the particular item. Being signed in does not mean owning every file.

**Follow-up:** Unique email/username constraints still matter after an existence
check: two registrations could arrive together. Also, user creation and session
creation are separate transactions; do not call the whole registration flow one
atomic transaction.

### 12.2 Expired Tokens, Refresh, and Logout

1. A protected request gets `401` because the access cookie is old or unavailable.
2. The client queues related requests and checks whether another tab already refreshed the cookie.
3. If needed, it sends `POST /auth/refresh` using the refresh cookie.
4. The API verifies the token, locks the account, finds the session, compares the complete token hash, and updates its hash/expiry.
5. It commits before sending new cookies. Failed database work rolls back.
6. Waiting requests retry once. A genuine refresh `401` clears signed-in UI; a network failure alone does not prove revocation.
7. Logout removes the matching session and clears cookies. Later requests using that session's private file tickets also fail.

**Easy analogy:** The access token is your short visit pass. The refresh token
lets you renew it. The session row is the desk's record that your visit is still
allowed. A signed pass alone is not enough after the desk revokes the visit.

### 12.3 Google Login and Password Changes

- Google login sends an ID token. The library verifies its signature and intended client ID.
- An existing provider binding signs into its user. A new verified identity can create an account.
- A password account with a matching email is not silently linked. Matching text is not permission to merge credentials and sessions.
- An existing-password user must supply the current password to change it. An authenticated OAuth user without a password can set one.
- Password/session changes run under the account lock. The current session is rotated and kept; other sessions are removed.

**Follow-up:** Email verification and password recovery are not implemented.
Blocking unsafe linking does not create a complete account recovery system. Say
this honestly when asked how a locked-out owner gets their account back.

### 12.4 Upload, Cancellation, and Confirmation Retry

1. The modal or background drop handler builds queue items. The modal owns its drop events, so one drop does not start two uploads.
2. A batch accepts up to ten files; two client workers start at once.
3. Each worker asks for signed settings. The API validates the destination and reserves bytes under an account lock.
4. The browser uploads directly. Files at least 10 MiB use the existing chunk path and bounded retries.
5. Confirmation must match the owner's pending upload and actual provider identity, delivery type, and size limits.
6. The database consumes the pending row and creates the unique file together. A valid repeat returns the existing file.
7. One `vault:files-changed` event refreshes the explorer and sidebar.
8. Cancel stops waiting jobs and aborts active upload requests. Completion fires once after active workers settle.
9. If confirmation wins just before cancellation, that result remains completed. Cancel does not undo a successful database commit.

**Follow-up:** A lost response does not prove that the upload failed. The file may
already exist and appear after listing or confirmation retry. Do not claim that
Cancel guarantees no provider bytes were ever stored.

### 12.5 Avatar Replacement

1. The signature request uses `purpose: "avatar"` and reserves declared bytes.
2. The candidate uploads to the owner's avatar namespace.
3. `PATCH /auth/avatar` sends the provider ID, rather than an arbitrary image URL.
4. The API checks ownership, pending purpose, actual image format, and bytes. JPEG, PNG, or WebP must fit both the reservation and 5 MiB limit.
5. In one transaction, the user changes to the verified new image and the old tracked asset enters `AssetDeletion`.
6. Cleanup tries provider deletion. Failure keeps its work record and quota charge for retry.
7. Removal follows the same rule. Google pictures are external URLs; legacy custom URLs without stored provider IDs need separate inventory.

**Why not delete the old image first?** Saving the new one could fail afterward.
Keeping remembered cleanup after the database change gives a clearer recovery path.

### 12.6 Folders and Breadcrumbs

- Create validates the name, owner, and active parent, and checks active name conflicts under the account lock.
- Move checks the destination and loops before changing the parent pointer.
- Root is a null parent in PostgreSQL. API strings such as `root` are normalized where supported.
- Folder details include active children and a breadcrumb path.
- Root and folder routes use the same `VaultExplorer`; root has a greeting, and folders have their name and breadcrumbs.

**Follow-up:** A unique username is a database rule. Folder-name checks are
application rules; do not claim that the schema has a universal unique folder-name
constraint. Restore and legacy data need their own conflict policy.

### 12.7 Search, Sorting, Pagination, and Selection

1. `SearchContext` stores search text. Debounce waits briefly after typing settles before reading again.
2. File queries contain allowed sort fields/direction, page, limit, and optional search/folder filters.
3. Zod stores parsed query values in `req.validated.query`. Express 5's query getter is not replaced.
4. Prisma applies case-insensitive name filtering, ordering, `skip`/`take`, and a count query.
5. Old reads are cancelled or ignored. They cannot replace newer results or clear a newer loading/error state.
6. Page size and sort changes return to page one. Refresh moves an invalid page back to the last available page.
7. Selection clears when results change, so a batch action does not silently target old hidden rows.

**Follow-up:** Current search is a name substring search, not a full-text engine.
Offset pages are not a frozen snapshot: changing data can move items between
pages. Stronger guarantees need a stable tie-breaker and possibly cursor pagination.

### 12.8 Public and Private Sharing

**Public link:**
1. The owner requests a link. The file gets a random share token and public-link state.
2. A recipient opens `/share/:shareToken` without signing in.
3. Metadata checks return safe information and a short-lived content ticket.
4. Content checks the ticket and current share/deletion state before streaming protected bytes.
5. Revocation clears sharing state. Later requests using the old link/ticket fail.

**Sharing with an account:**
1. The owner supplies the recipient's email or username.
2. The API creates a unique file/user sharing record and can create an in-app notification.
3. The recipient sees “Shared with Me.” Their private content ticket includes their session.
4. Removing that sharing row blocks later recipient requests. Owner access and a separately valid public link remain separate paths.

**Follow-up:** A public share token is a secret carried by the link. Anyone with a
valid link may use it while enabled. It is not a recipient password, and its
content-ticket expiry is not a configurable expiry for the underlying share link.

### 12.9 Preview, Video Seek, and Download

- Text preview requests a byte range and stops reading at 10 KB, even if an upstream ignores that range. Closing it aborts the read.
- Safe image/video/audio/PDF content can preview. Active or unknown types are not freely served as executable pages.
- A seek requests a single byte range. The API validates it, forwards it, checks the provider's partial response, and sets appropriate headers.
- Bad or impossible ranges can return `416`. Provider errors before headers can return `502`/`504`; a broken response after headers may need to close.
- Provider inactivity has a timeout. Client disconnection aborts the upstream request.
- Download checks its ticket, refreshes it once if needed, then starts a native attachment instead of building a complete browser Blob.
- Batch requests start one at a time. The browser controls actual transfer overlap and may ask about multiple downloads.
- Office files download rather than automatically sending their private URL to a third-party viewer.

### 12.10 Trash, Restore, and Permanent Purge

1. Trash collects a selected subtree and marks active items in one transaction.
2. Newly deleted items share a batch ID. Already trashed items keep their earlier deletion history.
3. The Trash view groups nested items under trashed parents while keeping the records.
4. Restore checks the parent and restores the selected batch where appropriate.
5. Purge first stores a marker. Three provider workers delete selected assets outside the database transaction.
6. Successful provider deletion allows row removal. Failures stay visible, charged, and retryable; partial success is not reported as full success.
7. Purging a folder includes its selected descendants. Legacy active contents are rejected rather than silently included.

**Easy analogy:** Trash changes the label on a warehouse box. The box still takes
space. Purge removes the box and then its inventory record. A work marker helps a
later attempt finish if only one step succeeded.

### 12.11 Storage Stats and Notifications

- SQL aggregates add retained bytes and group categories without loading every file body or record into JavaScript for a sum.
- The total includes Trash, tracked avatars, reservations, and deferred cleanup.
- Loading, a real zero, and a failed request are separate states. A failed request is not “your vault is empty.”
- Notification rows are read, marked, and removed through API endpoints. The dropdown refreshes on focus, relevant app events, and a visible-tab interval.
- Toasts are short browser messages. Stored notifications are persistent records. Neither is an email/push service.

### 12.12 Startup, Hosting, and Shutdown

1. Validate required environment values without logging their contents.
2. Production requires HTTPS client/API origins and three different JWT secrets of at least 32 characters.
3. Connect/probe the database before accepting requests. Host DNS settings are used as-is.
4. `/health/live` reports the process. `/health/ready` checks database access with a bounded response deadline and returns `503` during failure/shutdown.
5. SIGTERM/SIGINT stop new traffic, drain active HTTP work within the deadline, stop maintenance, and disconnect the pool.
6. Vercel output derives API/media/frame sources from its API setting, so previews are not tied to one backend hostname.

**Follow-up:** Generated configuration does not prove that hosting applied it.
Check actual hosted headers, cookies, Google origins, private content, and
revocation. A written CI workflow runs only after a push; branch protection is a
separate repository setting.


---

## Module 13: More Questions and Follow-Ups

### Q20: “Why keep file bytes outside PostgreSQL?”

**Say:** “PostgreSQL stores owners, folders, shares, and file information. The
storage provider stores the bytes. Normal record queries do not need to carry
every file body.”

- **Could PostgreSQL store bytes?** Yes. This is a design choice, not a database limitation.
- **What is the cost of using two systems?** They can fail separately, so I need pending work, cleanup records, and safe retries.
- **Why Cloudinary?** It fits the current upload and media flow. A file-focused product could compare S3/R2 and provider costs; I have not proved that Cloudinary is cheapest.

### Q21: “What exactly is a transaction?”

**Say:** “It groups database changes that commit together or roll back. For
example, confirmation should not consume an upload reservation but fail to create
the file record.”

- **Does it automatically fix the quota race?** No. Two transactions can still read the same earlier total. The conflicting work also needs a lock or another safe concurrency design.
- **What lock is used?** `SELECT ... FOR UPDATE` on the owner's User row inside the transaction.
- **Why not lock the whole table?** Unrelated accounts should keep working. A per-account row is a smaller target.

### Q22: “Explain the quota race with numbers.”

**Say:** “Suppose 30 MiB is free and two 20 MiB uploads start. Without a lock, both
see 30 MiB and pass, needing 40 MiB. With the lock, the first reserves 20. The
second then sees only 10 and fails.”

- **What about Trash?** It still holds provider bytes, so it still counts.
- **What about failed avatar cleanup?** The cleanup row keeps the old bytes counted until deletion succeeds.
- **What does a byte quota not cover?** File count, folder count, request volume, download bandwidth, and all temporary provider storage.

### Q23: “What is an idempotent request?”

**Say:** “Repeating it keeps the same intended effect instead of adding another
copy of the work. A repeated successful upload confirmation returns the same file.”

- **How is that enforced?** Unique provider identity, the pending row, and transactional consumption.
- **Is it exactly-once execution?** No. The request may run again. Its effect for that stored identity is made safe to repeat.
- **What if the first response was lost?** A retry can return the existing result.

### Q24: “Why not store quota in a JavaScript variable?”

**Say:** “It disappears on restart, and two API instances would have different
values. The database is the shared source of retained assets and reserved work.”

- **Would a cached total be faster?** Possibly, but every relevant upload, purge, reservation, and avatar change must update it correctly.
- **What if updating the cache fails?** The design needs a repair and consistency plan. A fast wrong number is not a good quota.
- **What is the cost of the current approach?** Aggregate reads and same-account locking. Very busy accounts need measurement.

### Q25: “Where does frontend state live?”

**Say:** “AuthContext holds safe user state. SearchContext holds search text.
ToastProvider holds short messages. Explorer hooks hold results, request state,
and pagination. Dialog and selection state stay close to their screen.”

- **Why not one huge global context?** Most state only belongs to part of the app. Clear ownership makes updates easier to understand.
- **Why a shared explorer?** Root and folder pages had the same list, selection, actions, and dialogs. One implementation keeps fixes consistent.
- **Why still have page wrappers?** A route supplies the folder ID. The shared explorer handles the common behavior while keeping the right heading and breadcrumbs.

### Q26: “What is a stale response?”

**Say:** “The user opens A and then B. B finishes first. If A finishes later, its
old response must not replace B's data.”

- **How do you prevent it?** Abort old reads where possible and allow only the newest request to publish data, errors, and loading completion.
- **Why guard loading too?** An old request must not hide the loading state for a newer request still running.
- **Does abort undo a mutation?** No. The server might already have completed it. Cancellation is not a database rollback.

### Q27: “Why debounce search?”

**Say:** “It waits briefly after typing settles, so every keystroke does not
immediately start another search request.”

- **Is debounce cancellation?** No. Debounce reduces new requests; cancellation and stale guards handle requests already started.
- **Is it throttle?** No. Throttle limits how often something runs during continuous events; debounce waits for a quiet period.
- **Does it protect the API from abuse?** No. Direct clients can skip the frontend, so the server still needs limits.

### Q28: “Why validate parameters if you use Prisma?”

**Say:** “Prisma does not choose which sort fields, page sizes, or body shapes our
product allows. Zod checks the request boundary before a query is built.”

- **What was the Express 5 issue?** `req.query` is a getter. Replacing it can fail; mutating a temporary parsed object is not a reliable fix either.
- **What is used now?** `req.validated.query`, which controllers read after validation.
- **Which bounds exist?** Up to 100 files per list page and 100 selected IDs for batch Trash. That does not mean every selected folder contains at most 100 descendants.

### Q29: “Why not show an empty list on error?”

**Say:** “A failed read does not prove that the vault is empty. I show an error and
a retry action instead of misleading the user with empty data or zero storage.”

- **Should old data always disappear?** No. Known data can stay with an error where appropriate. But a previous folder should not appear as the new folder.
- **What if deletion empties the last page?** Refresh counts and move to the last available page.
- **Why clear selection when results change?** A batch action should match the items the user currently sees, not hidden old selections.

### Q30: “Why does a dialog need more than a backdrop?”

**Say:** “The visual box is only part of it. A keyboard or screen-reader user needs
a name, focus inside it, a close action, and focus returned to the opener.”

- **What is focus trapping?** Tab stays within the active dialog rather than reaching controls behind it.
- **What does inert do?** It temporarily makes a background branch unavailable for normal interaction and focus.
- **How was it checked?** React DOM tests check focus/Escape behavior; browser tests include scoped axe checks. This is not a full screen-reader or physical-device certification.

### Q31: “Why could one dropped file start two uploads?”

**Say:** “The same drop can travel from the modal to a window listener. Both might
handle it. The modal now owns that event, and the global uploader yields while a
dialog is open.”

- **Why keep global drop?** It is useful when no dialog owns the action. Clear ownership fixes the conflict.
- **How does a cancelled batch finish?** Every job reaches a terminal state, active workers settle, and completion fires once.
- **What if late progress arrives?** It must not update a cancelled item or change the cancelled count.
- **Can queue order be changed without a mouse?** Before upload, items support Alt+Up/Down as well as drag reordering.

### Q32: “How do notifications work?”

**Say:** “They are database rows shown in a dropdown. The browser reads them on
focus, related app events, and a visible-tab interval. Users can mark or remove
them.”

- **Are these WebSocket push events?** No. Do not call them real-time push.
- **Why poll?** It is simple for this app. The trade-offs are repeat requests and some delay.
- **What would push need?** Compare SSE or WebSockets, define sign-in and reconnect behavior, and keep a reliable stored event history.

### Q33: “What do your tests actually prove?”

**Say:** “Each layer answers a different question. Small tests check guards and
helpers. jsdom runs React DOM behavior. PGlite checks migration SQL. Temporary
PostgreSQL runs real Prisma transactions. Browser tests exercise the built app.”

- **Why not only mocks?** A fake database can miss real constraints and row-lock behavior.
- **Why not only browser tests?** They are slower and make small failures harder to locate.
- **What is mocked in browser tests?** The Google/storage boundaries. The frontend, API routes, cookies, and database queries run locally for real.
- **What remains unproved?** Real provider settings, hosted cross-site cookies, physical devices, a complete accessibility audit, and production load.

### Q34: “What is an index, and why choose one?”

**Say:** “It is an extra lookup structure that helps certain queries find rows
without scanning everything. It costs space and adds work to writes.”

- **Which ones matter here?** Owners, parent/folder IDs, owner plus deletion state, unique provider IDs, sharing keys, and session/expiry indexes.
- **Why not add a search index immediately?** Inspect the query plan and workload first. A normal B-tree does not automatically speed every substring search.
- **What is EXPLAIN ANALYZE?** It runs a query and reports the plan and actual work. It is real work, so our check uses disposable data.
- **What did you measure?** A 10,000-file, 100-account listing selected the existing indexes. It is not proof for every query or a huge production dataset.

### Q35: “How do you start and stop the server safely?”

**Say:** “Validate settings and database access before accepting requests. Expose
health checks. On shutdown, stop new traffic, give active requests a deadline to
finish, stop maintenance, and close the database pool.”

- **Why separate health endpoints?** A process can be alive while its database is unavailable.
- **Why not force public DNS?** The hosting environment may need its own resolver settings.
- **Does dns.setServers change every lookup?** No. It affects resolver APIs, not every OS-backed lookup. Do not claim it controls all DNS traffic.
- **Does shutdown undo an in-flight provider call?** No. It controls process resources; remembered work and retries still handle partial business operations.

### Q36: “Why must frontend CSP allow the API origin?”

**Say:** “Private image, media, and PDF URLs point to the API. If the frontend
allows only Cloudinary, the browser may block those URLs even when the API allows
the user to read the file.”

- **What is the fix?** Generate relevant source lists from the configured API origin instead of one hardcoded backend hostname.
- **Does CORS replace CSP?** No. They answer different browser security questions.
- **How do you verify hosting?** Check generated output and actual hosted response headers. A local build does not prove the host applied the settings.

### Q37: “Why DATABASE_URL and DIRECT_URL?”

**Say:** “The running API uses the pooled Neon URL. Prisma migration commands use
the direct URL. They serve different jobs.”

- **Why pool connections?** Too many open database connections can exhaust limits and cost resources.
- **What about transactions?** The adapter must keep the transaction on its proper connection. The account lock belongs to that transaction.
- **Can these URLs go in the frontend?** No. Only public values belong in VITE variables. Database URLs and signing/storage secrets stay on the server.

### Q38: “What does CI do?”

**Say:** “It runs repeatable checks on pushes and pull requests: tests, lint, build,
Prisma, dependency advisories, and desktop/mobile browser journeys. Failure traces
help investigate a broken browser run.”

- **Does writing YAML mean GitHub ran it?** No. It runs after a push. Branch protection is a separate setting.
- **Does npm audit prove security?** No. It checks known dependency advisories, not every application or configuration issue.
- **Why npm ci?** It installs from the lockfile and catches mismatches, making installs more repeatable.

### Q39: “How would you debug ‘my upload disappeared’?”

**Say:** “I would find which step failed: signing, provider upload, confirmation,
or refreshing the screen. I would use safe request information instead of logging
the user's token or file contents.”

- **What would you inspect?** Pending record, namespace, provider result, file record, confirmation response, and current folder/search/page filters.
- **Could it be a UI race?** Yes. A file may exist while an older response replaces newer results. The latest-request guard prevents that case.
- **Would you delete and retry?** Not blindly. The asset could already belong to a confirmed file.

### Q40: “What limits would you admit honestly?”

**Say:** “The project has useful reliability checks, but I have not proved a large
production scale or a complete security guarantee. I separate built behavior,
hosting checks, and future work.”

- **Product gaps:** no passcoded/configurable-expiry links, email verification, password recovery, self-service account closure, or end-to-end encryption.
- **Engineering limits:** per-instance rate limiting, account-wide folder metadata, offset paging, and no shared distributed cleanup worker service.
- **Verification limits:** external provider substitutes in browser tests, scoped accessibility checks, and no measured production SLA.
- **How should improvements be phrased?** “This works and is tested locally. This needs live checks. This other part is a future design.”


---

## Module 14: Quick Revision and Honest Answers

### Short definitions in easy words

| Term | What it means here |
| :--- | :--- |
| API | Server endpoints the browser calls to read or change data. |
| Metadata | File information: name, owner, size, type, and provider ID. |
| Authentication | Checking who the caller is. |
| Authorization | Checking what this caller may do to this particular item. |
| Tenant isolation | Keeping one user's private records separate from another user's access. |
| IDOR | A broken access check where changing an item ID exposes another user's data. |
| Hash | A one-way value calculated from input. It is not encryption that can be decrypted. |
| Bcrypt | A slow password-hashing method that makes repeated password guesses more expensive. |
| SHA-256 | A fast hash used here for complete high-entropy refresh credentials and the selected provider-signature algorithm. |
| JWT claims | Token fields such as user ID, session ID, purpose, and expiry. A signed JWT is not automatically encrypted. |
| HttpOnly | A cookie flag that prevents normal page JavaScript from reading the cookie value. |
| Secure cookie | A cookie intended to be sent over HTTPS, not plain HTTP. |
| SameSite | Cookie rules for cross-site requests. It does not replace all other request checks. |
| Transaction | Database changes that commit together or roll back together. |
| Atomic | The relevant change completes as one unit or does not commit. Say which unit you mean. |
| Row lock | Makes another conflicting database change wait for this transaction. |
| Serializing writes | Making conflicting changes take turns so each sees the previous committed result. |
| ACID | Database transaction properties: all-or-nothing work, valid rules, isolation, and committed data surviving failures under the database's guarantees. |
| MVCC | PostgreSQL keeps row versions so ordinary reads can see a suitable snapshot while other work changes data. |
| Reservation | Space set aside before an upload finishes. |
| Race condition | Timing of two pieces of work changes the result. |
| Idempotent | Repeating an operation keeps the same intended effect instead of duplicating it. |
| Debounce | Wait for a burst of typing/events to settle before starting work. |
| Backpressure | Read a stream more slowly when the next step cannot accept bytes fast enough. |
| Proxy | The API fetches and passes bytes between the provider and browser. |
| Durable work | A work record survives a process restart. |
| Reconciliation | Find partly finished work and make stored records/provider state agree again. |
| Primary key | The unique database row identifier. |
| Foreign key | A database rule requiring the referenced row to exist; it does not prove ownership. |
| Index | An extra lookup structure that can help some reads and adds storage/write cost. |
| B-tree | A common database index structure that keeps searchable keys organized. |
| CTE | A named part of a SQL query. A recursive CTE can walk a hierarchy; it is a possible future approach here. |
| Migration | A saved, ordered schema change that another installation can apply. |
| Connection pool | Reuses a bounded set of database connections instead of opening one for every request. |
| Origin | Scheme, host, and port, such as `https://app.example.test`. A different port is a different origin. |
| CORS | Browser rules for reading certain responses across origins. |
| CSRF | Another website causing unwanted authenticated requests with the user's browser credentials. |
| CSP | Response headers limiting which sources/content the browser may use. |
| XSS | Unwanted script running as part of a trusted page. |
| Polling | Asking the server for updates repeatedly. |
| SSE / WebSockets | Ways to keep a connection for updates; they are future options, not current notification behavior. |
| O(N) | Work grows roughly with N items. Say whether N means files, folders, rows, or something else. |
| O(H), O(F) | H is tree height; F is folder count. Include loading/building costs, not only the final pointer walk. |
| SLA | A service promise. Passing local tests does not create an uptime or latency promise. |

### Answers to avoid, and better wording

| Avoid saying | Say this instead |
| :--- | :--- |
| “My server uses zero memory.” | “Direct upload avoids a complete upload buffer in the API. Requests and streams still use resources.” |
| “A transaction fixed every race.” | “The account row lock makes conflicting checks/writes take turns inside the transaction.” |
| “JWT means fully stateless.” | “Our JWTs refer to stored sessions because we need revocation.” |
| “HttpOnly prevents all XSS.” | “It hides the cookie value from page JavaScript, but injected code could still act as the user.” |
| “CORS prevents CSRF.” | “We separately check mutation origins.” |
| “My share link expires after one hour.” | “Its content ticket lasts one hour. An active share link can request another.” |
| “Cloudinary is in my SQL transaction.” | “The two systems need remembered work and safe retries.” |
| “Every folder move is O(1).” | “The pointer update is one row. Validation and traversal have other costs.” |
| “A client hash proves the file belongs to a user.” | “A hash is not proof of ownership. Future deduplication needs separate privacy and access design.” |
| “We have a backup, so recovery works.” | “A restore procedure must also be exercised and checked.” |
| “CI passed because I wrote a workflow.” | “A hosted result exists after GitHub actually runs it.” |
| “Accessibility is completely solved.” | “We verified named keyboard/dialog behavior and scoped rules; more assistive-tool/device checks remain.” |

### If you do not know an answer

> “I do not want to guess. The current project does ___. For that change, I would
> first check ___, measure ___, and test ___.”

This is better than inventing a feature or a performance result. You can also say:
> “I have not built that part yet. I can explain how I would approach it.”

### A practical code map

You can understand the flows from this guide. These paths help if an interviewer
opens the repository and asks where a behavior lives.

| Topic | Main files |
| :--- | :--- |
| Route and middleware order | `server/src/app.js`, `server/src/routes/` |
| Login, passwords, sessions | `server/src/controllers/auth.controller.js`, `server/src/utils/sessions.js`, `server/src/middlewares/auth.middleware.js` |
| Upload and quota | `server/src/controllers/file.controller.js`, `server/src/utils/storage.js`, `server/src/utils/userTransaction.js` |
| Provider signing, verification, deletion | `server/src/utils/cloudinary.upload.js` |
| Private/public file content | `server/src/controllers/content.controller.js`, `server/src/utils/fileDelivery.js`, `server/src/utils/streamFile.js` |
| Hierarchy and Trash | `server/src/controllers/folder.controller.js`, `server/src/utils/folderTree.js`, `server/src/utils/trash.js` |
| Data models and migrations | `server/prisma/schema.prisma`, `server/prisma/migrations/` |
| Shared explorer | `client/src/components/explorer/VaultExplorer.jsx`, `client/src/hooks/useFiles.js`, `client/src/hooks/useFolders.js` |
| Stale reads | `client/src/hooks/useLatestRequest.js` |
| Upload queue and preview/download | `client/src/components/file/UploadModal.jsx`, `client/src/utils/uploadQueue.js`, `client/src/utils/content.js`, `client/src/utils/download.js` |
| Browser refresh and user state | `client/src/api/sessionRefresh.js`, `client/src/context/AuthContext.jsx` |
| Dialog and menu keyboard behavior | `client/src/hooks/useDialog.js`, `client/src/hooks/useMenuKeyboard.js` |
| Startup, health, shutdown | `server/server.js`, `server/src/config/environment.js`, `server/src/utils/serverLifecycle.js`, `server/src/utils/health.js` |
| Hosting and automated checks | `client/scripts/security-headers.js`, `client/scripts/build-vercel.js`, `.github/workflows/checks.yml` |
| Test evidence | `server/test/`, `client/test/`, `client/e2e/` |

### Final practice session

- [ ] Give the 30-second project introduction without reading it.
- [ ] Walk through an upload, including reservation and confirmation retry.
- [ ] Draw the browser/API/database/provider flow and say who stores bytes.
- [ ] Explain authentication and authorization separately.
- [ ] Use numbers to explain two competing uploads and the lock.
- [ ] Explain password change, refresh conflicts, logout, and ticket revocation.
- [ ] Explain a folder loop, separate deletion batches, and a failed purge.
- [ ] Explain a stale response and why an error is not an empty result.
- [ ] Explain which tests use mocks, real PostgreSQL, and a browser.
- [ ] Explain startup checks, health, shutdown, migrations, and frontend CSP.
- [ ] Give one trade-off for each major design choice.
- [ ] Separate what is built, what needs live checks, and what is only a future idea.

**Start with the simple answer. Add technical detail when the interviewer asks the
follow-up. You do not need to use every technical term in the first sentence.**
