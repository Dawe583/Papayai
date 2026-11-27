# Papayai Master Upgrade Plan (D104-D110)

## Current Verified Baseline (`df9a6d95`, live on `https://dsakapp.vercel.app`)
- 418/418 unit tests passing, SHA-256 stamped Service Worker, IndexedDB durable storage + `navigator.storage.persist()` + `setAppBadge()`.
- Live Supabase (`bsjsrzrdryrltjoobqdv`) with `public.faktury` migrated and 8-collection bidirectional Outbox Sync + Auth Panel.
- 5-axis Appearance & Theme Studio (6 zero-green palettes x Dark/Light/System x Liquid Glass/Matte/True OLED x Corners x Density x Typography).
- Bento Command Center Dashboard, Unified Net Worth, Privacy Blur (`P`), Drag-and-Drop Kanban Jobs, Job/Client Inspectors, Spotlight (`Cmd+K`), Focus Timer, Czech `SPD*1.0` QR Invoices, Subscriptions, 12M Runway Simulator, Tax Reserve & Invoice Aging, Notification Center.

## Wave 3 - Immediate Execution (4 Parallel Graph Nodes, D104-D107)

### D104 (Node G8) - Growth Studio, Proposals & Contracts Hub
- New `#growth` workspace screen unifying Outreach Leads (`li_leads` + local leads), Proposals (`nabidky`), and Active Contracts/Retainers (`smlouvy`).
- 1-click conversion: `Lead -> Client + Inquiry Job` and `Approved Proposal -> Active Job + Deposit Invoice`.
- Contract renewal countdown alerts (30-day expiry warnings) and full local + Supabase Outbox persistence.

### D105 (Node G9) - Apple Craftsmanship, Dock Customizer, Tasks Calendar & Shortcuts
- Customizable 4-slot Mobile Floating Dock in Settings (`papayai-dock-v1`) so the user picks their favorite bottom tabs around the center Menu orb.
- Interactive Monthly Calendar view in `Tasks` showing deadlines, promises, and invoice due dates with 1-tap date filtering.
- Global Keyboard Shortcuts overlay (`?` key) + fast `G+D / G+J / G+T / G+C / G+M / G+S` navigation.
- 1-click Checklist Presets (`Web Launch`, `AI Agent Build`, `UX & SEO Audit`) inside JobInspector/JobForm.
- Apple specular glass borders, tabular-nums typography polish, and 44px touch targets (`src/styles/polish.css`).

### D106 (Node G10) - Offline Receipt & Contract Vault + CRM Activity Timeline
- Dedicated IndexedDB Blob Vault (`papayai-blobs-v1`) for attaching PDFs and receipt photos to Jobs, Invoices, and Payments with instant preview modal and download.
- Client Interaction Timeline (`aktivity`: Call, Email, Meeting, Note) embedded inside `ClientInspector` and synced via Outbox.
- Smart Notes upgrade: pin notes, filter by tag/job, and 1-tap `Convert Note -> Deadline`.

### D107 (Node G11) - Executive Monthly PDF/Markdown Report, Company Profile & Portfolio Pro
- One-click **Executive Monthly Business Report** (`Insights` & `Cash`): print-ready Apple PDF layout + Copy Markdown Summary for Obsidian/Notion.
- **Company Profile & Billing Settings** (`firma`: company name, ICO, DIC, IBAN, address, VAT mode) automatically feeding QR Invoices and Executive Reports.
- **Portfolio Pro Analytics**: cost basis vs unrealized P&L summary, top/bottom performer chips, and Portfolio CSV export.

## Wave 4 - Next Horizon (D108-D109; nativni klient zrusen 2026-11-27)
- **D108:** Push Notifications & Scheduled Morning Brief (Web Push + Edge Function digest on Supabase).
  - **D108a landed:** pure morning brief helpers, Notification API opt-in in Settings, local scheduling while the app is open, and a test brief. Server-side Web Push and the Supabase Edge Function digest remain pending; the UI states this explicitly instead of implying background delivery.
- **D109:** Multi-Currency Invoice & Bank Statement Auto-Reconciliation (CZK / EUR / USD live FX lock on invoice date + smart payment-to-invoice matching).
- ~~**D110:** Native Swift iOS Client~~ **ZRUSENO 2026-11-27** - nativni iOS aplikace se nestavi, produkt zustava webova PWA. Veskere swift/ios artefakty byly z repozitare odstraneny.
