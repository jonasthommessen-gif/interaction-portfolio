# Neon setup for portfolio CMS

The public site and `/admin` talk to Vercel serverless routes under `/api/*`. Those handlers use **Neon Postgres** and **Neon Object Storage**. Secrets never ship as `VITE_*`.

## 1. CLI link + deploy

```bash
npm i -g neon@latest   # or: npx neon@latest …
neon init -y --org-id org-royal-scene-47482836 --project-id fancy-thunder-73823796 --branch production --services postgres,object-storage
neon login             # or: echo "$NEON_API_KEY" | neon profile create DEFAULT --api-key -
neon deploy            # provisions buckets from neon.ts and pulls env into .env.local
```

Confirm `neon.ts` declares `portfolio-media` with `access: "public_read"` and `auth: false`.

## 2. Schema

Apply the SQL migration (direct / unpooled URL preferred):

```bash
psql "$DATABASE_URL_UNPOOLED" -f migrations/001_portfolio_schema.sql
```

Tables: `projects`, `project_sections`, `site_settings` only (no archive).

## 3. App env (Vercel + local)

Set on Vercel (Production / Preview) and locally (`.env.local`):

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Postgres for API handlers |
| `DATABASE_URL_UNPOOLED` | Migrations / admin tools |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_ENDPOINT_URL_S3` / `AWS_REGION` | Object storage |
| `ADMIN_PASSWORD` | Admin login |
| `SESSION_SECRET` | JWT cookie signing (optional; falls back to `ADMIN_PASSWORD`) |

## 4. Admin login

On the About page, hold/hover the name ~10s → enter `ADMIN_PASSWORD`. Session is an HTTP-only signed cookie (`admin_session`).

## 5. Media

Uploads go to bucket `portfolio-media` under `projects/` or `about/`. The old `archive/` prefix is not used.

## 6. Local API

Vite does not run `/api` by itself. Use `vercel dev`, or `npm run api:dev` (Node server) alongside `npm run dev`.
