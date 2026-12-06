# Phase 5B/C — authentication pages

December 6, 2026. Both sign-in and registration are implemented from the approved [authentication reference](references/auth-approved.png). Landing remains intact; public sharing and legal/404 redesigns remain pending.

## Delivered

Shared AuthLayout uses a charcoal brand/art panel and pearl form panel, self-hosted Manrope, purple pill actions, useful placeholders, visible focus and normal page scrolling. Phones and tablets prioritize the form and omit the large decorative artwork. The generated folder/coast still life is stored locally at `client/public/images/auth/folders-still-life.jpg` (1536×1024, 228,888 bytes); its edges blend into the charcoal panel. It stays still to avoid repeating entrances or distracting from credentials. No dependency was added.

Login uses “Welcome back.”; registration uses “Your vault starts here.” Both reuse the foundation TextField, PasswordField and Button controls. Input IDs, autocomplete and API payloads remain compatible; registration preserves initial `?email=` prefill. Successful authentication enters My files. Already authenticated visitors also return there.

Existing server rules govern presentation checks: username 3–30 letters/numbers/underscores, registration password at least 6 characters and at most 72 UTF-8 bytes. Login accepts existing passwords rather than imposing the registration minimum. No new password complexity or recovery/email feature was introduced.

Field-specific validation, duplicate-email/username messages, connection errors, incorrect credentials, temporary service failure, pending submission and Google failure have distinct feedback. Initial validation focuses the first invalid field; editing a field does not jump focus to another error. Error summaries remain accessible. Password paste and managers work. Form and Google actions share a request lock; stale component callbacks cannot navigate or update local UI after leaving.

Google remains the official SDK button with an outlined pill theme. Its requested width follows the available container using ResizeObserver, rather than clipping a fixed-width iframe. When email or Google verification is pending, competing controls are disabled/inert. Missing configuration shows an email fallback. No client secrets or local environment files were committed.

## Verification

- `node --test client/test/auth-form.test.js`: 3 passed. Covers username/password byte boundaries, existing short login passwords, duplicate/validation errors, network/credential distinctions, Google verification failure and malformed error payloads.
- `npm --prefix client run test:auth`: 9 passed across desktop 1440px, tablet 768px and phone 390px. Includes both forms, password visibility/autocomplete, scoped axe checks, prefill, validation/focus, preserved input, duplicate errors, network/pending states, mutually exclusive Google/email callbacks, narrow 320px layout and reduced motion.
- Real isolated API browser journey: 2 passed, desktop/mobile. Registers a new disposable account, signs out, confirms duplicate-account feedback, checks invalid credentials and successfully signs in. Uses temporary PostgreSQL and existing provider substitutes; no real user accounts/assets changed.
- Standard production build and full client lint passed. Focused layout/placeholder checks were repeated after final artwork refinements: 3 passed at desktop/tablet/phone widths, with updated captures.

The screenshots use a test substitute for Google's SDK network rendering. Actual OAuth consent/account selection is not automated or certified by these checks. They also do not certify every mobile software keyboard, browser extension or provider failure. Full unrelated regression/database suites were not repeated for this scoped presentation change.

## Renders

- Sign-in: [desktop](phase-5-auth/login-auth-desktop.png), [tablet](phase-5-auth/login-auth-tablet.png), [phone](phase-5-auth/login-auth-mobile.png)
- Registration: [desktop](phase-5-auth/register-auth-desktop.png), [tablet](phase-5-auth/register-auth-tablet.png), [phone](phase-5-auth/register-auth-mobile.png)

Independent visual review found no blocking desktop/tablet/mobile layout issue. The optional visible artwork edge was softened after review. The forms retain an explicit focused password outline in interaction captures. No motion playback claim is based on still images.

Public file sharing is the next planned redesign, followed by Terms, Privacy and 404. Phase 5 and Phase 6 remain incomplete until those steps and their final review finish. README describes the product normally; verification stays here. The interview guide is unchanged. No commit, push or deployment was performed.

Subsequent completion: [Phase 5 is now complete](PHASE_5_COMPLETION.md). User review also exposed a legacy autofill rule turning a focused login input black; the legacy selector now excludes migrated foundation fields. Three forced-autofill browser regression checks passed across desktop/tablet/phone sizes. Phase 6 remains next.

Suggested commit:

```text
feat: redesign sign-in and registration with a shared auth layout
Preserve validation and Google sign-in; add clear placeholders and error states.
```
