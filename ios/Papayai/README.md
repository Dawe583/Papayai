# Papayai iOS — Xcode skeleton (D110)

Krok 1 z převodu kernelu do Xcode projektu. **Xcode na stroji zatím není** —
projekt se generuje z `project.yml` přes xcodegen, ručně se nic needituje.

## Vygenerování po instalaci Xcode

```sh
brew install xcodegen
cd ios/Papayai && xcodegen
open Papayai.xcodeproj
```

Kernel `ios/PapayaiCore` se linkuje jako lokální Swift package — žádné kopie,
vždy aktuální verze s testy (214/214).

## Obsah skeletonu

| Soubor | Účel |
|---|---|
| `PapayaiApp.swift` | `@main` entry, `SessionController` placeholder pro krok 3 (supabase-swift Auth) |
| `RootView.swift` | kořen UI — morning brief z kernelu, demo feed dokud není persistence |
| `MorningBriefScreen.swift` | render briefu: titulek, položky, severity tint |
| `PapayaiWidget/RingsWidget.swift` | WidgetKit rings placeholder (focus/strain/runway) |
| `Papayai.entitlements` | push notifications + Sign in with Apple |

## Verifikace bez Xcode

- Kernel API použité v UI typecheckováno proti sestavenému modulu `PapayaiCore`:
  čisté. Jediné errory při typechecku byly Xcode-only macro pluginy (`@State`,
  `#Preview`) — platformní limitace CLT, ne chyby kódu.
- `MorningBrief`/`BriefItem` kontrakt: `detail` non-optional String,
  `buildMorningBrief(feed:limit:)` — sedí na kernel signatury.

## Známé TODO po instalaci Xcode

1. xcodegen + první build, opravit případné drobné překlepy (skeleton je
   typechecknutý jen v kernel-API rovině, SwiftUI deklarativita se ověří buildem)
2. App Group pro widget snapshot (`group.app.papayai`) — přidat do obou entitlements
3. Bundle identifier + development team v `project.yml` settings
4. `aps-environment: production` před Archive/Upload
