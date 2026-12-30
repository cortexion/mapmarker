# Map Marker

Map Marker is a bilingual, full-stack application for creating and sharing
interactive maps. Visitors can browse maps without signing in, add places, and
manage maps or markers when the API confirms that their client IP has the
required permissions. This application has these regions:
- Finland
- The Nordic countries
- The United States
- Australia and New Zealand

## Technology

- **API:** NestJS 12, Prisma ORM 7, PostgreSQL, class-validator
- **Web:** Next.js 16, React 19, Tailwind CSS 4, next-intl
- **Maps:** Leaflet and React Leaflet
- **Workspace:** pnpm 12

The interface is available in Finnish and English. Leaflet maps render in the
browser, and map and marker data comes from the API.

## Repository structure

```text
packages/
  apps/
    api/                 NestJS API, Prisma schema, migrations, tests
    web/                 Next.js application and localized messages
README.md                Setup and development guide
pnpm-workspace.yaml      pnpm workspace configuration
```

## Prerequisites

- Node.js 22 LTS (22.12 or newer)
- pnpm 12.15.0
- PostgreSQL 14 or newer

Check the installed tools:

```sh
node --version
pnpm --version
```

## Install

From the repository root:

```sh
pnpm install
```

## PostgreSQL and environment

Create a PostgreSQL database for local development, for example:

```sql
CREATE DATABASE map_marker;
```

Copy the safe example files and update the database connection string:

```powershell
Copy-Item packages\apps\api\.env.example packages\apps\api\.env
Copy-Item packages\apps\web\.env.example packages\apps\web\.env.local
```

The API configuration is in `packages/apps/api/.env`:

| Variable | Purpose | Default/example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection used by Prisma | `postgresql://USER:PASSWORD@localhost:5432/map_marker?schema=public` |
| `PORT` | API listening port | `3001` |
| `TRUST_PROXY` | Comma-separated trusted proxy IPs or specific CIDR ranges | Empty (forwarded headers are ignored) |
| `CORS_ORIGIN` | Comma-separated exact allowed browser origins | `http://localhost:3000` |

The web configuration is in `packages/apps/web/.env.local`:

| Variable | Purpose | Default/example |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | API base URL used by the browser | `http://localhost:3001` |

`NEXT_PUBLIC_API_URL` is public browser configuration; never put credentials in
it. Never commit `.env` or `.env.local` files. The checked-in `.env.example`
files contain placeholders only.

### Trusted proxy configuration

Leave `TRUST_PROXY` empty for direct local development. In a deployment behind a
proxy, set it only to the exact proxy IP addresses or specific CIDR ranges.
Forwarded client-IP headers are ignored unless the connecting peer is trusted.
Wildcard and all-address ranges are rejected. Configure the proxy to overwrite
or correctly append forwarding headers; do not trust arbitrary client-provided
values.

Map and marker ownership is based on the normalized client IP, not an account.
People behind the same NAT, VPN, or corporate proxy may share permissions, and
an IP address can change. The API remains authoritative for all permission
checks. Creator IPs are stored for that purpose but are omitted from API
responses and sanitized error logs.

## Database migrations and Prisma

The checked-in initial migration creates the `Map` and `Marker` tables,
constraints, indexes, and cascade relation for an empty database. After
configuring `DATABASE_URL`, apply migrations to a fresh local database:

```sh
pnpm --filter @map-marker/api prisma:migrate:deploy
pnpm --filter @map-marker/api prisma:generate
```

During development, create and apply a migration for schema changes with:

```sh
pnpm --filter @map-marker/api prisma:migrate:dev
```

For deployment, apply only reviewed, checked-in migrations:

```sh
pnpm --filter @map-marker/api prisma:migrate:deploy
```

Validate the schema with:

```sh
pnpm --filter @map-marker/api prisma:validate
```

The Prisma 7 datasource URL is configured in `packages/apps/api/prisma.config.ts`;
the runtime client uses Prisma's PostgreSQL adapter. Do not run the initial
migration against a database that already contains these tables unless its
schema has been checked. If its schema matches exactly and it has no conflicting
migration history, baseline it with
`pnpm --filter @map-marker/api exec prisma migrate resolve --applied 20261228183000_init`.
If migration history already exists, restore the corresponding migration files
instead of adding a second initial migration. Do not reset or recreate a
database containing data as a shortcut.

