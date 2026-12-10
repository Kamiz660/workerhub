# Project State Snapshot

## Current Features

- **Hardened Public Worker Registration & Moderation Review Stage**:
  - **Database & Storage Security (`public.workers`, `public.submission_rate_limits`, `avatars`)**: `public.workers` enforces `status IN ('pending', 'approved', 'rejected')`, `normalized_phone`, `NOT NULL` + `CHECK` constraints (`rating`, `"reviewCount"`, `"jobsCompleted"`, `verified`, `available`, `name`, `location`, `category`), a partial unique index on `normalized_phone` for active `pending` rows, and column-level `SELECT` restrictions (excluding `email` and `normalized_phone` from `anon`/`authenticated`). Direct public `INSERT` on `public.workers` and public uploads to `avatars` are blocked by RLS (`avatars` restricted to 5 MB JPEG/PNG/WebP).
  - **Atomic Persistent Rate Limiting**: `public.check_and_record_submission` (`SECURITY DEFINER`, `service_role`-only) uses `pg_advisory_xact_lock`, cleans up entries older than 24 hours, and caps submissions per HMAC-SHA256-hashed client IP (`3` attempts per `60` minutes).
  - **Server Registration Boundary (`src/app/api/workers/route.ts`, `src/lib/supabase-admin.ts`)**: `POST /api/workers` handles JSON and `multipart/form-data` submissions via `SUPABASE_SERVICE_ROLE_KEY`, enforcing server-side `InsertWorkerSchema` validation, honeypot check, atomic IP rate limit, 24-hour/pending normalized phone duplicate check, magic-byte image inspection (`JPEG`/`PNG`/`WebP`) with randomized UUID filenames, orphan avatar cleanup on DB error, and an explicit field allowlist forcing `status: "pending"`, `verified: false`, `rating: 0`, `reviewCount: 0`, and `jobsCompleted: 0`.
  - **Sender-Only `"Under Review"` UX & Badge Gating**: `AddWorkerModal` submits via `addWorker(input, file)` (`POST /api/workers`), shows `"Submitted for Review"` with an `"Under Review"` preview badge, and saves minimal card display fields (no `email` or `phone`) to `localStorage` (`src/lib/pending-submissions.ts`) so only the submitter's browser sees their `"Under Review"` card on `/` and `/workers` (pruned automatically once approved). `WorkerCard` and `WorkerProfileClient` gate `"Phone & Identity Verified"` / `"Phone Verified"` strictly on `worker.verified === true`.
  - **Owner Review Workflow**: Option A (owner reviews and approves `pending` rows in Supabase Table Editor or via Antigravity; `status = 'approved'` is separate from `verified = true`).
- **Comprehensive Local & Non-Branded SEO Architecture**:
  - **Server-Rendered Routes & Dynamic Metadata**: Root [src/app/layout.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/layout.tsx), [src/app/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/page.tsx), [src/app/workers/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/workers/page.tsx), and [src/app/workers/[id]/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/workers/%5Bid%5D/page.tsx) run as Server Components passing initial worker data into Client Components (`HomeClient`, `WorkersDirectoryClient`, `WorkerProfileClient`).
  - **Route-Specific Canonicals & Strict Origin Enforcement**: `getSiteUrl()` in [src/lib/seo.ts](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/lib/seo.ts) throws in production (`NODE_ENV === "production"`) when `NEXT_PUBLIC_SITE_URL` (or Vercel URL env vars) is missing instead of falling back to `localhost`. Every indexable route declares its own `alternates.canonical` (none set in root layout).
  - **Technical SEO & Query Protection**: [src/app/robots.ts](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/robots.ts) disallows `/api/` and declares the sitemap; [src/app/sitemap.ts](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/sitemap.ts) dynamically emits `/`, `/workers`, qualifying `/services/[trade]/[location]` routes, and active `/workers/[id]` profiles using strict Supabase loading (`strict = true`). Filtered `/workers?category=...` or `/workers?search=...` requests emit `noindex, follow` with canonical `/workers`, and unknown worker IDs or below-threshold landing routes return HTTP 404 (`notFound()`).
  - **Data-Gated Trade + Location Landing Pages**: [src/app/services/[trade]/[location]/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/services/%5Btrade%5D/%5Blocation%5D/page.tsx) (`revalidate = 3600`) renders only `(trade, location)` pairs meeting `MIN_WORKERS_FOR_LANDING_PAGE = 2` active workers, with unique titles/descriptions, a single `<h1>`, bilingual Malayalam summary copy, worker cards, service highlights, and internal cross-links.
  - **Resilient Seed Fallback on Public Pages**: `/`, `/workers`, `/workers/[id]`, and `/services/[trade]/[location]` call `getAllWorkersServer(false)` / `getWorkerByIdServer(id, false)` so pages gracefully fall back to `localSeedWorkers` instead of returning HTTP 500 if Supabase pauses or times out.
  - **Strict Real-Data JSON-LD**: Emits `Organization`, `WebSite`, `BreadcrumbList`, `CollectionPage`/`ItemList`, and trade-specific schemas without fabricating street addresses or `aggregateRating` when `rating === 0` or `reviewCount === 0`.
  - **Crawlable Malayalam SEO & Heading Hygiene**: Homepage renders a single DOM `<h1>` (mobile hero) and includes a server-rendered Local Trade Directory summary with Malayalam trade/location copy and links to qualifying `/services/[trade]/[location]` pages.
