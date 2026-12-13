<div align="center">

<img src="public/icon.svg" alt="Papayai logo" width="84" height="84" />

# Papayai

**Offline-first personal operating system & workspace PWA for freelancers (OSVC).**
Client pipeline, time tracking, Czech invoicing (PDF + SPD QR + ISDOC), cashflow forecasting, tax reserve, document vault, and live market tracking in a single Apple HIG inspired interface.

[![CI](https://github.com/Dawe583/Papayai/actions/workflows/ci.yml/badge.svg)](https://github.com/Dawe583/Papayai/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-2.0.0-0a84ff?style=flat-square)
![React](https://img.shields.io/badge/React-18.3-149eca?style=flat-square&logo=react&logoColor=white)
![Motion](https://img.shields.io/badge/Motion-14.14-0055ff?style=flat-square)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge%20Functions-3ecf8e?style=flat-square&logo=supabase&logoColor=white)
![Contrast](https://img.shields.io/badge/WCAG%20AA-6%20palettes%20x%20dark%2Flight-0284c7?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-Offline--First%20%2B%20IndexedDB-111520?style=flat-square)

[Features](#-core-features) · [Screenshots](#-screenshots) · [Design System](#-apple-hig-design-system) · [Architecture](#-offline-first-architecture) · [Routes](#-routes-22-views) · [Quick Start](#-quick-start) · [Quality Gates](#-testing--quality-gates)

</div>

---

## Overview

Papayai replaces fragmented spreadsheets, separate invoicing apps, static task trackers, and crypto watchlists with one fast, offline-first PWA built without heavy UI runtime bloat (`0` third-party UI component frameworks - custom accessible primitives, `motion/react` spring physics, `lucide-react` iconography, and a deterministic `esbuild` bundle).

- **Works offline immediately** - guest mode and demo data run locally with zero configuration; signed-in workspaces sync incrementally through a locked outbox queue (`LWW` + dead-letter diagnostics).
- **Tailored for Czech freelancers (OSVC)** - statutory VZP/OSSZ/FU deadline calendar, flat-tax (`Pausalni dan` bands 1-3) & percentage reserve tracking, embedded Roboto PDF invoices with full Czech diacritics, Czech comma decimals, vector SPD QR payments, ISDOC 6.0.2 XML + batch ZIP export, and Fio banka read-only statement sync.
- **Crafted around Apple HIG principles** - Liquid Glass floating navigation chrome, skeuomorphic & matte surfaces, concentric corner radii (`corner-shape: squircle` progressive enhancement), iOS-style sliding segmented controls, sticky sheet headers/actions, and verified WCAG AA contrast across all 12 theme combinations.

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Dashboard - Cupertino Dark (Skeuomorphic)</strong><br />
      <img src="docs/assets/dashboard-dark.png" alt="Papayai Dashboard in Cupertino Dark Skeuomorphic mode" />
    </td>
    <td align="center" width="50%">
      <strong>Dashboard - Cupertino Light (Skeuomorphic)</strong><br />
      <img src="docs/assets/dashboard-light.png" alt="Papayai Dashboard in Cupertino Light Skeuomorphic mode" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Jobs Pipeline - Focus Timer & Kanban</strong><br />
      <img src="docs/assets/jobs-dark.png" alt="Papayai Jobs Kanban and Focus Timer" />
    </td>
    <td align="center" width="50%">
      <strong>Cash & 13-Week Multi-Currency Forecast</strong><br />
      <img src="docs/assets/cash-dark.png" alt="Papayai Cashflow and 13-week forecast" />
    </td>
  </tr>
</table>

<p align="center">
  <strong>Mobile PWA Viewport (390x844) - Safe-area Bottom Dock & Touch Targets</strong><br /><br />
  <img src="docs/assets/mobile-dashboard.png" alt="Papayai Mobile PWA Dashboard at 390x844" width="290" />
</p>

---

## Core Features

### Workspace, Growth & Client CRM
- **Dashboard Bento & Briefs** - Unified Net Worth bar (Cash + Receivables + Crypto Portfolio), `Focus / Strain / Runway` pulse rings, Weekly Review, Month-End Close checklist, Morning Brief push notifications, Getting Started checklist, and `Cmd+K` Spotlight command palette.
- **Growth Studio** - Leads outreach funnel (`New -> Contacted -> Replied -> Meeting -> Won`), one-click `Convert to Client & Job`, Proposals, recurring Retainer Contracts, and an interactive Follow-up Queue (`Open`, `Snooze 7 days`, `Done`).
- **Jobs & Focus Billing Loop** - Drag/stage Kanban (`Discovery -> Proposal -> Building -> Delivery -> Paid & Done`) and List views, `25m / 50m / Stopwatch` Focus Timer that logs billable blocks straight onto jobs, `JobInspector` with real-time margin per hour, and read-only Client Project Portals (`#portal/<token>`).
- **Tasks, Promises & Clients** - Quick-add bar, List & Calendar views, Promises tracking with client lookup, Notes, Client health & LTV badges, Contacts panel, and Activity timeline with 14-day sparkline.

### Czech Invoicing, Cashflow & Tax Hub
- **Invoicing & Accounting** - Server-side sequential numbering (`RPC` with offline fallback), deposit invoices (`ZAL` series with duplicate & fully-covered gating, automatic deduction on final invoices), recurring invoice queue, credit notes (`DOB`), hand-rolled PDF generator (embedded Roboto Regular + Bold subsets, Czech diacritics, VAT breakdown, locked FX CZK equivalent, vector SPD QR), ISDOC 6.0.2 single XML + batch ZIP export, Accountant CSV export, and overdue `mailto:` escalation with CRM timeline logging.
- **Cashflow & Banking** - Collections queue (`CollectionsQueue`) prioritizing overdue/due-soon receivables with one-tap `Remind` / `Mark paid` / `QR / PDF`, editable payment-to-invoice reconciliation, 13-week multi-currency cash forecast (`CZK / EUR / USD`) with what-if scenarios and baseline comparisons, duplicate expense detection, Fio banka API sync (vault-stored token via Edge Function), and **AI Document Scanning** (photos + born-digital PDFs via lazy-loaded `pdfjs-dist`; receipts and supplier invoices with Czech account -> IBAN conversion, variable symbol and due date prefill, inline live SPD QR preview in `PaymentForm`, prompt-injection hardened Edge Function + vault attachment proof).
- **Mileage log** - In Cash, review trips by year or across all years, expand the monthly breakdown and export the selected trips with their original rates. The accountant ZIP includes `kniha-jizd.csv` when its selected period contains trips. These reimbursements are already in the payments CSV.
- **Tax Hub & Insights** - 15% / 20% / 25% reserve or Czech flat-tax bands (`Flat 1-3`), **Expenses & Receipt Proof Audit** (`ExpensesProofPanel` matching tax deductibility with IndexedDB vault proof coverage and direct receipt upload), statutory VZP/OSSZ/FU deadline shifting to next business day, 12-Month Runway Simulator, Yearly Revenue by Client, Invoice Aging CSV, Client Profitability margins, and printable Monthly Executive Report (`Markdown` / `PDF`).

### Document Vault, Sync & Client Portals
- **IndexedDB Document Vault** - Offline blob storage (`papayai-blobs-v1`) attached to payments, jobs, clients, and invoices, with a centralized **Document Vault** browser in Settings (entity filters, PNG/PDF modal preview with `URL.revokeObjectURL` cleanup, download, orphan detection & cleanup, and full base64 JSON backup/restore).
- **Sync Health Inspector** - Interactive status button in sidebar/menu opening `SyncHealthDialog` with online/offline state, last sync timestamp, per-collection outbox breakdown, dead-letter detection, and manual `Sync now`.
- **Editorial Public Links** - Standalone warm-paper public views for shared project progress (`#portal/<token>`) and shared invoices (`#invoice/<token>`) backed by strict server-side RPC allowlists.

### Live Market Tracker
- **50-Coin Market Feed** - CoinGecko primary feed with CoinLore fallback, 7-day SVG sparklines, significant-digit formatting (`$0.00000330`), and global market stats.
- **Technical Indicators & Tools** - Coin Detail (including coins outside the top 50) with `SMA`, `EMA`, `RSI`, linear trend, and volatility metrics; Screener with multi-column sorting; 2-coin Compare chart; Market Heatmap; Fear & Greed Sentiment gauge & Trending coins; Watchlist & price alerts; Crypto Portfolio P&L; Multi-currency Converter (`Coin <-> Fiat` via Frankfurter).

---

## Apple HIG Design System

| Axis | Options | Implementation |
|---|---|---|
| **Palettes (6 x Dark / Light)** | `Cupertino Blue` (default), `Natural Titanium`, `Cosmic Indigo`, `Solaris Ember`, `Glacier Frost`, `Editorial Mono` | CSS custom properties in `tokens.css` & `themes.css`, verified via deterministic WCAG AA matrix (`4.5:1` text, `3:1` UI) |
| **Surface Materials (5)** | `Skeuomorphic` (default), `Prism`, `Liquid Glass`, `Matte Studio`, `True OLED` | Preview materials in Settings or type a name in Spotlight (`Cmd/Ctrl+K`). Prism uses satin panels and palette-colored edges in both light and dark mode. |
| **Corner Geometry (3)** | `Apple Rounded` (default), `Sharp Studio`, `Soft Tactile` | Concentric inner radii (`--radius-inner-card`, `--radius-inner-sheet`) + `@supports (corner-shape: squircle)` progressive enhancement |
| **Motion & Physics** | `MotionConfig reducedMotion="user"` | `motion/react` `layoutId` spring tabs (`460 / 36`), Apple sheet curve (`cubic-bezier(0.32, 0.72, 0, 1)`), `AnimatePresence` toasts, `AnimatedNumber` spring count-up |
| **Typography & Controls** | `Apple Sans`, `Editorial`, `Terminal` + `Comfortable` / `Compact Pro` | Tabular numbers and sticky dialog actions. Pin any four of the 22 screens around Menu in the mobile dock. |

---

## Offline-First Architecture

```mermaid
flowchart LR
  UI["React 18 UI + Motion"] --> Store["StoreProvider (scopedStorage)"]
  Store --> Local["localStorage Cache (papayai-cache-v2)"]
  Store --> Vault["IndexedDB Blob Vault (papayai-blobs-v1)"]
  Store --> Outbox["Locked Outbox Queue (LWW + Dead-Letter)"]
  Outbox -->|Online Flush| Supa["Supabase Postgres + RLS"]
  UI -->|RPC / Token| Portals["Public Portal & Invoice Share"]
  UI -->|Vault Key RPC| Edge["Supabase Edge Functions"]
  Edge --> Ext["Fio Bank API / OpenRouter Vision / Web Push"]
```

---

## Routes (22 Views)

| Group | Hash Routes |
|---|---|
| **Workspace** | `#dashboard`, `#growth`, `#jobs`, `#tasks`, `#clients`, `#activity`, `#documents`, `#insights`, `#tax` |
| **Finance & Markets** | `#cash`, `#expenses`, `#collections`, `#portfolio`, `#markets`, `#trends`, `#screener`, `#compare`, `#watchlist`, `#converter`, `#coin/<id>` |
| **System & Search** | `#search`, `#settings` |
| **Public Token Portals** | `#portal/<token>`, `#invoice/<token>` |

---

## Quick Start

### Prerequisites
- Node.js `>= 20`
- Optional: Supabase project + CLI for cloud sync, Fio import, AI receipt scan, and public share links (without env vars, the app runs cleanly offline in guest/demo mode).

### Local Development & Build

```bash
git clone https://github.com/Dawe583/Papayai.git
cd Papayai
npm install

# Build production bundle into dist/
npm run build

# Watch mode into dist-dev/
npm run dev
```

Serve `dist/` locally over any static HTTP server:

```bash
cd dist && python3 -m http.server 8080 --bind 127.0.0.1
```

### Environment Variables

Passed at build time via `define` in `build.mjs` (never required for local/offline mode):

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL for auth, Postgres sync, and Edge Functions |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable anon key |
| `VITE_VAPID_PUBLIC_KEY` | Web Push VAPID public key for Morning Brief notifications |

### Supabase Backend & Edge Functions

Database schema lives in `supabase/migrations/` (`97` incremental SQL migrations covering workspace tables, RLS policies, sequential numbering RPCs, share allowlists, and vault-backed secrets).

Edge functions in `supabase/functions/`:
- `fio-import` - Fio banka transaction sync with 3-day window and idempotent deduplication
- `receipt-scan` - OpenRouter vision extraction for photos AND born-digital PDFs (receipts + supplier invoices: amount, currency, VAT rate, date, merchant, bank account, variable symbol, due date; prompt-injection hardened system/user split)
- `morning-brief` - Scheduled Web Push morning briefing
- `li-discovery` / `lovec-hunt` - Frozen/optional lead discovery backend functions

`morning-brief` and `fio-import` deploy from `main` through the `deploy-functions` job in `.github/workflows/ci.yml`, after tests and build pass. The repository secret `SUPABASE_ACCESS_TOKEN` must carry `edge_functions_write` for the production project, otherwise the job stops before uploading anything. `receipt-scan` stays out of the automatic deploy until its configuration is scoped per workspace; until then the client uses the browser-direct path with the user's own key.

---

## Testing & Quality Gates

Running `npm test` executes the full multi-layer pipeline:

```bash
# 1. Precompile JSX components -> test-compiled/
# 2. Run unit, DOM smoke (happy-dom), and Edge Function tests
# 3. Execute structural migration/security gates (supabase/tests/*.cjs)
# 4. Run WCAG AA contrast gate
npm test

# List tests that import a module directly or transitively, including compiled JSX.
# This only reads the import graph; it does not run the tests.
node scripts/affected-tests.mjs src/components/PaymentForm.jsx
# Show source modules without a static import path from tests (not runtime coverage).
node scripts/affected-tests.mjs --gaps

# Full 6 palettes x Dark/Light contrast matrix (WCAG AA 4.5:1 text / 3:1 UI)
node scripts/contrast-check.mjs --matrix

# Offline AI receipt-scan extraction validation harness (6 synthetic Czech receipts)
node scripts/scan-validation/validate.js --offline
```

---

## Project Structure

```text
Papayai/
├── build.mjs                  # esbuild bundler, asset hashing & SW cache stamping
├── public/                    # PWA manifest, app icons, service worker template
├── src/
│   ├── App.jsx                # Hash router, MotionConfig, Spotlight & shell layout
│   ├── components/            # 85 React components + accessible ui/ primitives
│   ├── views/                 # 21 lazy-loaded route & public portal views
│   ├── data/                  # Pure domain logic, sync engine, vault, PDF/ISDOC & tests
│   └── styles/                # Design tokens, 6 palettes, Liquid Glass & Skeuo CSS
├── supabase/
│   ├── migrations/            # 97 SQL migrations & RLS policies
│   ├── functions/             # Deno Edge Functions (fio-import, receipt-scan, ...)
│   └── tests/                 # Structural & pg-based database gates
├── scripts/                   # Build/test helpers, contrast matrix & scan validation
└── docs/                      # Architecture specs, audits & README visual assets
```

---

## Conventions

- **UI Language** - All user-facing interface copy is English.
- **Code Comments** - Source comments are written in ASCII Czech without diacritics.
- **No Unnecessary Dependencies** - Pure CSS tokens, `react`, `react-dom`, `motion`, and `lucide-react` in production.
