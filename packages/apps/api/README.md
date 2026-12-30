# API setup and database

Copy `.env.example` to `.env` and set `DATABASE_URL` to a PostgreSQL connection
string. The API listens on port `3001` by default; `PORT`, `CORS_ORIGIN`, and
`TRUST_PROXY` can also be configured there.

For a new empty database, apply the checked-in migration and generate the
client:

```sh
pnpm prisma:migrate:deploy
pnpm prisma:generate
```

Create and apply schema changes in development with
`pnpm prisma:migrate:dev`; deploy reviewed migrations with
`pnpm prisma:migrate:deploy`. Validate the Prisma schema with
`pnpm prisma:validate`.

Do not run the initial migration against an existing database without first
checking that its schema matches and safely baselining migration history.

The Prisma Client is generated into `src/generated/prisma`. Map creation through
`PrismaService.createMap` generates a 12-character Nano ID slug. Use soft deletion (`deletedAt`) for normal map removal. Markers are physically
deleted only by the explicit marker-delete route; the database cascade is a
referential-integrity fallback for physical map deletion.

## IP ownership and privacy

The API has no accounts, authentication, or registration. Ownership checks use
the normalized client IP. Configure `TRUST_PROXY` as a comma-separated list of
explicit proxy IPs or CIDR ranges; it defaults to empty, so forwarded headers
are ignored unless the connecting proxy is trusted. Do not configure a
catch-all range. `X-Forwarded-For` is resolved from the nearest proxy toward the
client, and `X-Real-IP` is accepted only from a trusted proxy.

Use the response DTO serializers for map and marker responses. They omit
`creatorIP`, including nested markers, and expose only `enableDeletion` and
`canModify` permission flags. Error responses are generic and omit exception
details. `CORS_ORIGIN` defaults to `http://localhost:3000` and accepts a
comma-separated list of exact frontend origins, for example
`http://localhost:3000,https://mapmarker-web.onrender.com`. `WEB_ORIGIN` is
accepted as a legacy fallback when `CORS_ORIGIN` is unset.

## Maps REST API

All routes are prefixed with `/maps`:

- `POST /maps` creates a map.
- `GET /maps` lists active maps with marker counts.
- `GET /maps/:slug` returns an active map and its markers.
- `POST /maps/:slug/markers` creates a marker.
- `PATCH /maps/:slug/markers/:markerId` updates an owned marker.
- `DELETE /maps/:slug` soft-deletes the map.
- `DELETE /maps/:slug/markers/:markerId` permanently deletes an owned marker.
