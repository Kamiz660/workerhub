---
name: browser-asset-resilience-audit
description: Perform a read-only browser compatibility, CSS delivery, JavaScript resilience, and Vercel asset-loading audit for Next.js + Tailwind + Vercel apps, especially when a site renders as unstyled HTML or breaks in Android WebView and in-app browsers.
---

# Browser Compatibility & Asset-Loading Resilience Audit

Use this skill when investigating unstyled HTML renders, missing CSS/JS chunks, hydration failures, caching/deployment mismatches, or compatibility issues in Android WebView and in-app browsers (WhatsApp, Facebook, Instagram, Google App).

---

## Core Constraints

- **Read-only audit first:** Do not modify application code, install dependencies, or rewrite components unless the user explicitly asks to implement fixes after reviewing the report.
- **Evidence over speculation:** Only report file paths, configurations, HTTP headers, CSS classes, and behaviors directly observed in the repository or tool output.
- **Distinguish confirmed vs hypothetical:** Clearly separate verified issues from theoretical risks.
- **Prioritize by likelihood and impact:** Rank findings from highest real-world user impact (especially mobile in-app browsers) to lowest.

---

## Audit Checklist

### 1. CSS Delivery
- Inspect `src/app/layout.tsx`, `src/app/globals.css`, `postcss.config.*`, and `next.config.*` to verify how Next.js compiles and serves CSS (`<link rel="stylesheet">` chunks, Tailwind v3/v4 setup, PostCSS plugins).
- Check whether critical above-the-fold styles depend on client-side JS or dynamic imports (`next/dynamic` CSS chunks).
- Check live/build CSS asset URLs (`/_next/static/css/...` or `/_next/static/chunks/*.css` in Next.js 16+/Turbopack) and HTTP response headers (`Content-Type: text/css`, `Cache-Control`, status codes, redirects).
- When a live production URL is available, fetch the HTML and linked CSS files directly (read-only HTTP GET) to verify live status codes, headers, and compiled CSS syntax rather than guessing from source files alone.
- Scan for dynamically constructed Tailwind class names (e.g., template strings like `` `bg-${color}-500` ``) that Tailwind's static extractor could purge in production.
- Check for external CSS or font dependencies (`next/font/google`, CDN stylesheets) that could block or fail in restricted networks.

### 2. JavaScript Resilience
- Identify pages and components marked `"use client"` that could otherwise remain functional with server-rendered HTML.
- Verify that Server Component output (worker listings, profile pages, contact `tel:` / `wa.me` links) remains readable and usable if hydration fails or JS is blocked.
- Check for hydration mismatch risks (`Date.now()`, `Math.random()`, `window` / `localStorage` / `sessionStorage` accessed during initial render).
- Check error boundaries (`error.tsx`, `global-error.tsx`) and whether failed JS chunks leave users with a blank or broken page.

### 3. Vercel Deployment and Caching
- Inspect `next.config.*`, `vercel.json`, and `middleware.ts` / `proxy.ts` for custom headers, redirects, or rewrites affecting `/_next/static/` or HTML routes.
- Check HTML vs static asset caching (`revalidate`, `force-dynamic`, `Cache-Control`) for potential deployment-version mismatches where cached HTML requests old hashed CSS/JS chunk filenames that no longer exist after a deploy.
- Check for any service worker (`sw.js`, PWA registration) or aggressive browser/CDN caching that could serve stale manifests or assets.

### 4. Browser Compatibility (Android WebView & In-App Browsers)
- Inspect `package.json` (`tailwindcss` version, `browserslist`), `src/app/globals.css`, and the **compiled production CSS** for modern CSS features that cause whole-stylesheet or rule drops in older Android System WebView, UC Browser, Opera Mini, or in-app browsers:
  - `@layer` (requires Chrome/Android WebView 99+; if unsupported, entire `@layer base` and `@layer utilities` blocks are ignored, producing unstyled HTML).
  - `oklch()`, `oklab()`, and `lab()` (Tailwind v4 / Lightning CSS often compiles `oklch()` into `lab()`, which requires Chrome/Android WebView 111+ / Safari 15+).
  - `color-mix()` (requires Chrome/Android WebView 111+ / Safari 16.2+).
  - `@property`, `backdrop-filter`, CSS nesting, and `:where()` / `:is()`.
- Check browser API usage (`navigator.clipboard`, `navigator.geolocation`, `IntersectionObserver`, `AbortSignal.timeout`, `sessionStorage`/`localStorage` under restricted storage) for unguarded calls that throw in WebViews.
- Verify `<meta name="viewport">` / Next.js `viewport` export and responsive layout behavior (`100vh` vs `100dvh`, sticky bars, overflow).

### 5. Automated Testing Recommendations
- Recommend focused Playwright tests (without installing Playwright unless asked) covering:
  - Successful CSS loading (no failed `/_next/static/css/` or `/_next/static/chunks/*.css` requests, computed styles applied).
  - Successful JavaScript loading (no failed `/_next/static/chunks/` requests).
  - Zero failed network assets (`status >= 400` or `requestfailed`).
  - Zero uncaught `pageerror` or `console.error` hydration/runtime errors.
  - Homepage rendering (hero, search controls, worker cards visible and styled).
  - Worker listing and profile rendering (`/workers`, `/workers/[id]`).
  - Mobile viewport rendering (e.g., `390x844` with no horizontal overflow and tap targets intact).

---

## Output Format

Structure the final audit report with these sections:

1. **Executive Summary:** Most likely root cause(s) of the unstyled HTML symptom and overall resilience rating.
2. **Findings by Category (1–4):** Each finding labeled with:
   - **Severity:** Critical / High / Medium / Low
   - **Status:** Confirmed / Potential Risk
   - **Evidence:** Exact file paths, line numbers, config values, or live header/build observations
   - **Recommended Fix:** Minimal, practical fix without unnecessary rewrites
3. **Prioritized Action Plan:** Ordered by likelihood and user impact.
4. **Playwright Verification Suite (Section 5):** Recommended test cases and assertions tailored to the observed routes and selectors.
