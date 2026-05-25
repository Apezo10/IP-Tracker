# IP Tracker

Encrypted, local-first network monitoring for private LAN/Wi-Fi networks you own or are explicitly authorized to monitor.

## What This MVP Includes

- Local Monitor web app bound to `127.0.0.1`
- Remote auth server with registration, login, session refresh, password reset, admin user controls, and auth audit events
- React dashboards for the Local Monitor and Admin Console
- Private-network scanning guardrails that block public internet ranges
- Network adapter selection with warnings for VPN and virtual adapters
- Device table with status, trust state, label, IP, MAC, hostname, manufacturer, open ports, first seen, and last seen
- Clickable topology view and device detail drawer
- Unknown-device and newly-open-port event history
- Local encrypted JSON backup export/import and CSV report export
- Per-user local storage separation
- 24-hour offline auth cache after successful login
- Auto-lock after 30 minutes of inactivity
- Render deployment config for the auth server
- GitHub Actions CI for lint, typecheck, tests, and builds

Local LAN scan data stays on the user's computer. The remote auth server stores account, session, password reset, admin, and auth audit data only.

## Repository Layout

```text
apps/
  auth-server/       Remote auth API, admin UI, Postgres integration, Render config
  local/             Local monitor API, scanner, local UI, backup/export flows
packages/
  shared/            Shared types and network range validation
scripts/
  package-local.mjs  Local packaging helper
.github/workflows/   CI workflow
```

## Requirements

- Node.js 22 or newer
- npm
- PostgreSQL for the remote auth server
- Resend account/API key for password reset email

## Quick Start

Install dependencies:

```bash
npm install
```

Copy environment templates:

```bash
cp apps/auth-server/.env.example apps/auth-server/.env
cp apps/local/.env.example apps/local/.env
```

Edit the copied `.env` files with your values.

Run the auth server:

```bash
npm run dev:auth
```

Run the local monitor:

```bash
npm run dev:local
```

The local monitor listens only on `127.0.0.1`. In packaged mode, `PORT=0` lets the OS choose an available localhost port.

## Environment Variables

### `apps/auth-server/.env`

```env
DATABASE_URL=postgres://user:password@localhost:5432/ip_tracker_auth
ADMIN_EMAIL=admin@example.com
SESSION_SECRET=change-me-to-a-long-random-value
RESEND_API_KEY=re_xxxxxxxxx
PASSWORD_RESET_FROM="IP Tracker <security@example.com>"
PUBLIC_AUTH_BASE_URL=https://auth.example.com
PORT=8080
```

### `apps/local/.env`

```env
AUTH_SERVER_URL=https://auth.example.com
PORT=0
```

For local development, point `AUTH_SERVER_URL` at the local auth server URL.

## Scripts

```bash
npm run dev:auth        # Start auth server in watch mode
npm run dev:local       # Start local monitor in watch mode
npm run lint            # TypeScript lint check for all workspaces
npm run typecheck       # TypeScript typecheck for all workspaces
npm test                # Run tests
npm run build           # Build all workspaces
npm run package:local   # Build a local bundle
```

## Deploying The Auth Server

`apps/auth-server/render.yaml` contains a Render service definition for the remote auth server. Configure the production environment variables in Render, connect a PostgreSQL database, and deploy behind HTTPS.

The admin console is served by the auth backend at:

```text
/admin
```

The first account matching `ADMIN_EMAIL` receives admin access.

## Authorized Use

This project is for private networks only. It blocks public internet ranges by design and requires an authorized-use confirmation before scanning. Do not use it against networks you do not own or do not have explicit permission to monitor.

## GitHub Notes

The repo is ready to upload with generated folders excluded:

- `node_modules`
- `dist`
- `dist-ui`
- `.env`
- local database files
- coverage and Vite cache output

Use the included `.gitignore` and commit the source, config templates, lockfile, and CI workflow.
