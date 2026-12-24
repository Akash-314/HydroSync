# Responsive Design Audit & Breakpoint Standards

**Target Breakpoints:** `320px`, `360px`, `375px`, `390px`, `430px`, `600px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px`

---

## Responsive Repairs Implemented

1. **Global Horizontal Overflow Prevention**
   - `html, body` include `max-width: 100%; overflow-x: hidden;` in `src/app/globals.css`.
   - Admin tables (`admin/courses`, `admin/internships`, `admin/events`, `admin/projects`, `admin/team`, `admin/blog`, `admin/submissions`, `collection-cms-manager.tsx`) remain wrapped in `overflow-x-auto` containers so narrow viewports (`320px–430px`) never push page width outward.
   - **Verified:** Headless Chromium CDP (`Emulation.setDeviceMetricsOverride`) measured `scrollWidth <= innerWidth` across all 31 audited routes at all 11 viewports (`320px` through `1920px`).

2. **Navigation Collapse Alignment (`320px–1920px`)**
   - `< 1280px` (`320px` through `1024px`): Compact mobile header (`h-[72px]`) with brand mark, single `<ThemeToggle />`, and accessible hamburger drawer (`fixed inset-x-0 top-[72px] bottom-0 z-50 bg-theme-surface dark:bg-theme-bg overflow-y-auto`).
   - `>= 1280px` (`1280px`, `1440px`, `1920px`): Full horizontal navigation links + Institution/Resource dropdowns + Auth/CTA controls cleanly spaced inside `max-w-[1240px]`.

3. **Typography Fluidity (`sm:` & `lg:` tiers)**
   - Hero H1 scales cleanly from `36px` (mobile `320px–639px`) -> `48px` (`sm:`) -> `62px` (`lg:`) without word clipping on narrow `320px` viewports.
   - Page H1 (`ds-h1`) scales `32px -> 42px -> 50px`; Body text maintains `15px` on mobile and `16px` on tablet/desktop.

4. **Grid Reorganization Across Viewports**
   - Service/Course/Blog/Project/Team/Gallery grids transition `grid-cols-1` (`320px–767px`) -> `md:grid-cols-2` (`768px–1023px`) -> `lg:grid-cols-3` (`>= 1024px`).
   - Homepage Hero & Course Detail headers collapse asymmetrically (`lg:grid-cols-12` on desktop -> stacked `grid-cols-1` on mobile/tablet).
   - Admin Panel uses a collapsible off-canvas mobile sidebar (`fixed inset-y-0 left-0 w-64 -translate-x-full` -> `lg:static lg:translate-x-0`) paired with responsive header controls.
