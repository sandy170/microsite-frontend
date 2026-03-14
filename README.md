# frontend-repo-publish

Frontend application for public Fotryx wedding microsites.

## Backend connection

Set the backend API URL in `.env.local`:

```bash
NEXT_PUBLIC_API_URL=https://api.fotryx.com
```

Also set the reserved control-plane hosts:

```bash
NEXT_PUBLIC_MAIN_HOST=fotryx.com
NEXT_PUBLIC_ADMIN_HOST=admin.fotryx.com
NEXT_PUBLIC_COUPLE_HOST=couple.fotryx.com
NEXT_PUBLIC_PHOTOGRAPHER_HOST=photographer.fotryx.com
NEXT_PUBLIC_API_HOSTNAME=api.fotryx.com
```

This app serves:

- `*.fotryx.com`
- custom domains such as `abc.com`

The microsite host resolves content from:

- `GET /api/microsites/{slug}/content`

## Getting started

Run the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

In production, this app should not serve:
- `fotryx.com`
- `admin.fotryx.com`
- `couple.fotryx.com`
- `photographer.fotryx.com`
- `api.fotryx.com`

## Build checks

```bash
npm run typecheck
npm run lint
```
