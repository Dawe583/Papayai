# iOS a macOS

Hotový obal aplikace je v `ios/Papayai/`. Sdílené schéma staví nativní
macOS appku i nepodepsanou iOS appku. Workflow `.github/workflows/obal.yml`
odevzdává dvě cesty:

- `Papayai-mac.dmg`, instalační obraz s ad hoc podepsanou `Papayai.app`
- `Papayai-ios.ipa`, nepodepsaný balíček pro pozdější lokální podpis

Kontroly repozitáře:

```sh
python3 ios/Papayai/nasucho.py
python3 ios/Papayai/store.py
```

Podrobnosti k obalu a ručnímu buildu jsou v `ios/Papayai/README.md`.
Cloudové vydání, Team ID a certifikáty se do repozitáře nepřidávají.

## EtalonUI

Základ návrhového systému pro appku Etalon, přeložený z hotového CSS do SwiftUI.

## Co to je

Swift Package `EtalonUI` v `ios/EtalonUI/`. Cíl iOS 18, žádné závislosti.
Zdroj pravdy pro hodnoty je `preview/etalon.css`, pravidla jsou v
`docs/03-design.md`, zařazení do plánu v `docs/04-plan.md` (fáze 0).

Obsah balíčku, `ios/EtalonUI/Sources/EtalonUI/`:

| Soubor | Co v něm je |
| --- | --- |
| `Tokens.swift` | tónová stupnice K00 až K100, mezery s1 až s6, okraje, zaoblení, úhel světla 145 stupňů, doby a průběhy animací |
| `Skin.swift` | struktura `EtalonSkin`, skiny `den` a `noc`, přechody, klíč prostředí `etalonSkin` |
| `Depth.swift` | stupnice E1 až E4 a EIN, `etalonRaised(_:)`, `etalonRecessed(in:)`, vnitřní stín |
| `Typography.swift` | styly lbl, hero, title, num, txt, tabulkové číslice, rytina |
| `Rule.swift` | vlasová linka, tedy tmavá čára a pod ní světlá hrana, plus varianta přes celou šířku |
| `Medallion.swift` | medailon, vroubkovaný prstenec, lůžko, logo |
| `Dock.swift` | lišta se čtyřmi sloty a medailonem uprostřed |

**Doktrína vzdušnosti.** Žádná komponenta nemá výchozí pozadí ani stín.
Pozadí je věc panelu. `etalonRaised()` patří jen na skutečné předměty, tedy na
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
- **Logo.** Balíček neobsahuje obrázek, `EtalonLogo` a `EtalonMedallion` ho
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
2. `File, Open`, vybrat složku `ios/EtalonUI` (Xcode otevře `Package.swift`).
   Nebo `ios/EtalonUI/Package.swift` poklepáním.
3. Nahoře vybrat schéma `EtalonUI` a jako cíl libovolný iPhone simulátor,
   pak `Cmd B`. Balíček se sám nespustí, je to knihovna.
4. Do appky se přidá přes `File, Add Package Dependencies, Add Local`
   a ukázat na `ios/EtalonUI`.
5. Na první build počítej s opravami. Až projde, dá se v `Package.swift`
   přepnout `swiftLanguageModes` z `.v5` na `.v6`.

Rychlá zkouška, že to žije, v appce nebo v náhledu:

```swift
import EtalonUI
import SwiftUI

struct Zkouska: View {
    @State private var vybrano = "etalon"

    var body: some View {
        VStack(spacing: 0) {
            Text("Tento měsíc").etalonLabel()
            Text("68 400").etalonHero()
            Spacer()
            EtalonDock(
                items: [
                    EtalonDockItem(id: "etalon", title: "Etalon", systemImage: "hammer"),
                    EtalonDockItem(id: "kasa", title: "Kasa", systemImage: "banknote"),
                    EtalonDockItem(id: "stopky", title: "Stopky", systemImage: "stopwatch"),
                    EtalonDockItem(id: "mozek", title: "Mozek", systemImage: "brain")
                ],
                selection: $vybrano,
                medallionAction: {}
            )
        }
        .padding(.horizontal, EtalonSpace.padX)
        .background(EtalonSkin.den.panelGradient)
        .etalonSkin(.den)
    }
}
```

## Placený Apple Developer účet

Na denní používání je prakticky podmínka, i když appka nikdy nepůjde do
App Store. Bezplatné podepsání v Xcode vyprší po sedmi dnech a neumí widgety
ani CloudKit, tedy dvě věci, na kterých appka stojí. Placený program
(99 USD ročně) dá roční platnost podpisu, widgety, Live Activity, iCloud
sync a TestFlight. Rozhodnout se to musí před fází 1, ne po ní.
