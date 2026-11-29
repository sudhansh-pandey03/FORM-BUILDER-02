# Changes — security fixes, UI overhaul, and the Responses inbox

Date: 29 Nov 2026 · Branch: `fix/auth-flow-and-public-form`

This round does three things:

1. **Fixes security and correctness bugs** in the API (anyone logged in could edit or read anyone's forms, weak password hashing, sessions that never expired, unvalidated submissions, and more).
2. **Adds the Responses inbox** — one page that shows every filled-in form across all your forms.
3. **Redesigns the UI** — real dashboard, card-based forms list, better editor, a polished public form, dark mode, and working logout.

**No database migration is needed.** The schema is unchanged.

> ⚠️ **After deploying, everyone has to log in once again.** Old session tokens never expired, so they are now rejected (see [Sessions](#3-sessions-now-expire--logout-works)).

---

## How it was tested

- **59 end-to-end API checks** against a throwaway Postgres (Docker) with the real migrations applied: signup/login, ownership for every endpoint, submission validation, inbox filter/search/pagination, stats, rename/delete, logout, tampered tokens. All pass.
- **Legacy password check:** inserted a user with an old-style HMAC hash and mixed-case email → wrong password rejected, right password accepted, hash upgraded to scrypt on that login, login still works afterwards.
- **Token check:** old token without expiry → rejected; expired token → rejected; new token → accepted.
- **Real browser run** (headless Chrome against the production build): every page loads with no console errors; filled in a shared form as an anonymous visitor → thank-you screen → the response appeared at the top of the inbox.
- `pnpm check-types` passes for web, API, `services` and `trpc`. `next build` succeeds.
- `pnpm lint` in `apps/web` still reports 8 warnings — all in files this change didn't touch (`components/ui/calendar.tsx`, `env.js`).

Your Neon database was **not** touched — all testing used a disposable local container that has been removed.

---

## 1. Security & backend fixes

### 1.1 Anyone logged in could edit or read anyone's forms (critical)
**Before:** `getFields`, `createField`, `updateField`, `deleteField` and `getFormSubmissions` only checked that *a* user was logged in — not that they owned the form. Any account could read another user's responses or delete their questions by guessing/obtaining an ID.

**Now:** every owner action checks ownership first. Someone else's form returns **404 Not Found** (not 403, so it doesn't even confirm the form exists).

- `packages/services/form/index.ts` — new `assertFormOwner(formId, userId)`
- `packages/services/form-field/index.ts` — new `getFormIdOfField(fieldId)` to check field ownership
- `packages/trpc/server/routes/form/route.ts` — ownership check added to every owner endpoint

### 1.2 Weak password hashing
**Before:** one round of HMAC-SHA256 — fast to brute-force if the database leaks.

**Now:** **scrypt** (Node's built-in, no new dependency) stored as `scrypt$<hex>`, compared with a constant-time check.
Existing users are **upgraded automatically** the next time they log in — no reset needed.

- `packages/services/user/index.ts` — `hashPassword`, `verifyPassword`, legacy fallback + upgrade

### 1.3 Login revealed which emails have accounts
**Before:** "User with email X does not exists" vs "Invalid email address or password".
**Now:** both cases say **"Invalid email address or password"**.

Also:
- Emails are lower-cased on signup and matched **case-insensitively** on login (`Alice@x.com` and `alice@x.com` are the same account; existing mixed-case accounts still work).
- Google accounts trying to use a password get a clear "use Google sign-in" message.
- Unverified Google emails are rejected.
- Signup now enforces on the server: name required (≤ 80 chars), password **≥ 8 chars** (previously only checked in the browser).

### 1.4 Public form submissions weren't validated
**Before:** `submitForm` saved whatever it was sent — any field IDs (even from other forms), missing required answers, "abc" for a number, etc.

**Now** the server checks every submission against the form's current questions:
- the form must exist (404 otherwise) and have at least one question
- every answer must belong to this form, no duplicates
- **required questions must be answered** (whitespace-only counts as empty)
- **Email** must look like an email, **Number** must be numeric, **Yes/No** must be `yes`/`no`
- answers max 5,000 characters; text answers are trimmed
- error messages are readable, e.g. *"Please answer: Email address"*

- `packages/services/form-submission/index.ts`, `.../model.ts`

### 1.5 Errors came back as 500 with unreadable messages
**Before:** every service error (wrong password, duplicate email, not found…) became **500 Internal Server Error**, and validation errors were a raw JSON dump of Zod issues.

**Now:**
- New `ServiceError` class (`packages/services/errors.ts`) with codes like `NOT_FOUND`, `CONFLICT`, `UNAUTHORIZED`.
- A tRPC middleware maps them to the right HTTP status (400/401/404/409).
- Validation errors show the first readable message, e.g. *"Password must be at least 8 characters long"*.
- In production, unexpected errors show *"Something went wrong"* instead of leaking database details.

- `packages/trpc/server/trpc.ts`

### 1.6 Forms with no questions crashed (500)
`getFormById` used a left join and the filter `r.field?.id !== null`, which let a `null` row through when a form had no fields, failing output validation. Opening a brand-new form's link returned a 500. Fixed.

### 1.7 Logout clear-cookie bug (found during testing)
Express turns an empty JSON body into `{}`, so a mutation declared with `z.undefined()` input always failed. The new logout endpoint uses `z.object({}).optional()`.

### 1.8 Misc
- Renamed leftover **"Streamyst"** template text to **Form Builder** (API messages, OpenAPI title, page title).
- Form titles and question labels can no longer be blank/whitespace.

---

## 2. New feature: Responses inbox

> "Whenever I share the link and someone fills the form it comes into my DB — I also want a section where all filled forms show."

New page: **Dashboard → Responses** (`/dashboard/responses`).

- Shows **every response to every one of your forms**, newest first.
- Each response shows the form name, how long ago it arrived, how many questions were answered, and a preview of the answers. **Click to expand** and see every question and answer.
- **Filter by form** (dropdown shows each form's response count). The filter is in the URL (`?form=<id>`), so you can bookmark/share it.
- **Search inside answers** (e.g. an email address or name). Only matches answer text, not internal IDs.
- **Load more** pagination (20 at a time).
- **Refresh** button + automatic refresh when you return to the tab.
- **Export CSV** of what's shown (opens cleanly in Excel; protected against formula injection).
- Answers to questions you later deleted are kept and labelled **"Deleted question"**.

Backend:
- `form.listAllSubmissions` — paginated, filtered, answers resolved to labels (`packages/services/form-submission/index.ts`)
- `form.getDashboardStats` — totals + per-day series for the dashboard (`packages/services/form/index.ts`)

Also: new responses now show up without reloading the page. Before, React Query's `staleTime: Infinity` meant cached data never refreshed. It's now 30 seconds, plus refetch on window focus (`apps/web/providers/global.tsx`).

---

## 3. Sessions now expire & logout works

| | Before | Now |
|---|---|---|
| Token lifetime | Never expired | **30 days** |
| Cookie lifetime | 1 year | 30 days (matches token) |
| Old tokens without expiry | Valid forever | **Rejected** — users log in once more |
| Logout | Button did nothing; no endpoint | `auth.logout` clears the cookie; the button works and clears all cached data |
| `clearCookie` | Ignored cookie options, so it couldn't clear a `SameSite=None; Secure` cookie in production | Uses matching options |

Files: `packages/services/user/index.ts`, `packages/trpc/server/utils/cookie.ts`, `packages/trpc/server/routes/auth/*`, `apps/web/hooks/api/auth/index.ts`, `apps/web/components/nav-user.tsx`

---

## 4. Other new capabilities

| Feature | Where |
|---|---|
| **Rename** a form (title + description) | Forms page ⋯ menu, and **Rename** in the editor |
| **Delete** a form (with its questions and responses, after a confirmation that shows how many responses will be lost) | Forms page ⋯ menu |
| **Reorder questions** with ↑ / ↓ | Form editor |
| **Confirm before deleting** a question | Form editor |
| **Preview** the live form | Form editor |
| **Share menu**: copy link, WhatsApp, email, open | Forms page, editor, responses page |
| **Export CSV** of a single form's responses | Form → Responses |
| **Dark mode** toggle (also follows your system setting) | User menu (bottom-left) |
| Logged-in users visiting `/login` or `/signup` go straight to the dashboard | `app/(auth)/layout.tsx` |

New API endpoints: `form.updateForm`, `form.deleteForm`, `form.moveField`, `form.listAllSubmissions`, `form.getDashboardStats`, `auth.logout`.

---

## 5. UI changes, page by page

**Look & feel**
- Indigo brand colour instead of plain black/grey; Geist font is now actually applied.
- Removed the hard-coded `dark` class that fought the theme provider.
- Toasts are centred with colour-coded success/error.

**Sidebar & header**
- Branding: "Acme Inc." → **Form Builder**.
- Nav: Dashboard, Forms, **Responses** (new), with the current page highlighted.
- "Quick Create" (did nothing) → **New form** (opens the create dialog).
- Removed placeholder items that went nowhere: Inbox button, Settings, Account, Billing, Notifications.
- User menu: initials avatar instead of "CN", dark-mode toggle, working **Log out**.
- Header shows the current page name (was always "Documents") and the stray shadcn GitHub link is gone.

**Dashboard** — replaced the template's fake revenue numbers and sample table with real data:
- Cards: number of forms, total responses, responses in the last 7 days, time of latest response.
- **Responses per day** chart (last 30 days, with hover tooltip).
- **Recent responses** list linking to the inbox.

**Forms page** — table → cards:
- Each card shows the response count and when the last response arrived.
- Buttons: Edit, Responses, Share; ⋯ menu for Rename / Delete.
- Search box, loading skeletons, a friendly empty state.
- Creating a form takes you **straight to the editor** to add questions.

**Form editor**
- Shows the form's real title/description (was "Form Builder"), back link, Rename/Preview/Responses/Share.
- Numbered question cards with type and Required badges, help text and placeholder preview.
- ↑/↓ reorder, edit, delete-with-confirmation; "Add question" at the bottom.
- "Saving…" state now works (it was hard-coded to `false`).
- Fixed: a background refetch could wipe what you were typing in the edit dialog.

**Form → Responses** — form title in the header, response count, row numbers, Yes/No shown nicely, long answers wrap, Export CSV, empty state with a Share button.

**Public form** (what people see from your link)
- Card-per-question layout with a brand header, "* Required" hint, bigger tap targets for Yes/No.
- Short-text questions grow as people type; email/number fields get the right keyboard on phones.
- Per-field error messages in the browser **and** server-side validation.
- **Fixed a real bug:** two questions with the same label (e.g. two "Name" fields) used the same input key, so one answer overwrote the other. Inputs are now keyed by question ID.
- Thank-you screen with **"Submit another response"**, plus a **Clear form** button.

**Login / Signup**
- Shared two-column layout: form on the left, brand panel on the right.
- Signup: the "Sign up with GitHub" button did nothing → replaced with **Google sign-up**; name/email errors are shown; button shows "Creating account…".
- Login: removed the dead "Forgot your password?" link (no reset flow exists yet); added an "Or continue with" divider.
- Product name was inconsistent ("ChaiCode Forms") → **Form Builder**.

---

## 6. Files

**Added**
- `CHANGES.md` (this file)
- `packages/services/errors.ts`
- `apps/web/app/dashboard/responses/page.tsx` — Responses inbox
- `apps/web/app/(auth)/layout.tsx`
- `apps/web/components/{page-header,confirm-dialog,share-form-button,form-details-dialog,responses-chart}.tsx`
- `apps/web/lib/form-helpers.ts` — field types, date formatting, CSV export

**Removed** (unused shadcn template code with fake data)
- `apps/web/app/dashboard/data.json`
- `apps/web/components/{data-table,chart-area-interactive,section-cards,nav-documents,nav-secondary}.tsx`

**Modified**
- Backend: `packages/services/{user,form,form-field,form-submission}/{index,model}.ts`, `packages/trpc/server/{trpc.ts,utils/cookie.ts}`, `packages/trpc/server/routes/{auth,form}/{route,model}.ts`, `apps/api/src/server.ts`
- Frontend: `apps/web/app/{layout.tsx,globals.css}`, all pages under `apps/web/app/dashboard`, `apps/web/app/form/[form_id]/page.tsx`, `apps/web/app/(auth)/{login,signup}/page.tsx`, `apps/web/components/{app-sidebar,nav-main,nav-user,site-header,login-form,signup-form}.tsx`, `apps/web/hooks/api/{auth,form}/index.ts`, `apps/web/providers/global.tsx`
- `README.md` — replaced the Turborepo starter text with real project docs

---

## 7. Known limitations / suggested next steps

- **Password-type questions store answers as plain text** and show them to the form owner. That is how the field type is designed, but avoid asking respondents for real passwords.
- **No spam/rate limiting** on public submissions. Consider a per-IP rate limit or a captcha if a link is shared widely.
- **No "forgot password" flow** yet (the dead link was removed rather than faked).
- Server-side `days` for the chart use the API server's timezone; responses near midnight may land on the neighbouring day for users in other timezones.
- Pre-existing lint warnings in `components/ui/calendar.tsx` and `env.js` were left as-is.
