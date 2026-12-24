# HydroSync Website-Wide CSS Audit Report

**Scope:** Public website (23+ routes), Auth flows (`/login`, `/signup`, `/register`, `/reset-password`, `/account`, `/admin/login`), Admin Portal (`/admin/*`), UI primitives (`src/components/ui/*`), `src/app/globals.css`, `tailwind.config.ts`, `postcss.config.js`, and `src/app/layout.tsx`.

---

## Root Causes Identified & Repaired

1. **110 Undefined `text-theme-text` Utility Calls**
   - **Cause:** `tailwind.config.ts` exported `theme.body` (`--color-body`), `theme.heading`, `theme.muted`, `theme.secondary-text` — `theme.text` was missing. Over 110 inputs, selects, textareas, and paragraphs used `text-theme-text`, yielding zero Tailwind CSS output and falling back to default black text in Dark Mode.
   - **Fix:** Added `text` alias in `tailwind.config.ts` AND replaced all 110 occurrences across public/admin files with `text-theme-body` / `ds-input` / `ds-textarea`.

2. **Dark Mode Link & Label Contrast Failure (`text-brand-primary`)**
   - **Cause:** Over 50 public eyebrows, category pills, icons, and links used static `text-brand-primary` (`#0B3970`) directly on dark `#07152B` / `#0D2342` cards without dark-mode overrides.
   - **Fix:** Added semantic `--color-link` (`#0786C7` Light -> `#78B5DB` Midnight Sky Dark) mapped to `text-theme-link` and converted all category badges, eyebrows, icons, and text links to `text-theme-link` / `bg-theme-link/10`.

3. **Tailwind v4-Only Classes & Uninstalled Animation Utilities**
   - **Cause:** `signup/page.tsx`, `admin/*` pages, and `cms-ui.tsx` used `focus:outline-hidden` and `backdrop-blur-xs` (Tailwind v4 syntax; project uses Tailwind v3.4.17), and `navbar.tsx` used `animate-in fade-in-50 zoom-in-95` without `tailwindcss-animate` installed.
   - **Fix:** Replaced every `focus:outline-hidden` with `focus:outline-none focus:ring-2 focus:ring-theme-link/20`, removed dead `animate-in` classes, and removed all `backdrop-blur-*` glassmorphism across navbar, modals, overlays, and signup cards.

4. **Auth Page Styling Divergence**
   - **Cause:** `/signup` used `font-sans`, `rounded-3xl`, `backdrop-blur-xl`, and blurred decorative glow orbs (`blur-[140px]`), visually diverging from `/login`, `/admin/login`, and `/reset-password`.
   - **Fix:** Unified all auth screens onto solid `bg-theme-surface`, `rounded-2xl`, `border-theme-border`, `ds-input`, `ds-label`, and `Button`.

5. **Navbar Double ThemeToggle Bug (`1024px–1279px`)**
   - **Cause:** Desktop actions used `hidden lg:flex` (`>= 1024px`) while mobile menu controls used `flex xl:hidden` (`< 1280px`), rendering two `ThemeToggle` controls side-by-side at `lg`.
   - **Fix:** Synchronized both desktop navigation and desktop actions to `hidden xl:flex` and mobile toggle/hamburger cleanly to `flex xl:hidden`.

6. **Dev/Build `.next` Cache Collision (Root Cause of Unstyled HTML)**
   - **Cause:** Running `npm run build` (`prebuild -> clean-cache.js`) cleared `.next/` while `next dev` was running on port 3000, causing `/_next/static/css/app/layout.css?v=...` to return `404 Not Found` and render bare unstyled HTML.
   - **Fix:** Isolated `next.config.ts` (`distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next'`), updated `scripts/clean-cache.js` (`dev` / `build` / `all`), updated `package.json` (`predev` cleans `dev`, `prebuild` cleans `build`), and ignored `/.next-dev/` in `.gitignore`.

7. **Cross-Page Container Misalignment, Auth Layout Isolation & Unified `<Select>` Controls**
   - **Cause:** `<PageHero>` aligned to `1240px` `<Container>`, while inner catalog pages (`about`, `services`, `courses`, `internships`, `events`, `projects`, `team`, `gallery`, `blog`, `contact`, etc.) overrode width to `max-w-5xl` or `max-w-6xl`. Auth pages (`/login`, `/signup`, `/register`, `/reset-password`) also showed public Navbar/Footer wrappers until excluded in `site-layout-wrapper.tsx`, and forms in `apply-form.tsx`, `courses-directory.tsx`, `internships-directory.tsx`, `collection-cms-manager.tsx`, and `admin/team-access/page.tsx` used raw `<select className="ds-input">` without theme-consistent chevrons or `color-scheme`.
   - **Fix:** Standardized catalog and directory grids onto `<Container>`, excluded auth pages from the public shell, added `color-scheme: light/dark` in `globals.css`, aligned the mobile nav drawer flush at `top-[72px]`, and converted raw form `<select>` inputs to `<Select>` (`@/components/ui/select`).

---

## Live Browser Validation Status
- **Headless Chromium CDP Audit (31 routes across `320px`–`1920px`, Light & Midnight Sky Dark themes):**
  - **Stylesheets & Fonts:** `100%` loaded (`stylesheets=1`, `allSheetsLoaded=true`), zero console errors, zero failed local asset requests; `Space Grotesk` applied on headings (`60px` desktop hero, `50px` inner `h1`) and `Inter` applied on body (`16px`).
  - **Horizontal Overflow:** `0` overflows (`scrollWidth === innerWidth`) across all `31` audited routes (`/` through `/faq`, `/privacy`, `/terms`, `/refund-policy`, `/sitemap`, `/login`, `/signup`, `/register`, `/reset-password`, `/access-denied`, `/admin/login`, and `404`) at all `11` viewports (`320px`, `360px`, `375px`, `390px`, `430px`, `600px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px`).
  - **Visual Screenshots Verified:** Light and Midnight Sky Dark screenshots inspected at desktop (`1440px`), mobile (`375px`, `320px`), open mobile navigation drawer (`375px`), `/courses`, `/contact`, `/apply`, `/login`, and `/admin/login`.
