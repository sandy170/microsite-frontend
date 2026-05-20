# Phase 1 Smoke Tests

This suite covers the first Phase 1 critical-path smoke checks for Fotryx:

- guest microsite load
- guest gallery access
- RSVP submission
- guest photo upload
- admin login and save action
- couple login and save action
- photographer login and save action
- mobile guest flow guardrails for RSVP, gallery browsing, upload guidance, and horizontal overflow

## Recommended Run

Use the isolated smoke stack instead of the default local ports:

- backend: `http://127.0.0.1:8001`
- frontend: `http://127.0.0.1:3001`
- frontend dev output: `NEXT_DIST_DIR=.next-smoke-*`

From `microsite-frontend`:

```bash
npm run test:smoke:local
```

For release confidence, prefer the repo-level Phase 2 gate. It uses clean release-gate ports and refuses to reuse stale local services:

```bash
powershell -ExecutionPolicy Bypass -File ../scripts/run-phase-2-release-gate.ps1
```

That command will:

- start an isolated backend with a dedicated local SQLite smoke database
- start the frontend dev server using a fresh `.next-smoke-*` directory
- write smoke uploads into `.smoke-local/uploads-*`
- verify the seeded microsite slug `sudharshan-weds-renusree`
- run the full Playwright smoke suite
- stop the temporary backend and frontend processes when the run finishes

For a production-build smoke pass, use:

```bash
npm run test:smoke:local:prod
```

Run this less frequently on Windows because Next production builds can hit transient filesystem `EPERM` rename/spawn failures in custom `.next-smoke-*` directories.

## Focused Delivery Smoke

For the photographer gallery delivery workflow, use the focused command during implementation:

```bash
npm run test:smoke:local:delivery
```

That runs only the release-drift/admin-timeline Playwright check on desktop Chromium. Use the full `test:smoke:local` suite for release candidates, not every inner-loop change.

Record release-candidate results and any skipped checks in `docs/phase-2/PHASE_2_RELEASE_CONFIDENCE_LOG.md`.

This avoids two common reliability issues:

- `127.0.0.1:8000` may already be serving a different local app
- the default `.next` directory may be locked by another Next.js process

## Default seeded accounts

- admin: `admin@fotryx.com`
- couple: `couple@fotryx.com`
- photographer: `studio@fotryx.com`
- password: `change-me-now`

## Manual Run

```bash
npm run test:smoke
```

Optional environment overrides:

- `PLAYWRIGHT_BASE_URL`
- `SMOKE_MICROSITE_SLUG`
- `SMOKE_ACCESS_CODE`
- `SMOKE_ADMIN_EMAIL`
- `SMOKE_COUPLE_EMAIL`
- `SMOKE_PHOTOGRAPHER_EMAIL`
- `SMOKE_SHARED_PASSWORD`

For manual runs, point Playwright at the isolated frontend:

```bash
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3001
```