Map deletion through the API sets `deletedAt` and preserves its markers.
Markers are physically deleted only through the marker-delete operation.

One good example provider to use is neon.tech (used by this project).

## Run the application

With PostgreSQL running, the API environment configured, and the migrations
applied, start both apps from the repository root:

```sh
pnpm dev
```

The workspace starts the applications in parallel:

- Web: <http://localhost:3000/en> (English) or <http://localhost:3000/fi> (Finnish)
- API: <http://localhost:3001>

The API's default port is `3001`; the web app's default port is `3000`. To run
one app separately:

```sh
pnpm --filter @map-marker/api dev
pnpm --filter @map-marker/web dev
```

Stop development servers with Ctrl+C.

## Build, lint, formatting, and tests

Run the workspace commands from the root:

```sh
pnpm build
pnpm lint
pnpm format
```

The root `format` command runs the API's Prettier script; the web package
currently has no separate formatter script.

The API test command builds the API and runs its Node test suite:

```sh
pnpm --filter @map-marker/api test
```

The web package currently has lint and production-build checks but no separate
automated test suite. `pnpm build` runs Next.js production compilation, which
also performs its TypeScript check. The API Nest build performs its TypeScript
compilation. Prisma validation and generation commands are documented above.

## Deploy on Render

The repository pins Node `22.12.0` in `.node-version`, which is supported by
Prisma 7. The root package also declares compatible Node 22 and 24 ranges. Leave
Render's `NODE_VERSION` unset or set it to `22.12.0`. pnpm allows the native
install scripts required by Prisma, Next.js/SWC, and Parcel's watcher through
`pnpm-workspace.yaml`.

Create a Render Postgres database and two **Web Services**, all in the same
region. Set each service's root directory to the repository root to make the
workspace manifest and lockfile available.

**API service**

- Build command:

  ```sh
  pnpm install --frozen-lockfile && pnpm --filter @map-marker/api build
  ```

- Start command: `pnpm --filter @map-marker/api start:prod`
- Set `DATABASE_URL` to the Render database's internal URL,
  `CORS_ORIGIN` to the exact public web-service origin (scheme and hostname,
  no trailing slash), and `TRUST_PROXY` only if trusted proxy ranges have been
  verified. Render supplies `PORT`. `WEB_ORIGIN` is accepted as a legacy
  fallback if `CORS_ORIGIN` is unset.
- For a new, empty Render database, use pre-deploy command
  `pnpm --filter @map-marker/api prisma:migrate:deploy`.

Do not run the initial migration against a database with existing tables or
unmatched migration history before safely reconciling and baselining it.

**Web service**

- Build command:

  ```sh
  pnpm install --frozen-lockfile && pnpm --filter @map-marker/web build
  ```

- Start command:
  `pnpm --filter @map-marker/web exec next start --hostname 0.0.0.0 --port "$PORT"`
- Set `NEXT_PUBLIC_API_URL` before the build to
  `https://<api-service>.onrender.com`, without an `/api` path.

Use the actual service origins. Never commit `.env` files or put secrets in
source control. Ownership is IP-based, not account-based; review trusted-proxy
handling before relying on IP ownership in a public deployment.

## API overview

All API routes are under `/maps`:

- `POST /maps` — create a map
- `GET /maps` — list active maps with marker counts
- `GET /maps/:slug` — get an active map and its markers
- `POST /maps/:slug/markers` — create a marker
- `PATCH /maps/:slug/markers/:markerId` — update a permitted marker
- `DELETE /maps/:slug` — soft-delete a permitted map
- `DELETE /maps/:slug/markers/:markerId` — permanently delete a permitted marker

The API validates names, regions, route parameters, and geographic coordinates.
Responses expose backend-computed `enableDeletion` and `canModify` flags; they
never expose creator IP addresses. The frontend only uses those flags to
conditionally render controls and does not calculate ownership.
