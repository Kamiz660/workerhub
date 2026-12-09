# Project State Snapshot

## Current Features

- **Comprehensive Local & Non-Branded SEO Architecture**:
  - **Server-Rendered Routes & Dynamic Metadata**: Root [src/app/layout.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/layout.tsx), [src/app/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/page.tsx), [src/app/workers/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/workers/page.tsx), and [src/app/workers/[id]/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/workers/%5Bid%5D/page.tsx) run as Server Components passing initial worker data into Client Components (`HomeClient`, `WorkersDirectoryClient`, `WorkerProfileClient`).
  - **Route-Specific Canonicals & Strict Origin Enforcement**: `getSiteUrl()` in [src/lib/seo.ts](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/lib/seo.ts) throws in production (`NODE_ENV === "production"`) when `NEXT_PUBLIC_SITE_URL` (or Vercel URL env vars) is missing instead of falling back to `localhost`. Every indexable route declares its own `alternates.canonical` (none set in root layout).
  - **Technical SEO & Query Protection**: [src/app/robots.ts](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/robots.ts) disallows `/api/` and declares the sitemap; [src/app/sitemap.ts](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/sitemap.ts) dynamically emits `/`, `/workers`, qualifying `/services/[trade]/[location]` routes, and active `/workers/[id]` profiles. Filtered `/workers?category=...` or `/workers?search=...` requests emit `noindex, follow` with canonical `/workers`, and unknown worker IDs or below-threshold landing routes return HTTP 404 (`notFound()`).
  - **Data-Gated Trade + Location Landing Pages**: [src/app/services/[trade]/[location]/page.tsx](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/src/app/services/%5Btrade%5D/%5Blocation%5D/page.tsx) (`revalidate = 3600`) renders only `(trade, location)` pairs meeting `MIN_WORKERS_FOR_LANDING_PAGE = 2` active workers, with unique titles/descriptions, a single `<h1>`, bilingual Malayalam summary copy, worker cards, service highlights, and internal cross-links.
  - **Strict Real-Data JSON-LD**: Emits `Organization`, `WebSite`, `BreadcrumbList`, `CollectionPage`/`ItemList`, and trade-specific `Electrician`/`Plumber`/`HousePainter`/`HomeAndConstructionBusiness` schemas without fabricating street addresses or `aggregateRating` when `rating === 0` or `reviewCount === 0`.
  - **Crawlable Malayalam SEO & Heading Hygiene**: Homepage renders a single DOM `<h1>` (mobile hero) and includes a server-rendered Local Trade Directory summary with Malayalam trade/location copy and links to qualifying `/services/[trade]/[location]` pages.
- **Mobile WhatsApp Save/Share & General Share (`src/lib/share.ts`)**:
  - **WhatsApp Save / Share Strip**: Placed directly below the Mobile Feedback strip under `MobileCtaBanner` (`src/features/home/components/cta-banner.tsx`). Uses a recipient-free WhatsApp deep link (`https://wa.me/?text=...`) localized in English and Malayalam.
  - **General Share & Mobile Header Share Icon**: Adjacent `Share2` action plus mobile-only Share icon in `src/components/layout/header.tsx`.
- **Lightweight Web App Manifest & Deferred Home Screen Shortcut (`src/app/manifest.ts`, `src/components/shared/pwa-install-prompt.tsx`)**:
  - Static Next.js manifest (`src/app/manifest.ts`) backed by `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, and `public/icon.svg` with Apple web app metadata in `src/app/layout.tsx`.
- **Mobile-Only Dual Feedback Touchpoints**:
  - Touchpoint 1 below `MobileCtaBanner` and Touchpoint 2 below `WorkerResults`, pointing to `GOOGLE_FORM_FEEDBACK_URL`.
- **Meta Pixel + Conversions API (CAPI) Tracking**:
  - Deduplicated dual-channel conversion tracking (`ViewContent`, `Search`, `Contact`) with zero customer PII and server-side token isolation (`/api/meta-capi`).
- **Koothattukulam Validation Focus & Local-First SWR Search (`src/services/workers.ts`, `src/data/workers.ts`)**:
  - Client-side SWR cache + local seed fallback for 6 verified Koothattukulam electricians and plumbers (`w25` through `w30`), with strict production failure handling in server-side SEO routes (`src/services/workers-server.ts`, 5,000ms timeout, throws in strict production mode when Supabase fails).
- **Verified Live Service Providers in Koothattukulam (`src/data/workers.ts`)**:
  - `w25` Vishnu Sajeevan, `w26` Ken Mathew, `w27` Sajeev P K, `w28` Ashu, `w29` Aneesh Paulose, `w30` Abhilash (`rating: 0`, `reviewCount: 0`, real phone numbers and services).
- **Worker Profile Page, Header Logo Reset, Bilingual UI, & Onboarding Funnel**:
  - `WorkerProfileClient`, `#header-logo` `<Link href="/">` with `EVENTS.RESET_HOME` state/filter reset when already on `/`, 4-step `AddWorkerModal` with draft recovery, `AuthDialog`, and `LanguageProvider` (`EN / അ`).

## Customizations & Developer Tools

- **Unslop Writing Skill**: [.agents/skills/unslop/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/unslop/SKILL.md)
- **Malayalam Localization Skill**: [.agents/skills/malayalam-localization/SKILL.md](file:///c:/GAMES%20G/Code/APP/Antigravity%20porjects/WorkerHub/.agents/skills/malayalam-localization/SKILL.md)
- **SEO Utilities**: `src/lib/seo.ts`, `src/services/workers-server.ts`
- **Contact, Share, & Meta Utilities**: `src/lib/contact.ts`, `src/lib/share.ts`, `src/lib/meta-tracker.ts`

## Architecture

### Backend & API
- **Supabase**: WorkerHub (`rlhvkzmrmxkyfasrdlxm`), region: ap-northeast-1 (currently unreachable / inactive DNS in sandbox).
- **Server Data Layer (`src/services/workers-server.ts`)**: Uses React `cache()` and a 5,000ms timeout around `workers-api.ts`; throws in strict production mode when Supabase fails so `sitemap.xml`, `/workers`, `/workers/[id]`, and `/services/[trade]/[location]` never cache or serve truncated seed data or false 404s.
- **Meta Conversions API Route**: `src/app/api/meta-capi/route.ts`.

### Hooks & Features
- `src/hooks/use-geolocation.ts`: Geolocation & reverse-geocoding hook.
- `src/components/shared/add-worker-modal.tsx`: 4-step progressive onboarding funnel.
- `src/components/shared/auth-dialog.tsx`: Responsive auth dialog.

## Testing Infrastructure

- **Vitest** configured with `jsdom` environment, `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event`.
- **Test script**: `npm run test` or `npx vitest run`.
- **Test suites**: 12 passing test files, 68 passing tests (`seo.test.ts` [8 tests], `browse-workers.test.tsx` [5 tests], `contact.test.ts`, `share.test.ts`, `meta-tracker.test.ts`, `auth-context.test.tsx`, `auth-dialog.test.tsx`, `header.test.tsx`, `login.test.ts`, `signup.test.ts`, `session.test.ts`, `logout.test.ts`).
