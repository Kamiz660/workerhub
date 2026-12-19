# Project State Snapshot

## Current Features

- **Role-Based Accounts & Integrated Provider Onboarding (`src/features/auth/auth-service.ts`, `src/context/auth-context.tsx`, `src/components/shared/auth-dialog.tsx`, `src/components/shared/add-worker-modal.tsx`, `public.profiles`)**:
  - `public.profiles` stores `account_type` (`'customer'` or `'worker'`), populated by `public.handle_new_user()` from `raw_user_meta_data->>'account_type'` and persisted during signup/login.
  - Signing up or logging in as a Service Provider (`accountType === 'worker'`) without a linked `public.workers` listing automatically opens the 4-step "List Yourself" `AddWorkerModal` flow, and `POST /api/workers` links `user_id` via Bearer token verification (enforcing 1 listing per user via `workers_unique_user_id_idx`).

- **Reddit-Style Local Job Board & Threaded Replies (`src/app/jobs/page.tsx`, `src/app/jobs/[id]/page.tsx`, `src/features/jobs/components/jobs-board-client.tsx`, `src/features/jobs/components/job-detail-client.tsx`, `src/lib/jobs-api.ts`)**:
  - Separate mobile (`sm:hidden`) and desktop (`hidden sm:block`) layouts for `/jobs` and `/jobs/[id]`, linked from Desktop Header nav and Mobile bottom navigation bar (`src/components/layout/header.tsx`).
  - **Strict Role & RLS Enforcement (`public.job_posts`, `public.job_replies`)**: Only authenticated `customer` accounts can publish job posts; only authenticated `worker` accounts can post top-level replies; job-posting customers and service providers can reply in-thread (`parent_reply_id`). Triggers (`prepare_job_post_insert`, `prepare_job_reply_insert`, `sync_job_post_reply_count`) populate server-verified names, roles, linked `worker_id`, and `reply_count`.
  - Provider replies link directly to the worker's `/workers/[id]` credential page and expose a `"Message"` button to open a 1-to-1 DM conversation.

- **Credential-Based Worker Profile & Atomic Ownership Claiming (`src/features/workers/components/worker-profile-client.tsx`, `src/features/workers/components/worker-credentials-panel.tsx`, `src/features/workers/components/claim-worker-dialog.tsx`, `src/app/api/workers/[id]/route.ts`, `src/app/api/workers/[id]/claim/route.ts`)**:
  - `public.workers` adds nullable `user_id`, `certifications`, `work_highlights`, and `languages` (all existing 27 rows preserved; `workers_unique_user_id_idx` enforces unique ownership).
  - Unset optional fields remain blank/omitted for visitors. Owning providers (`get_worker_owner_status`) see an inline `"Edit Credentials"` fill-as-you-go editor saving via `PATCH /api/workers/[id]`.
  - Unclaimed listings expose `"Claim this profile"` to logged-in `worker` accounts without an existing listing: primary Phone OTP verification (`updateUser` + `verifyOtp` + atomic conditional `UPDATE ... WHERE user_id IS NULL AND normalized_phone = ...`) with fallback to admin-assisted `public.claim_requests`.

- **Account Hub (`src/app/account/page.tsx`, `src/features/account/components/account-client.tsx`)**:
  - Separate mobile and desktop layouts showing user role, quick links to `/jobs` and `/messages`, customer posted jobs, or service provider listing status, credential completion progress, `"Start List Yourself Steps"`, and job replies.

- **Direct Messaging & Option B Safety Controls (`src/app/messages/page.tsx`, `src/app/messages/[id]/page.tsx`, `src/features/messages/components/messages-client.tsx`, `src/lib/messages-api.ts`, `src/app/api/messages/*`)**:
  - `public.dm_conversations`, `public.dm_messages`, `public.user_blocks`, and `public.conversation_reports` with participant-only RLS, bidirectional block enforcement, unique indexes preventing duplicate conversations (`(job_post_id, customer_id, provider_id)` and direct `(customer_id, provider_id)`), and server-side rate limiting (`dm-send:`, `dm-report:`).
  - Separate mobile and desktop layouts for inbox/threads, with Block/Unblock user and Report Conversation actions.

