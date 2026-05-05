# microsite-frontend

Frontend application for Fotryx wedding microsites, a cinematic couple website platform with RSVP, events, gallery, announcements, guest uploads, wishes, and portal management flows.

## Backend connection

Set the backend API URL in `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

For the most reliable local smoke validation, use the isolated smoke stack:

```bash
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001
NEXT_DIST_DIR=.next-smoke-<run>
```

The microsite slug page fetches content from:

- `GET /api/microsites/{slug}/content`

Portal routes:

- `/admin/login`
- `/admin/[slug]/dashboard`
- `/couple/login`
- `/couple/[slug]/dashboard`
- `/photographer/login`
- `/photographer/dashboard`

## Auth architecture

- Portal areas redirect unauthenticated users to the correct login screen.
- JWT access tokens are stored in `HttpOnly` cookies rather than browser storage.
- Authenticated requests use Next.js proxy route handlers under `/api/admin/*`, `/api/couple/*`, and `/api/photographer/*`.
- Portal clients retry once after `401` by refreshing the session automatically.

## Getting started

Run the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Build checks

```bash
npm run typecheck
npm run lint
```

## Smoke checks

Run the codified local smoke workflow from `microsite-frontend`:

```bash
npm run test:smoke:local
```

This starts an isolated backend on `127.0.0.1:8001`, builds and starts the frontend on `127.0.0.1:3001`, and runs the Phase 1 Playwright smoke suite against the seeded local stack.
