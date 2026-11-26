# PapayaiCore — D110 native kernel (příprava)

Čistý Swift doménový kernel pro budoucí nativní iOS/macOS aplikaci.
Kompiluje a testuje se **bez Xcode** přes Command Line Tools (Swift 6.4).

## Obsah

| Soubor | Port z | Poznámka |
|---|---|---|
| `SyncMerge.swift` | `src/data/records.js` `mergeCollection` | LWW merge 1:1 — lokál jen při striktně novějším zmeneno, při shodě server, nil server = lokal beze změny |
| `DomainModels.swift` | `supabase/migrations/0001_zaklad.sql` | Codable+Sendable: Klient, Zakazka, Platba, Slib; camelCase klíče = sloupce DB |
| `Validation.swift` | `validateJob`/`validateClient`/`jeDatum`/`orez` | včetně FAZE_MAX=7 a kalendářské validity (Feb 30 zamítnut) |
| `MorningBrief.swift` | `src/data/brief.js` `buildMorningBrief`/`nextBriefAt` | severity fallback, limit, plurály, DST-aware scheduling |
| `InvoiceCurrency.swift` | `src/data/invoiceCurrency.js` (D109) | FX lock, EPSILON rounding, nil-never-zero pro chybějící kurz |
| `BankReconciliation.swift` | `src/data/bankReconciliation.js` (D109) | dedupe, konzervativní matching, cross-currency most přes CZK |
| `AttentionFeed.swift` | `scenarios.js` `buildAttentionFeed` + `idb.js` `computeAttentionCount` | severity rank, UTC calendar days, Intl CZK formát včetně NBSP |
| `CashForecast.swift` | `cashForecast.js` (E4) | 13-týdenní lanes, month-end clamp chain, nil opening zůstává nil |
| `GrowthQueue.swift` | `growth.js` (E3) | follow-up queue, snooze +7, exclusion matrix |
| `Outbox.swift` | `supabaseSync.js` write-path | replace-by-key, coalesce idempotence, remove→smazano |
| `QrPayment.swift` | `qr.js` (D100) | IBAN mod-97, SPD*1.0 builder |
| `Metrics.swift` | `metrics.js` (D87) | focus/strain/runway, nil-never-zero |

## Testy

```bash
cd ios/PapayaiCore && swift run PapayaiCoreTests
# 214 passed, 0 failed
```

Executable runner proto, že Command Line Tools nemají XCTest/swift-testing macro pluginy
(na stroji není Xcode). S Xcode lze převést na standardní test target.

## Co zde záměrně není

- **Žádný síťový/sync kód** — `supabase-swift` SDK potřebuje Xcode projekt.
- **Žádné UI** — SwiftUI/WidgetKit/Live Activities jsou další vrstva nad kernelem.
- **`zmeneno` jako String**, ne Date — přesný kontrakt s PostgREST timestamptz textem;
  porovnání jde přes `casZmeny`/`iso8601Millis` (fractional seconds aware).

## Další krok při instalaci Xcode

1. `xcodegen` nebo ručně Xcode projekt `ios/Papayai`
2. SwiftData/GRDB persistence + outbox fronta (NWPathMonitor)
3. supabase-swift Auth (Sign in with Apple) + Realtime
4. WidgetKit rings, Live Activities, VisionKit OCR — blueprint: `docs/32-personal-os-and-swift-blueprint.md`
