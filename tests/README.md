# Phase 1 Smoke Tests

This suite covers the first Phase 1 critical-path smoke checks for Fotryx:

- guest microsite load
- guest gallery access
- RSVP submission
- guest photo upload
- admin login and save action
- couple login and save action
- photographer login and save action

## Recommended Run

Use the isolated smoke stack instead of the default local ports:

- backend: `http://127.0.0.1:8001`
- frontend: `http://127.0.0.1:3001`
- frontend build output: `NEXT_DIST_DIR=.next-smoke-*`

From `microsite-frontend`:

```bash
npm run test:smoke:local
```

That command will:

- start an isolated backend with a dedicated local SQLite smoke database
- build the frontend against that backend using a fresh `.next-smoke-*` directory
- start the frontend on `3001`
- verify the seeded microsite slug `sudharshan-weds-renusree`
- run the full Playwright smoke suite
- stop the temporary backend and frontend processes when the run finishes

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
