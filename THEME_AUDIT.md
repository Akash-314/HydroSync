# Light & Midnight Sky Dark Theme Audit

**Theme Provider:** `next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`)  
**Controlled Toggle:** `src/components/ui/theme-toggle.tsx`

---

## 1. Color Token Alignment Verification

| Token | Light Mode (`:root`) | Midnight Sky Dark Mode (`.dark`) | Usage |
| :--- | :--- | :--- | :--- |
| `--color-bg` | `#F3F8FC` | `#07152B` | Root body & canvas background |
| `--color-bg-alt` | `#FFFFFF` | `#0A1B34` | Alternating sections, Admin/Nav header bars |
| `--color-surface` | `#FFFFFF` | `#0D2342` | Cards, Auth boxes, Admin modals |
| `--color-elevated` | `#FFFFFF` | `#122D50` | Secondary buttons & elevated surfaces |
| `--color-heading` | `#102E4A` | `#F5F7FB` | `h1–h6`, card titles, form values |
| `--color-body` | `#425B70` | `#CFD9E6` | Primary prose & body text |
| `--color-muted` | `#74899A` | `#ACBDCF` | Captions, placeholders, timestamps |
| `--color-border` | `#DCE7EF` | `#244365` | Input, card, & header borders |
| `--color-divider` | `#DCE7EF` | `#1D3655` | Subtle internal card/table dividers |
| `--color-link` | `#0786C7` | `#78B5DB` | Eyebrows, links, active nav & category labels |
| `--color-primary` | `#0B3970` | `#003F88` | Primary buttons |
| `--color-cta` | `#0B3970` (`#FFFFFF` text) | `#FDC500` (`#101820` text) | Primary Yellow CTA in Midnight Sky |
| `--color-success` | `#15803D` | `rgb(34 197 94)` | Confirmation alerts & published badges |
| `--color-warning` | `#C47A15` | `#FDC500` | Draft status & warnings |
| `--color-error` | `#C43D4D` | `rgb(248 113 113)` | Validation errors & destructive actions |

---

## 2. Visual Policy Compliance
- Solid backgrounds applied across sticky headers, dropdown menus, modals, auth cards, and admin panels.
- Removed `backdrop-blur-*` glassmorphism effects and neon background glow orbs (`signup/page.tsx`).
- Eliminated dark-on-dark `text-brand-primary` contrast defects (`#0B3970` on `#0D2342`) by migrating text links, labels, and badges to `text-theme-link`.
- Replaced `bg-black/50` and `bg-black/60` modal overlays with theme-consistent `#07152B/75`.
