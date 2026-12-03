# VaultDrive frontend

React 19 and Vite 8 client for VaultDrive. See the [project README](../README.md)
for features, architecture, and API behavior, and the [deployment guide](../docs/DEPLOYMENT.md)
for hosting and release instructions.

Use Node.js 24 or later. Run `npm ci`, copy `.env.example` to `.env`, and configure
the public API base URL and Google client ID. Start the API, then run `npm run dev`.
Never put server credentials or JWT secrets in `VITE_` environment variables.

- `npm test`: React/DOM, request, session, queue, and content helper regressions.
- `npm run lint`: source checks.
- `npm run build`: production files in `dist`.
- `npm run build:vercel`: Vercel static output and API-derived security headers;
  requires an HTTPS `VITE_API_URL` ending in `/api/v1`.
- `npm run test:e2e`: Chromium desktop/mobile journeys with real API routes,
  disposable PostgreSQL, test storage/Google substitutes, and scoped axe checks.
  Install Chromium first and build with `VITE_API_URL=http://localhost:3001/api/v1`.

Dashboard and folder routes use the same explorer component. Shared request and
dialog hooks handle stale data, retry states, focus, and keyboard interactions.
Tests create only disposable local data and do not require production credentials.

## Interface development

Run `npm run dev` and open `/__design` for the development-only component gallery.
It demonstrates light and charcoal surface contexts together, form validation,
keyboard menus/tabs/dialogs, feedback, font specimens, and reduced motion without
calling the API. Gallery JavaScript and styles are excluded from production builds.

Shared primitives live in `src/components/ui/foundations.jsx`, `overlays.jsx`,
and `feedback.jsx`; tokens and control styles are in `src/styles/foundations.css`.
Use `.vd-design` for the shared type/focus rules and `.vd-surface` for a surface;
`data-surface="charcoal"` selects the dark contextual palette. This is one mixed
appearance, not separate theme modes. Routes awaiting migration use `.legacy-ui`
to keep their existing colors readable.

Manrope Latin and Latin Extended WOFF2 subsets are self-hosted, with licence and
source hashes under `public/fonts/`. Other scripts use the system fallback.
`npm run test:foundations` runs isolated Chromium desktop/tablet/mobile component
checks against a temporary Vite server; it does not require PostgreSQL or an API.
