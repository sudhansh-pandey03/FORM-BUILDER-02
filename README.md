# Form Builder

Build forms, share a link, and collect responses in one place.

- Create forms with **short text, number, email, yes/no and password** questions
- Share a public link (copy, WhatsApp, email) — anyone can fill it in without an account
- Every submission is validated and saved to Postgres
- See **all responses across all your forms** in one inbox, filter by form, search inside answers, export to CSV
- Dashboard with totals and a responses-per-day chart

See [CHANGES.md](CHANGES.md) for the latest round of fixes and features.

## Tech stack

pnpm + Turborepo monorepo, TypeScript everywhere.

| Path | What it is |
|---|---|
| `apps/web` | Next.js 16 (App Router) frontend — shadcn/ui, Tailwind v4, react-hook-form, tRPC + React Query |
| `apps/api` | Express 5 server — tRPC at `/trpc`, REST at `/api`, OpenAPI spec at `/openapi.json` |
| `packages/trpc` | tRPC routers (`auth`, `form`), context, auth middleware, cookie helpers |
| `packages/services` | Business logic (`UserService`, `FormService`, `FormFieldService`, `FormSubmissionService`) |
| `packages/database` | Drizzle ORM schema + migrations (PostgreSQL) |
| `packages/logger` | Winston logger |

## Getting started

Requirements: Node 18+, pnpm 9, and PostgreSQL (or Docker).

```sh
pnpm install

# Local Postgres (optional — any Postgres URL works)
docker compose up -d

# Apply migrations
pnpm db:migrate

# Run web (http://localhost:3000) and API (http://localhost:8000) together
pnpm dev
```

### Environment variables

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | api, database | Postgres connection string |
| `JWT_SECRET` | api | Long random string used to sign session tokens |
| `GOOGLE_CLIENT_ID` | api | Google OAuth client ID (verifies Google sign-in) |
| `PORT` | api | Defaults to 8000 |
| `BASE_URL` | api | Public URL of the API |
| `FRONTEND_URL` | api | Public URL of the web app (allowed by CORS) |
| `NODE_ENV` | api | `production` enables secure cross-site cookies and hides internal error messages |
| `NEXT_PUBLIC_API_URL` | web | tRPC endpoint, e.g. `http://localhost:8000/trpc` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | web | Same Google client ID as above |

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Run everything in watch mode |
| `pnpm build` | Build all apps |
| `pnpm check-types` | Type-check |
| `pnpm lint` | Lint |
| `pnpm db:generate` | Generate a migration after changing `packages/database/models` |
| `pnpm db:migrate` | Apply migrations |

## How it works

- **Auth** — email/password (scrypt-hashed) or Google. A signed JWT is stored in an httpOnly
  `authentication-token` cookie for 30 days. `authenticatedProcedure` verifies it on every request.
- **Ownership** — every owner action (edit/delete form or questions, read responses) checks that the
  form belongs to the signed-in user. Other users get `404 Not Found`.
- **Public form** — `/form/<formId>` loads the form with `form.getForm` and posts answers to
  `form.submitForm`. Both are public. Answers are validated server-side against the form's questions.
- **Responses inbox** — `/dashboard/responses` uses `form.listAllSubmissions`, which returns every
  response to the user's forms (newest first, paginated), with answers resolved to question labels.