- **Mobile WhatsApp Save/Share & General Share (`src/lib/share.ts`)**:
  - WhatsApp Save/Share strip below Mobile Feedback and `Share2` actions on mobile.
- **Lightweight Web App Manifest & Deferred Home Screen Shortcut (`src/app/manifest.ts`, `src/components/shared/pwa-install-prompt.tsx`)**:
  - Static Next.js manifest with 25-second/2nd-visit deferred install prompt and 7-day dismissal cooldown.
- **Mobile-Only Dual Feedback Touchpoints**:
  - Touchpoint 1 below `MobileCtaBanner` and Touchpoint 2 below `WorkerResults`, pointing to `GOOGLE_FORM_FEEDBACK_URL`.
- **Meta Pixel + Conversions API (CAPI) Tracking**:
  - Deduplicated dual-channel conversion tracking (`ViewContent`, `Search`, `Contact`) with zero customer PII and server-side token isolation (`/api/meta-capi`). `META_TEST_EVENT_CODE` in Vercel is scoped to `preview` only so `production` sends live conversion traffic.
- **Koothattukulam Validation Focus & Verified Live Service Providers (`src/data/workers.ts`)**:
  - `w25` Vishnu Sajeevan, `w26` Ken Mathew, `w27` Sajeev P K, `w28` Ashu, `w29` Aneesh Paulose, `w30` Abhilash George (`rating: 0`, `reviewCount: 0`, `jobsCompleted: 0`, `hourlyRate: null`, `languages` spoken, real phone numbers and services).
- **Worker Profile Page, Header Logo Reset, Bilingual UI, & Onboarding Funnel**:
  - `WorkerProfileClient`, `#header-logo` `<Link href="/">` with `EVENTS.RESET_HOME`, 4-step `AddWorkerModal` with draft recovery, `AuthDialog`, and `LanguageProvider` (`EN / അ`).

## Customizations & Developer Tools

- **Unslop Writing Skill**: [.agents/skills/unslop/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/unslop/SKILL.md)
- **Malayalam Localization Skill**: [.agents/skills/malayalam-localization/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/malayalam-localization/SKILL.md)
- **SEO Utilities**: `src/lib/seo.ts`, `src/services/workers-server.ts`
- **Contact, Share, Meta, Admin, & Pending Utilities**: `src/lib/contact.ts`, `src/lib/share.ts`, `src/lib/meta-tracker.ts`, `src/lib/supabase-admin.ts`, `src/lib/pending-submissions.ts`

## Architecture

### Backend & API
- **Supabase**: WorkerHub (`rlhvkzmrmxkyfasrdlxm`), region: ap-northeast-1 (`ACTIVE_HEALTHY`). `public.workers` allows public `SELECT` only on approved rows and public display columns; `public.submission_rate_limits` has RLS enabled with no public policies; `avatars` bucket blocks anonymous uploads.
- **Server Data Layer (`src/services/workers-server.ts`)**: Uses React `cache()` and a 5,000ms timeout around `workers-api.ts`; `sitemap.ts` keeps `strict = true`, while public pages (`/`, `/workers`, `/workers/[id]`, `/services/[trade]/[location]`) pass `strict = false`.
- **API Routes**: `src/app/api/workers/route.ts` (`POST` registration with `service_role`) and `src/app/api/meta-capi/route.ts`.

### Hooks & Features
- `src/hooks/use-geolocation.ts`: Geolocation & reverse-geocoding hook.
- `src/components/shared/add-worker-modal.tsx`: 4-step progressive onboarding funnel submitting to `/api/workers`.
- `src/components/shared/auth-dialog.tsx`: Responsive auth dialog.

## Testing Infrastructure

- **Vitest** configured with `jsdom` (and `@vitest-environment node` for API route tests), `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event`.
- **Test script**: `npm run test` or `npx vitest run`.
- **Test suites**: 13 passing test files, 77 passing tests (`route.test.ts` [8 tests], `seo.test.ts` [8 tests], `browse-workers.test.tsx` [6 tests], `contact.test.ts`, `share.test.ts`, `meta-tracker.test.ts`, `auth-context.test.tsx`, `auth-dialog.test.tsx`, `header.test.tsx`, `login.test.ts`, `signup.test.ts`, `session.test.ts`, `logout.test.ts`).
