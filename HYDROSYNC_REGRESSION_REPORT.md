# HydroSync Innovations LLP — Existing Website Regression & Performance Report (Tests 10 & 12)

**Date:** 2026-12-16  
**Build Command:** `npm run build` (Next.js 15.5.29)  
**Server Target:** `http://localhost:3000`

---

## 1. Compilation & Production Build Regression (`Test 10`)

- `npx tsc --noEmit`: **PASS** (`0` TypeScript errors after aligning `EnrollmentStatusHistoryRow`, `RecordedLectureRow`, `LiveSessionCategory`, `LiveSessionKind`, and `EnrichedLearnerEnrollment` types).
- `npm run build`: **PASS** (`Compiled successfully in 24.3s`, `60/60` static pages generated, middleware `96.1 kB`, total run `1m1s`, exit code `0`).
- **New Routes Built Cleanly:**
  - `/portal` (`236 B`, `106 kB` First Load JS)
  - `/portal/programs` (`236 B`, `106 kB`)
  - `/portal/live-classes` (`236 B`, `106 kB`)
  - `/portal/recorded-lectures` (`2.79 kB`, `118 kB`)
  - `/portal/notifications` (`3.17 kB`, `192 kB`)
  - `/portal/profile` (`2.52 kB`, `118 kB`)
  - `/api/admin/notifications` (`293 B`, `103 kB`)

---

## 2. Public Route & Navigation Regression (`Test 10`)

All **27** public/auth routes were requested over HTTP on the running server (`verify_comprehensive_e2e.mjs`) and returned **HTTP `200 OK`**:

- **Public Marketing & Content Routes:** `/`, `/about`, `/services`, `/team`, `/gallery`, `/courses`, `/internships`, `/live-classes`, `/for-schools`, `/for-colleges`, `/projects`, `/events`, `/blog`, `/contact`, `/apply`, `/careers`, `/certifications`, `/partners`, `/testimonials`, `/faq`, `/privacy`, `/terms`, `/refund-policy`, `/sitemap`.
- **Auth Entry Routes:** `/login`, `/signup`.
- **Regression Guarantees Observed:**
  - Zero `500` responses or unhandled exceptions when remote collections contain `0` rows (empty-state components render cleanly on `/services`, `/team`, `/gallery`, `/courses`, `/internships`, `/live-classes`, `/for-schools`, `/for-colleges`).
  - Public forms (`POST /api/contact`, `POST /api/newsletter`) validate bad payloads cleanly (`HTTP 400`).
  - Navigation shows zero `Management Portal` links and zero `NotificationBell` elements when logged out.

---

## 3. Theme Tokens & Responsive CSS Verification (`Test 10`)

- **HTTP Stylesheet Verification (`verify_css_http.mjs`):**
  - Stylesheet `/_next/static/css/app/layout.css` served `HTTP 200` (`89,339` bytes).
  - Verified Light theme tokens (`#F3F8FC`), Midnight Sky dark theme tokens (`#07152B`), and Primary Yellow CTA (`#FDC500`) present in the compiled stylesheet.
- **Limitation (Not Executed Visually):** Live Chrome DevTools rendering inspection across `1440x900` Desktop and `375x812` Mobile viewports failed to connect (`DevToolsActivePort` missing because Chrome remote debugging was not enabled on the machine). Interactive DOM theme switching and pixel layout alignment remain unverified in a live browser window until Chrome remote debugging is active.

---

## 4. Performance & Cache Invalidation Verification (`Test 12`)

### A. Warm SSR Route Latency & Payload Size (Dev Server, `verify_probe_followup.mjs`)

| Route | HTTP Status | Warm Latency (ms) | HTML Bytes |
| :--- | :---: | :---: | :---: |
| `/` | 200 | 855 ms | 72,059 B |
| `/services` | 200 | 244 ms | 87,008 B |
| `/team` | 200 | 198 ms | 82,717 B |
| `/gallery` | 200 | 211 ms | 72,131 B |
| `/courses` | 200 | 230 ms | 76,096 B |
| `/internships` | 200 | 311 ms | 77,885 B |
| `/live-classes` | 200 | 225 ms | 83,473 B |
| `/for-schools` | 200 | 314 ms | 86,961 B |
| `/for-colleges` | 200 | 280 ms | 87,115 B |

### B. Architectural Efficiency Checks

- **Zero Wasted Public Middleware Calls:** `src/middleware.ts` checks for `sb-*` auth cookies and bypasses `supabase.auth.getUser()` network calls on unauthenticated public marketing requests.
- **Parallel Server Fetching:** `/portal` layout/pages, `/for-schools`, `/for-colleges`, and `/live-classes` fetch catalog & participant queries concurrently with `Promise.all(...)`.
- **Granular Cache Invalidation (`revalidatePath`):** Confirmed present across all public/portal mutation handlers (`services`, `services/[id]`, `team`, `team/[id]`, `gallery`, `gallery/[id]`, `courses`, `courses/[id]`, `batches`, `internships`, `internships/[id]`, `internships/cycles`, `internships/cycles/[id]`, `internships/fields`, `internships/applications`, `internships/lectures`, `institutional`, `enrollments`, `enrollments/[id]`, `live-sessions`, `pages/[slug]`, `settings`), avoiding full redeployments on ordinary content updates.
- **Realtime Channel Scoping:** `NotificationBell` opens at most one private channel (`user-notifications:<userId>`, `{ config: { private: true } }`) only when `authUser.id` is authenticated; logged-out visitors open zero WebSocket subscriptions.
