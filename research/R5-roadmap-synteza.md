# R5 — Roadmap syntéza (2026-12-02)

Syntéza 4 paralelních research reportů: DataDomain, ViewsUX, GraphStructure, MarketPersona.

## Cross-validated priorities (2+ nezávislé zdroje se shodují)

| # | Feature | Zdroje | Dopad | Effort |
|---|---------|--------|-------|--------|
| 1 | **"Issue final invoice" v JobInspectoru** (fixed-price) | UX#1, Market#6 | Vysoký | Nízký (~50 LOC, infrastruktura hotová) |
| 2 | **Auto-advance zakázky do Paid při uhrazení** | UX#2 | Vysoký | Nízký |
| 3 | **OSSZ/VZP zálohy kalkulačka + daňový dashboard 2026** (dvojí soc. záloha 5 720→5 005!) | Data#2, Market#2 | Vysoký | Střední |
| 4 | **Paušální výdaje vs skutečné výdaje porovnání** | Data#3, Market#2 | Vysoký | Nízký (expenseBreakdown existuje) |
| 5 | **DPH watchdog** — hlídání obratu k 2M limitu s výhledem | Market#9 | Vysoký | Nízký |
| 6 | **Retainer smlouvy v cash forecast** (contractCashFlowItems) | Data#5 | Vysoký | Střední |
| 7 | **+ New client inline v JobForm** | UX#3 | Střední | Nízký |
| 8 | **Onboarding checklist** (CompanyProfile je blokující pro QR/PDF!) | UX#5 | Střední | Střední |
| 9 | **Month-end close flow** — 4 krokový wizard | UX#4 | Střední | Střední |
| 10 | **Kontrolní hlášení DPH (A.5 rows per DIČ)** — vyžaduje DIČ u klientů | Data#1 | Střední | Vysoký |
| 11 | **FX gain/loss rows** (kurzové rozdíly) | Data#4, Market#5 | Střední | Střední |
| 12 | **Win-back email pro dormant klienty** (buildWinbackEmail v reminders.js) | Graph#4 | Střední | Nízký |
| 13 | **StatementModal** (bankovní výpis v Fio panelu) | Graph#5 | Střední | Střední |
| 14 | **Tax hub view** — jediná obrazovka: yearly summary + VAT + exporty | UX (missing screens #2) | Střední | Střední |
| 15 | **Cash action bar seskupení** (9 tlačítek → 3+overflow) | UX quick win #5 | Nízký | Nízký |

## Datové invarianty k otestování (Data#4)

1. Orphan payments (platba → neexistující faktura)
2. Duplicitní čísla faktur — `duplicateInvoiceNumbers` existuje ale nikdo nevolá → zapojit do UI
3. Přeplatek faktury se tiše clampuje na 0 — detekovat jako warning
4. Chronologie zaplaceno >= vystaveno
5. Cross-reference zakázka→klient integrity
6. store.js 1090 LOC bez testů — smoke invariant testy merge/outbox

## Dead code kandidáti (Data#3)

- `selftest.js` — celý modul mrtvý (nikdo nevolá) → smazat
- `archiveClientPatch/isClientArchived` v records.js — implementováno, UI nevyužívá (ale UI ARCHIVE už je zapojené z vlny 4! ověřit)
- `duplicateInvoiceNumbers` — zapojit nebo smazat
- `costBreakdown/jobMargins` — mrtvé mimo testy
- `buildReminderEmail/buildSendInvoiceEmail` — nezapojené email šablony

## Architektonická pravidla (Graph#6)

- Layering čistý: data → components → views, 0 cyklů — udržet
- records.js 1927 LOC god object — kandidát na rozsekaní při příštím větším zásahu
- Cash.jsx ~30 importů — nepřidávat další logiku přímo; nové UI jako komponenty
- Graf zastaralý o 207 commitů — re-generovat před dalším použitím

## Market poznání

- Papayai už má věci za 200+ Kč/měs konkurence: párování plateb, ISDOC, upomínky, cash forecast
- Unikátní diferenciátor: konsolidace CRM+finance+time tracking — nikdo nemá
- Jediné dvě reálné díry vs konkurence: multi-user/účetní přístup, AI vytěžování nákladů
- 2026 zvláštnost: dvojí sociální záloha v průběhu roku (5 720 leden–červen → 5 005 červenec–prosinec)
- Flat tax bands 2026 správně v flatTax.js (9 162/16 745/27 139)

## Doporučené vlny implementace

**Vlna 9 (quick wins, všechny Nízký effort):** #1 Issue final invoice, #2 Auto-advance, #7 New client inline, #15 Cash bar seskupení, #12 Win-back email
**Vlna 10 (tax/cash):** #4 Paušální výdaje porovnání, #5 DPH watchdog, #6 Retainer v forecast, invariant testy 1-3
**Vlna 11 (tax dashboard):** #3 OSSZ/VZP kalkulačka + 2026 režim, #14 Tax hub view
**Vlna 12 (strukturální):** #8 Onboarding, #9 Month-end close, #10 KH DPH (potřebuje DIČ model klientů)
