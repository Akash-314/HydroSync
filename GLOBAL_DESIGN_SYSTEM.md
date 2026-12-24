# HydroSync Global Design System

**Framework:** Next.js 15 + Tailwind CSS 3.4 + CSS Custom Properties (`src/app/globals.css`)  
**Tokens Source:** `tailwind.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`

---

## 1. Typography System

- **Headings / Display:** `Space Grotesk` (`--font-space-grotesk`, mapped to `font-heading` and `font-display` via `next/font/google`).
- **Body / UI:** `Inter` (`--font-inter`, mapped to `font-body` and `font-sans`).
- **Technical Values / Badges:** `font-mono` (`ui-monospace`, `SFMono-Regular`, `Menlo`, `Consolas`).

| Level | Class | Mobile (`< 640px`) | Tablet (`sm:`) | Desktop (`lg:`) | Line Height | Weight |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Hero H1 | `.ds-hero-h1` | `36px` | `48px` | `62px` | `1.08` | `700` |
| Page H1 | `.ds-h1` | `32px` | `42px` | `50px` | `1.12` | `700` |
| Section H2 | `.ds-h2` | `27px` | `32px` | `38px` | `1.18` | `600` |
| Subsection H3 | `.ds-h3` | `22px` | `25px` | `28px` | `1.24` | `600` |
| Card Title | `.ds-card-title` | `18px` | `20px` | `20px` | `1.30` | `600` |
| Body Copy | `.ds-body` | `15px` | `16px` | `16px` | `1.65` | `400` |
| Supporting | `.ds-support` | `13px` | `14px` | `14px` | `1.55` | `400` |
| Metadata / Eyebrow | `.ds-meta` | `12px` | `13px` | `13px` | `1.4` | `500–600` |

---

## 2. Layout & 8px Spacing Scale

- **Page Container:** `Container` (`max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 w-full`)
  - Mobile horizontal gutter: `20px` (`px-5`)
  - Tablet horizontal gutter: `32px` (`sm:px-8`)
  - Desktop horizontal gutter: `48px` (`lg:px-12`)
- **Section Vertical Spacing:** `.ds-section` (`py-14 sm:py-16 lg:py-24`) -> `56px` mobile, `64px` tablet, `96px` desktop.
- **Border Radii:** Cards `16px` (`rounded-2xl`), Controls/Inputs/Buttons `8px` (`rounded-md` = `8px` in Tailwind config), Pills `rounded-full`.
- **Overflow Guard:** `overflow-x-hidden` on `body` prevents horizontal scrollbars at all tested breakpoints (`320px–1920px`).

---

## 3. Dual Color System (Solid Surfaces, Zero Glassmorphism)

### Light Theme (`:root`)
- Background / Surface: `#F3F8FC` (`--color-bg`) / `#FFFFFF` (`--color-surface`)
- Heading / Body / Muted: `#102E4A` / `#425B70` / `#74899A`
- Border & Divider: `#DCE7EF`
- Primary / Secondary / Accent / Link: `#0B3970` / `#0786C7` / `#24A5D5` / `#0786C7`
- Innovation Green: `#159B78`
- Success / Warning / Error: `#15803D` / `#C47A15` / `#C43D4D`

### Midnight Sky Dark Theme (`.dark`)
- Backgrounds: `#07152B` (`bg`), `#0A1B34` (`bg-alt`), `#0D2342` (`surface`), `#122D50` (`elevated`), `#18385C` (`elevated-secondary`)
- Text: `#F5F7FB` (`heading`), `#CFD9E6` (`body`), `#ACBDCF` (`muted`)
- Borders / Dividers: `#244365` / `#1D3655`
- Interactive Brand Colors: Imperial `#00296B`, French `#003F88`, Steel Azure `#00509D`, Yellow CTA `#FDC500` (Hover `#FFD500`, Text `#101820`), Link Accent `#78B5DB`
