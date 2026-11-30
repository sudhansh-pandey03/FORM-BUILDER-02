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

## Create a form with AI

Describe a form in plain language ("a customer review form for my café") and it is generated for you,
then opened in the editor to review. All AI code lives in **`packages/ai`** (`@repo/ai`):

| Path | What it is |
|---|---|
| `packages/ai/nim/client.ts` | Client for NVIDIA NIM's hosted, OpenAI-compatible chat API |
| `packages/ai/form-generator/` | Prompt, plus strict parsing/cleanup of the model's reply into a valid form |
| `packages/ai/jobs/` | `ai_form_jobs` table access (status of each generation) |
| `packages/ai/inngest/` | Inngest client, events and workflows (served by the API at `/api/inngest`) |

Flow: `form.generateWithAI` saves a job and sends the `ai/form.generate.requested` event → the
`generate-form-with-ai` Inngest workflow loads the job, calls NVIDIA NIM (retried on rate limits/outages),
saves the form and its questions in one transaction, and marks the job done → the web app polls
`form.getAiFormJob` and opens the new form. Limited to 10 generations per user per hour.

### Running it locally

```sh
# apps/api/.env
NVIDIA_API_KEY=nvapi-...          # from build.nvidia.com
INNGEST_DEV=1                     # use the local Inngest Dev Server

pnpm dev            # web + API
pnpm dev:inngest    # Inngest Dev Server → http://localhost:8288 (see every run and step)
```

### Production

Set on the server that runs the API:

| Variable | Notes |
|---|---|
| `NVIDIA_API_KEY` | Required for AI generation (the button reports "not set up" without it) |
| `NVIDIA_MODEL` | Optional, default `nvidia/nemotron-3.5-lightning-30b-a3b`. Any chat model your key can use — list them with `GET https://integrate.api.nvidia.com/v1/models` |
| `INNGEST_SIGNING_KEY`, `INNGEST_EVENT_KEY` | From app.inngest.com; then sync your app at `https://<your-api>/api/inngest` |

Apply the `ai_form_jobs` migration with `pnpm db:migrate`.

## How it works

- **Auth** — email/password (scrypt-hashed) or Google. A signed JWT is stored in an httpOnly
  `authentication-token` cookie for 30 days. `authenticatedProcedure` verifies it on every request.
- **Ownership** — every owner action (edit/delete form or questions, read responses) checks that the
  form belongs to the signed-in user. Other users get `404 Not Found`.
- **Public form** — `/form/<formId>` loads the form with `form.getForm` and posts answers to
  `form.submitForm`. Both are public. Answers are validated server-side against the form's questions.
- **Responses inbox** — `/dashboard/responses` uses `form.listAllSubmissions`, which returns every
  response to the user's forms (newest first, paginated), with answers resolved to question labels.
