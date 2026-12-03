# AgriFlow Farmer Web — Admin Web UI Parity Design

**Date:** 2026-12-03
**Status:** Ready for User Approval (Builder Check Completed)
**Target Repo:** `AgriFLow_Farmer_Web`
**Reference UI:** `https://agri-f-low-admin-web.vercel.app/`

---

## 1. Intent & Why

Align the visual design system, typography, color palette, layout patterns, and authentication screens of **AgriFlow Farmer Web** with **AgriFlow Admin Web** so both portals look like one cohesive product family.

Today, Farmer Web layers a "Botanical Forest" palette (`#F3F6EC` canvas, `#15302A` dark buttons, `Fraunces` serif headings) and an OS-triggered dark mode (`ThemeContext` + `html.dark` overrides in `globals.css`) on top of an earlier emerald/slate codebase. That divergence creates jarring visual differences between the two sites, dark-mode contrast failures on public pages, and completely separate dark auth screens (`/login`, `/register`, `/forgot-password`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Unify the **entire** Farmer Web (public pages, auth flows, and logged-in `(farmer)` portal) onto Admin Web's **light-only** design system:
  - Font: `Inter` (`font-sans`) for headings and body, `JetBrains Mono` (`font-mono`) for farmer codes and tabular amounts.
  - Palette: `slate-50` (`#f8fafc`) / `white` surfaces, `slate-900` (`#0f172a`) primary ink, `slate-600`/`slate-500` secondary ink, green `brand-*` (`brand-600: #16a34a`, `brand-700: #15803d`, `brand-950: #052e16`), `emerald-*`, and amber `harvest-*` (`harvest-400: #fbbf24`, `harvest-500: #f59e0b`).
- Eliminate dark mode across the app (remove OS dark-mode auto-switching, `html.dark` CSS overrides, and dark-mode toggles in `PublicNavbar`, `FarmerHeader`, and `settings/page.tsx`).
- Redesign `/login` to match Admin Web's 50/50 emerald-gradient + white card split layout, and redesign `/forgot-password` and `/register` to match Admin Web's `.agro-bg` light centered card pattern.
- Prevent desktop navbar wrapping at `1280px–1440px`, remove the broken dark-mode theme switch, and style the public `EN / తె / हि` language switcher cleanly to match Admin Web (wiring nav links to the newly added `public.json` translations).
- Remove all legacy Botanical Forest classes (`forest`, `canopy`, `meadow`, `canvas`, `botanical-*`, `amberwarm`, `clay`, `earth`, `font-display`) so no conflicting styling tokens remain.

### Non-Goals
- Modifying backend APIs or fixing the external `404` / CORS errors on `agriflow-backend-760e.onrender.com`.
- Changing business logic, API service contracts, React Query hooks, or farmer workflows (crops, seed store, warehouses, grain sales, ledger, KYC, push notifications).
- Removing farmer-only features (`/register` 3-step OTP onboarding, `MarketRateTicker`, `MarketRateChart`, or Telugu/Hindi i18n on `/login` and authenticated farmer portal pages).

### Anti-Goals
- Do **not** copy Admin-specific copy onto the Farmer site (keep `AgriFlow [FARMER]`, `Farmer Sign In`, `Register Now`, and farmer portal labels).
- Do **not** break existing Vitest assertions or Playwright E2E selectors (`getByLabel(/registered mobile/i)`, `/sign in|access my farm portal/i`, `Historical Price Trend`, `Farmer Name`, `Mobile Number`, `Message / Query`, `Submit Message`, `Live Commodity Market Rates Ticker`). *(Builder call: update only `e2e/farmer-portal.spec.ts` lines 229–232 where it tests the removed `'Switch to Dark'`/`'Switch to Light'` buttons so it asserts light-only mode and language selection instead.)*
- Do **not** store passwords in `localStorage` if implementing a "Remember Me" UI checkbox on `/login`.

---

## 3. Constraints & Security Safeguards

- **Framework & Stack:** Next.js 15 (App Router), React 19, Tailwind CSS 3.4, TypeScript strict build (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`).
- **Route Compatibility:** Keep all existing routes and redirects (`/farmer/*`, `/seeds-catalog`).
- **Security & Privacy:**
  - Preserve existing cookie/token session flow in `AuthContext` and `authService`; never persist credentials in `localStorage` or log sensitive fields.
  - If `/login` includes a `Remember Me` checkbox to match Admin Web visually, only remember the non-sensitive preference or phone convenience (never password/secrets), or bind it safely to auth persistence behavior supported by `AuthContext`.
  - Keep framework-native JSX escaping (no `dangerouslySetInnerHTML`, no `innerHTML`) and keep `rel="noopener noreferrer"` on external links.
  - Preserve accessible labels, `aria-invalid`, `aria-expanded`, and focus-visible rings on all interactive controls.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoff | Decision |
| :--- | :--- | :--- | :--- |
| **A. Full Token & Component Unification** | Replace Botanical Forest tokens and `Fraunces` in `tailwind.config.ts`/`layout.tsx` with Admin Web's `Inter` + `brand`/`harvest`/`slate` system, lock `ThemeContext` to light-only, redesign auth pages, and migrate `(farmer)/*` and `src/components/ui/*` off legacy token names. | Touches ~40 files across `(farmer)/*` and `ui/*`, but leaves zero semantic mismatches (`bg-forest` used as ink vs button fill) or dark-mode CSS hacks. | **Chosen** |
| **B. Remap Botanical Tokens + Redesign Auth/Navbar** | Keep `bg-canvas`, `text-forest`, `bg-meadow`, and `font-display` names in `(farmer)/*` and alias their hex/font values in `tailwind.config.ts`. | Smaller diff in `(farmer)/*`, but keeps misleading class names and breaks where `forest` served as both dark ink and solid button fill. | Rejected |

---

## 5. Detailed Design

### 5.1 Typography, Tailwind Tokens & Global Styles
- **`src/app/layout.tsx`:**
  - Keep the Google Fonts stylesheet `<link>` strategy (avoiding `next/font/google`, which caused Vercel build crashes in commit `fc5d424`), updating the `<link>` href to load `Inter:wght@300;400;500;600;700;800;900` and `JetBrains+Mono:wght@500;600;700` instead of `Fraunces` and `Manrope`.
  - Set `<body>` class to `min-h-screen bg-slate-50 text-slate-900 antialiased flex flex-col font-sans`.
- **`tailwind.config.ts`:**
  - Set `fontFamily`: `sans: ['var(--font-inter)', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']`, `mono: ['var(--font-jetbrains)', 'ui-monospace', 'monospace']`.
  - Define `brand` using Admin Web's green palette (`50: #f0fdf4`, `100: #dcfce7`, `200: #bbf7d0`, `300: #86efac`, `400: #4ade80`, `500: #22c55e`, `600: #16a34a`, `700: #15803d`, `800: #166534`, `900: #14532d`, `950: #052e16`) and `harvest` using Admin Web's amber palette (`50: #fffbeb`, `100: #fef3c7`, `200: #fde68a`, `300: #fcd34d`, `400: #fbbf24`, `500: #f59e0b`, `600: #d97706`, `700: #b45309`, `800: #92400e`, `900: #78350f`).
  - Remove Botanical Forest custom color groups (`canvas`, `meadow`, `forest`, `canopy`, `amberwarm`, `clay`, `botanical`, `earth`) and drop `darkMode: 'class'`.
- **`src/app/globals.css`:**
  - Set `:root` `--font-inter: 'Inter', system-ui, -apple-system, sans-serif;`, `--font-jetbrains: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;`, `--background: #f8fafc`, `--foreground: #0f172a` (removing `--font-fraunces` and `--font-manrope`).
  - Remove all `html.dark` selectors, `h1, .font-display` Fraunces rule, and `.botanical-card`.
  - Add Admin Web auth/backdrop helpers:
    - `.auth-gradient { background: linear-gradient(135deg, #1a5c38, #0f3d25 50%, #1a5c38); }`
    - `.agro-bg` (`#f8fafc` with subtle green `rgba(26, 92, 56, 0.04)` and amber `rgba(212, 160, 23, 0.04)` radial glows)
    - `.glass-card` (frosted white `rgba(255,255,255,0.92)` border `rgba(229,231,235,0.8)` subtle shadow)

### 5.2 Light-Only Theme Enforcement (`src/context/ThemeContext.tsx`)
- Lock `ThemeProvider` to `{ theme: 'light', isDark: false, setTheme: no-op, toggleTheme: no-op }`.
- On mount, actively remove `'dark'` from `document.documentElement.classList` and clear any stale `agriflow_theme` `'dark'` entry from `localStorage` so returning users never get stuck in dark mode.

### 5.3 Shared UI Components (`src/components/ui/*` & `ToastContext.tsx`)
- **`Button.tsx`:**
  - `primary`: `bg-brand-600 hover:bg-brand-700 text-white shadow-sm hover:shadow-brand-600/20 focus-visible:ring-brand-500`
  - `secondary`: `bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 focus-visible:ring-slate-400`
  - `harvest`: `bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold shadow-sm focus-visible:ring-amber-500`
  - `outline`: `border border-slate-300 hover:border-brand-400 text-slate-700 bg-white hover:bg-slate-50 focus-visible:ring-brand-500`
  - `ghost`: `text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:ring-slate-400`
  - `danger`: `bg-red-600 hover:bg-red-700 text-white shadow-sm focus-visible:ring-red-600`
- **`Input.tsx`, `Select.tsx`, `Textarea.tsx`:**
  - Labels: `text-slate-700` / `text-slate-800`; Borders: `border-slate-300`; Focus ring: `focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20`; Disabled: `bg-slate-50 text-slate-500`; Icons/placeholders: `text-slate-400`.
  - In `Select.tsx`, keep `appearance-none [-webkit-appearance:none] [-moz-appearance:none] bg-none` so only the custom right chevron renders.
- **`Card.tsx`, `Badge.tsx`, `Modal.tsx`, `Tabs.tsx`, `Breadcrumbs.tsx`, `PaginationBar.tsx`, `Skeleton.tsx`, `SortableTh.tsx`, `Tooltip.tsx`, `ToastContext.tsx`:**
  - Convert all `botanical-line`, `botanical-ink`, `botanical-muted`, `forest`, `canopy`, `meadow`, `canvas`, `amberwarm`, `clay` utilities to `slate-*`, `brand-*`, `emerald-*`, and `amber-*` equivalents matching Admin Web.
- **`MarketRateTicker.tsx` & `MarketRateChart.tsx`:**
  - `MarketRateTicker`: `bg-slate-900 text-slate-200 border-b border-slate-800` with `text-amber-400` `"Live Mandi"` badge and `font-mono` prices.
  - `MarketRateChart`: `#16a34a` observed area stroke/gradient, `#f59e0b` linear trend line, `#e2e8f0` grid lines, `bg-slate-50 border-slate-200` empty/loading state boxes.

### 5.4 Public Navbar, Footer & Public Pages
- **`PublicNavbar.tsx`:**
  - Match Admin Web's white sticky header (`bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs`), brand icon (`from-brand-700 via-brand-600 to-harvest-500`), wordmark (`Agri` `text-slate-900` + `Flow` `text-brand-600` + `Farmer` badge `bg-brand-100 text-brand-800`), active link (`bg-brand-50 text-brand-700 font-semibold`), inactive links (`text-slate-600 hover:text-slate-900 hover:bg-slate-50`), `Farmer Sign In` (`ghost`), and `Register Now` (`primary`).
  - *(Builder call)* Move the desktop/drawer breakpoint from `lg:` (`1024px`) to `xl:` (`1280px`) (`hidden xl:flex` and `xl:hidden`), keep `whitespace-nowrap`, use compact spacing (`px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm`) on nav links, and cap the authenticated `"Farmer Portal (Name)"` label with `max-w-[190px] truncate` so all 7 links + brand + language pills + CTAs fit on a single horizontal line at `1280px–1440px` without wrapping or overflow, while `<1280px` displays the clean drawer.
  - Remove the broken Sun/Moon dark-mode toggle, and restyle the `EN / తె / हि` language toggle (`bg-slate-100 border-slate-200` track, `bg-brand-600 text-white` active pill, `text-slate-600 hover:text-slate-900` inactive) while wiring `PublicNavbar` nav labels to `src/locales/*/public.json` keys (`navPublicHome`, `navPublicRates`, `navPublicSeeds`, `navPublicServices`, `navPublicAbout`, `navPublicContact`, `navPublicHelp`).
  - Mobile drawer: white background (`bg-white`), `bg-brand-50 text-brand-700` active item, `text-slate-700` inactive items.
- **`PublicFooter.tsx` & Public Routes (`/`, `/market-rates`, `/seeds`, `/services`, `/about`, `/contact`, `/help`, `/privacy`, `/terms`, `not-found.tsx`):**
  - Replace remaining `forest`, `canopy`, `meadow`, `canvas`, `botanical-*`, `amberwarm`, `font-display` references with `slate-*` / `brand-*` / `emerald-*` classes so all public subpages match Admin Web's crisp white cards below `#0f172a` (`bg-slate-900`) hero headers.
  - On `/` (`src/app/page.tsx`): ensure hero `"Register as Farmer"` uses vivid `bg-brand-600 hover:bg-brand-700` (from updated `Button` `primary`) and fallback/empty states remain clean and high-contrast.

### 5.5 Auth Pages (`/login`, `/register`, `/forgot-password`)
- **`/login` (`src/app/login/page.tsx`):**
  - Exact 50/50 split layout matching Admin Web:
    - **Left panel (`hidden lg:flex lg:w-1/2 auth-gradient bg-gradient-to-br from-emerald-600 to-emerald-900 flex-col items-center justify-center p-12 relative overflow-hidden`):**
      - Circular white emblem (`w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-8 shadow-xl border border-white/20 overflow-hidden`) rendering `/images/logo.jpeg`.
      - Title `"Sri Siva Sai Seeds"` (`text-3xl font-bold text-white`) and subtitle `"AgriFlow Farmer Portal"` (`text-white/75`).
      - 2×2 frosted tile grid (`bg-white/10 backdrop-blur-md rounded-2xl p-4 text-left border border-white/10 hover:bg-white/20 transition-all`):
        1. `🌾` **My Crops & Health** (`Growth stages & AI scans`)
        2. `🌱` **Certified Seeds** (`Direct warehouse orders`)
        3. `🏢` **Warehouse Storage** (`Slot booking & intake`)
        4. `📊` **Mandi Rates & Payouts** (`Live prices & bank settlement`)
    - **Right panel (`w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 bg-white`):**
      - Top bar: mobile-only `Sri Siva Sai Seeds` emblem/link to `/` (`lg:hidden`) + `"Back to Home"` link on left, and `English / తెలుగు / हिंदी` pills (`bg-brand-100 text-brand-700 font-bold` active, `text-gray-500 hover:bg-gray-200` inactive) on top-right.
      - Centered white card (`w-full max-w-md mx-auto bg-white p-8 rounded-3xl shadow-sm border border-gray-100`):
        - Heading `"Welcome Back! 👋"` (and Telugu/Hindi equivalents via `LocaleContext`), subtitle `"Sign in to access your farmer dashboard"`.
        - Inputs using Admin Web light gray styling (`bg-gray-50 border-gray-200 focus:ring-emerald-500`) with `<label>` `"Registered Mobile Number"` (preserving E2E regex `/registered mobile/i`) and `"Password"` (with accessible Show/Hide password button).
        - Row with `Remember Me` checkbox (stores remembered phone number locally on submit if checked—never password) and `"Forgot Password?"` link (`text-emerald-600 hover:underline`) to `/forgot-password`.
        - Primary submit button: `bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl py-3.5 font-semibold shadow-md shadow-emerald-600/20` labeled `"Sign In"` (localized when Telugu/Hindi selected; matches E2E `/sign in|access my farm portal/i`).
        - Below card: `"New to Sri Siva Sai Seeds? Register your farm"` link (`text-emerald-600 hover:underline font-medium`) to `/register`.
- **`/forgot-password` (`src/app/forgot-password/page.tsx`):**
  - Convert to Admin Web's centered `.agro-bg` light page: `w-14 h-14 bg-brand-800 rounded-2xl` emerald leaf badge, `"Reset Password"` heading, `"Recover access to your Sri Siva Sai Seeds account"` subtitle, `.glass-card` white card containing the existing 2-step OTP flow (`1. Verify Mobile` -> `2. New Password` with password strength checklist), `bg-brand-800 hover:bg-brand-900` / `bg-emerald-600` primary button, and `"← Back to Login"` (`text-brand-600`) link below.
- **`/register` (`src/app/register/page.tsx`):**
  - Convert to matching `.agro-bg` light layout: clean white/transparent top bar (`AgriFlow [FARMER]` + `"Already registered? Sign In"` button with `whitespace-nowrap` so it doesn't wrap on `390px` mobile), centered white card (`rounded-3xl bg-white border border-slate-200 shadow-sm`), green `bg-emerald-600` 3-step indicator and `"Send Verification OTP ->"` button, preserving the entire 3-step OTP registration flow.

### 5.6 Logged-in Farmer Portal (`(farmer)/layout.tsx`, `FarmerSidebar.tsx`, `FarmerHeader.tsx`, `(farmer)/*`)
- **`(farmer)/layout.tsx`:**
  - Workspace background `bg-slate-50`; auth loading spinner screen on `bg-slate-50` with `bg-brand-600` icon; mobile bottom navigation bar `bg-white border-t border-slate-200` with `text-brand-600` active tab and `text-slate-500` inactive tabs.
- **`FarmerSidebar.tsx`:**
  - Clean Admin ERP-aligned dark-slate sidebar (`bg-slate-900 text-slate-300 border-r border-slate-800`) with `/images/logo.png` in white rounded badge, `bg-slate-800/80 border-slate-700` farmer identity card, `bg-brand-600 text-white` active route highlight, `hover:bg-slate-800 hover:text-white` inactive items, `bg-amber-400 text-slate-950` alert badge, and `bg-slate-800` language selector.
- **`FarmerHeader.tsx`:**
  - `bg-white/95 border-b border-slate-200`, sans-serif `text-slate-900` greeting, `bg-brand-50 text-brand-700 border-brand-200` `"Verified Farmer"` badge, `EN / తె / हि` language selector (`bg-slate-100` track, `bg-brand-600 text-white` active pill), **no dark-mode Sun/Moon toggle**, and `slate-*` popover/profile dropdowns.
- **All `(farmer)/*` pages (`dashboard`, `crops`, `crops/[id]`, `seed-store`, `warehouses`, `grain-sales`, `transactions`, `notifications`, `profile`, `settings`):**
  - Replace every `forest`, `canopy`, `meadow`, `canvas`, `botanical-*`, `amberwarm`, `clay`, and `font-display` token with Admin Web's `slate-*`, `brand-*`, `emerald-*`, and `amber-*` light classes (including updating SVG stroke hexes in `CropProgressRing` in `dashboard/page.tsx` from `#15302A`/`#E1E8D8` to `#16a34a`/`#e2e8f0`).
  - *(Builder call)* Keep the `dashboard/page.tsx` Weather Advisory hero card (lines 134–233) as a dark hero banner aligned with Admin Web's `/` hero gradient (`bg-gradient-to-br from-brand-950 via-slate-900 to-slate-900 text-white border border-slate-800`), replacing its hardcoded `#1B4D3E`/`#15302A`/`#12382D` hexes and `meadow`/`canopy`/`forest-soft` child classes with `text-brand-400`, `text-slate-300`, `bg-slate-800/80`, `border-slate-700`, and `bg-amber-400`/`bg-brand-600` accents. (`crops/[id]/page.tsx` already uses a light summary card after commit `af80782`.)
  - In `settings/page.tsx`: remove the Dark/Light Appearance Mode toggle card (leaving Portal Language and Browser Push Notifications intact).

---

## 6. Verification Plan

1. **Static & Unit Checks:**
   - `Select-String` / grep check confirming zero remaining `dark:`, `html.dark`, `Fraunces`, `font-display`, `botanical`, `amberwarm`, `bg-forest`, `text-forest`, `bg-canvas`, `bg-meadow`, `canopy`, or `#1B4D3E`/`#15302A`/`#12382D` hardcoded Botanical Forest hexes in `src/`.
   - `npm run typecheck` (`tsc --noEmit`) — passes with 0 errors.
   - `npm run lint` — passes with 0 errors.
   - `npm test` (Vitest unit/component tests) — all pass.
   - `npm run build` (Next.js production build) — succeeds with 0 errors.
2. **E2E Suite Adjustment:**
   - Update `e2e/farmer-portal.spec.ts` lines 229–232 (removing the obsolete `'Switch to Dark'` / `'Switch to Light'` clicks and verifying `html` stays light-only without class `dark`, plus verifying portal language selection in `/settings`). Run/verify `e2e/farmer-portal.spec.ts` checks where applicable.
2. **Security Checks:**
   - Verify no `dangerouslySetInnerHTML`, `innerHTML`, password persistence in `localStorage`, or unescaped user input is introduced.
   - Verify external links retain `rel="noopener noreferrer"` and password toggles retain `aria-label`.
3. **Visual & Browser Verification (Local Dev/Prod Server):**
   - Start local Next.js server (`127.0.0.1`) and verify rendered screenshots at `1440×900` and `390×844` across `/`, `/market-rates`, `/seeds`, `/services`, `/about`, `/contact`, `/help`, `/privacy`, `/terms`, `/login`, `/register`, and `/forgot-password`, confirming light-only rendering, single-line desktop navbar, crisp contrast, Admin-parity `/login` split layout, and zero console/page errors from UI code.
