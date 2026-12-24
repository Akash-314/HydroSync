# HydroSync Component Style Guide

**UI Primitives Directory:** `src/components/ui/` & `src/components/admin/cms-ui.tsx`

---

## Standardized Reusable Components

1. **Buttons (`src/components/ui/button.tsx`)**
   - Border radius: `8px` (`rounded-md`).
   - Sizes: `sm` (`h-9 px-3.5 text-[13px]`), `md` (`h-11 px-5 text-sm`), `lg` (`h-12 px-6 text-[15px]`), `icon` (`h-10 w-10`).
   - Variants: `primary` / `blue` (Brand Blue `#0B3970` -> Dark French Blue `#003F88`), `cta` (`#0B3970` Light / `#FDC500` Midnight Yellow Dark), `secondary` (bordered surface), `outline`, `ghost`, `link` (`text-theme-link`), `danger`.

2. **Form Controls (`input.tsx`, `select.tsx`, `textarea.tsx`, `cms-ui.tsx`, `.ds-input`)**
   - Unified `h-11` (`44px`) height for `<Input />`, `<Select />`, `.ds-input`, and `.ds-select`; `min-h-[108px]` for `<Textarea />` / `.ds-textarea`.
   - Border: `1px solid` `border-theme-border`; Focus state: `border-theme-link` + `ring-2 ring-theme-link/20`.
   - Labels: `.ds-label` (`13px font-semibold text-theme-heading`).

3. **Cards (`src/components/ui/card.tsx`, `.ds-card`)**
   - Border radius: `16px` (`rounded-2xl`); Padding: `p-6 sm:p-7`; Border: `border-theme-border`; Background: `bg-theme-surface`.
   - Headings inside cards use `.ds-card-title` (`18px–20px`); supporting copy uses `.ds-support` (`13px–14px`).

4. **Badges & Alerts (`src/components/ui/badge.tsx`, `.ds-alert-*`)**
   - Badges use rounded-full pills (`12px`) with semantic 10% tints and matching text/border (`badge-success`, `badge-warning`, `badge-error`, `badge-neutral`, `badge-highlight`).
   - Success, Warning, and Error banners use `--color-success`, `--color-warning`, and `--color-error` across both Light and Midnight Sky themes.

5. **Modals, Empty States, Error States & Loading States**
   - `Modal` (`src/components/ui/modal.tsx`): `bg-[#07152B]/75` backdrop, solid `bg-theme-surface rounded-2xl p-6 sm:p-7`, `max-h-[90vh] overflow-y-auto`.
   - `EmptyState` & `ContentEmptyState`: Clean centered `rounded-2xl` surface with semantic icon badge, `.ds-card-title`/`.ds-h3`, and single optional action.
   - `ErrorState` & `LoadingState`: Centered feedback containers aligned with semantic theme tokens.