- **Existing Core Features Preserved**:
  - Profile Removal Request Flow (`public.removal_requests`), Homepage ISR & Hero Search (`src/app/page.tsx`, `HomeClient`), Local SEO (`src/app/sitemap.ts`, `src/app/services/[trade]/[location]/page.tsx`), Area Expansion Requests (`public.area_requests`), Contact Dialog (`public.contact_messages`), Customer Review System (`public.reviews`), Meta Pixel + CAPI, Microsoft Clarity, and Vercel Web Analytics.

## Customizations & Developer Tools

- **Unslop Writing Skill**: [.agents/skills/unslop/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/unslop/SKILL.md)
- **Malayalam Localization Skill**: [.agents/skills/malayalam-localization/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/malayalam-localization/SKILL.md)
- **GetSentry Prompt Optimizer Skill**: [.agents/skills/prompt-optimizer/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/prompt-optimizer/SKILL.md)
- **Browser Asset Resilience Audit Skill**: [.agents/skills/browser-asset-resilience-audit/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/browser-asset-resilience-audit/SKILL.md)
- **Core Utilities & DAL**: `src/lib/jobs-api.ts`, `src/lib/messages-api.ts`, `src/lib/workers-api.ts`, `src/lib/server-auth.ts`, `src/lib/seo.ts`, `src/lib/contact.ts`, `src/lib/share.ts`, `src/lib/meta-tracker.ts`, `src/lib/clarity.ts`, `src/lib/supabase-admin.ts`, `src/lib/pending-submissions.ts`

## Architecture

### Backend & API
- **Supabase**: WorkerHub (`rlhvkzmrmxkyfasrdlxm`), region: ap-northeast-1 (`ACTIVE_HEALTHY`).
  - `public.profiles`: `id`, `name`, `role`, `account_type` (`'customer' | 'worker'`), `created_at`.
  - `public.workers`: 27 existing rows preserved; adds `user_id` (`workers_unique_user_id_idx`), `certifications`, `work_highlights`, `languages`; exposed safely via column-level grants and `get_worker_owner_status` / `get_my_worker_listing` RPCs.
  - `public.claim_requests`: RLS enabled, all public/anon/authenticated grants revoked; partial unique index on `(worker_id, user_id) WHERE status = 'pending'`.
  - `public.job_posts` & `public.job_replies`: RLS + `BEFORE INSERT` / `AFTER INSERT OR DELETE` triggers enforcing customer posting, provider top-level replies, and in-thread replies.
  - `public.dm_conversations`, `public.dm_messages`, `public.user_blocks`, `public.conversation_reports`: participant-only RLS + block checks + duplicate-prevention unique indexes.
  - Existing tables preserved: `public.reviews`, `public.contact_messages`, `public.area_requests`, `public.removal_requests`, `public.submission_rate_limits`.
- **API Routes**: `src/app/api/workers/route.ts`, `src/app/api/workers/[id]/route.ts`, `src/app/api/workers/[id]/claim/route.ts`, `src/app/api/messages/route.ts`, `src/app/api/messages/conversations/route.ts`, `src/app/api/messages/safety/route.ts`, `src/app/api/area-requests/route.ts`, `src/app/api/removal-requests/route.ts`, `src/app/api/contact/route.ts`, `src/app/api/meta-capi/route.ts`.

## Testing Infrastructure

- **Vitest** configured with `jsdom` (and `@vitest-environment node` for API route tests), `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event`.
- **Typecheck**: `npx tsc --noEmit` (`0` errors).
- **ESLint**: `0` errors on all modified/created files (`npm run lint` still reports 1 pre-existing `set-state-in-effect` error in untouched `src/features/home/components/home-client.tsx`).
- **Test suites**: 29 passing test files, 177 passing tests (`npx vitest run --maxWorkers=2`), including new tests in `src/lib/__tests__/jobs-api.test.ts` (3 tests), `src/app/api/workers/[id]/claim/__tests__/route.test.ts` (4 tests), and `src/app/api/messages/__tests__/route.test.ts` (4 tests).
