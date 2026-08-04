# iOS, balíček PonkUI

Základ návrhového systému pro appku Ponk, přeložený z hotového CSS do SwiftUI.

## Co to je

Swift Package `PonkUI` v `ios/PonkUI/`. Cíl iOS 18, žádné závislosti.
Zdroj pravdy pro hodnoty je `preview/ponk.css`, pravidla jsou v
`docs/03-design.md`, zařazení do plánu v `docs/04-plan.md` (fáze 0).

Obsah balíčku, `ios/PonkUI/Sources/PonkUI/`:

| Soubor | Co v něm je |
| --- | --- |
| `Tokens.swift` | tónová stupnice K00 až K100, mezery s1 až s6, okraje, zaoblení, úhel světla 145 stupňů, doby a průběhy animací |
| `Skin.swift` | struktura `PonkSkin`, skiny `den` a `noc`, přechody, klíč prostředí `ponkSkin` |
| `Depth.swift` | stupnice E1 až E4 a EIN, `ponkRaised(_:)`, `ponkRecessed(in:)`, vnitřní stín |
| `Typography.swift` | styly lbl, hero, title, num, txt, tabulkové číslice, rytina |
| `Rule.swift` | vlasová linka, tedy tmavá čára a pod ní světlá hrana, plus varianta přes celou šířku |
| `Medallion.swift` | medailon, vroubkovaný prstenec, lůžko, logo |
| `Dock.swift` | lišta se čtyřmi sloty a medailonem uprostřed |

**Doktrína vzdušnosti.** Žádná komponenta nemá výchozí pozadí ani stín.
Pozadí je věc panelu. `ponkRaised()` patří jen na skutečné předměty, tedy na
věc, kterou by šlo z panelu zvednout do ruky. Na obrazovce je nejvýš jeden
vystupující přístroj, zbytek je rytina a vzduch.

**Žádný soubor nebyl zkompilován.** Vznikaly na Linuxu, kde není Xcode ani
iOS SDK. Je to napsané konzervativně a bez experimentů, ale první build
skoro jistě vypíše pár chyb nebo varování. Napsané je to i v hlavičce
každého souboru.

## Co chybí

- **Písma.** Instrument Serif a Google Sans Flex nejsou přibalené. Dokud
  nebudou v aplikaci registrované, `Font.custom` sáhne po systémovém písmu.
  U vlastního písma je potřeba ověřit tabulkové číslice.
- **Logo.** Balíček neobsahuje obrázek, `PonkLogo` a `PonkMedallion` ho
  berou jako `Image?` zvenku. Bez něj se kreslí náhradní značka. Vektorová
  podoba loga musí vzniknout dřív než ikona aplikace.
- **Shadery.** Zrno, broušený kov, sklo a odlesk podle náklonu. Zatím je
  v tokenech jen krytí zrna, samotný Metal shader ne.
- **Panel.** Kontejner, který kreslí čelní panel a pozadí obrazovky.
  Komponenty ho vědomě nenahrazují.
- **Zbytek katalogu.** Tlačítko, páčka, knoflík, šoupátko, krytka, klapkové
  počítadlo, budík, kontrolka, štítek, karta, šuplík, seznamy, statistiky.
- **Haptika, pohyb podle náklonu, plochý režim.**
- **Testy a náhledy.** Žádné `#Preview` ani testovací cíl, aby balíček
  zůstal malý.

## Jak to otevřít v Xcode

1. Xcode 16 nebo novější, jinak nepůjde cíl iOS 18.
2. `File, Open`, vybrat složku `ios/PonkUI` (Xcode otevře `Package.swift`).
   Nebo `ios/PonkUI/Package.swift` poklepáním.
3. Nahoře vybrat schéma `PonkUI` a jako cíl libovolný iPhone simulátor,
   pak `Cmd B`. Balíček se sám nespustí, je to knihovna.
4. Do appky se přidá přes `File, Add Package Dependencies, Add Local`
   a ukázat na `ios/PonkUI`.
5. Na první build počítej s opravami. Až projde, dá se v `Package.swift`
   přepnout `swiftLanguageModes` z `.v5` na `.v6`.

Rychlá zkouška, že to žije, v appce nebo v náhledu:

```swift
import PonkUI
import SwiftUI

struct Zkouska: View {
    @State private var vybrano = "ponk"

    var body: some View {
        VStack(spacing: 0) {
            Text("Tento měsíc").ponkLabel()
            Text("68 400").ponkHero()
            Spacer()
            PonkDock(
                items: [
                    PonkDockItem(id: "ponk", title: "Ponk", systemImage: "hammer"),
                    PonkDockItem(id: "kasa", title: "Kasa", systemImage: "banknote"),
                    PonkDockItem(id: "stopky", title: "Stopky", systemImage: "stopwatch"),
                    PonkDockItem(id: "mozek", title: "Mozek", systemImage: "brain")
                ],
                selection: $vybrano,
                medallionAction: {}
            )
        }
        .padding(.horizontal, PonkSpace.padX)
        .background(PonkSkin.den.panelGradient)
        .ponkSkin(.den)
    }
}
```

## Placený Apple Developer účet

Na denní používání je prakticky podmínka, i když appka nikdy nepůjde do
App Store. Bezplatné podepsání v Xcode vyprší po sedmi dnech a neumí widgety
ani CloudKit, tedy dvě věci, na kterých appka stojí. Placený program
(99 USD ročně) dá roční platnost podpisu, widgety, Live Activity, iCloud
sync a TestFlight. Rozhodnout se to musí před fází 1, ne po ní.
