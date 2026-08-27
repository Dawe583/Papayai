# Technické řešení a plán

**Doplněno po škrtu hodin, 19. srpna.** Plán zůstává, jak byl napsaný, ale
čtyři jeho místa už neplatí: modul **Stopky** ve fázi 1 nevznikl a nevznikne,
widget se stopkami a zkratky na start měření odpadají s ním, entita `Zaznam`
zanikla celá (i z uložených dat, migrace 10) a u entity `Zakazka` odešel typ
ceny; `odhad hodin` zůstal jako holé číslo `odhad` bez jednotky. Hodiny se
nebudou zapisovat ani účtovat, viz `08-cim-nahradit-cas.md`
a `16-backlog.md`, bod 3.

---

## Stack

| Vrstva | Volba | Proč |
| --- | --- | --- |
| UI | SwiftUI, iOS 18 a novější | Jedno zařízení, jeden uživatel, žádná zpětná kompatibilita |
| Efekty | Metal shadery přes `layerEffect` a `colorEffect` | Zrno, broušený kov, vnitřní stíny, odlesk podle náklonu |
| Náklon | CoreMotion | Pohyblivé světlo |
| Data | SwiftData | Rychlé modely, dobrá práce s SwiftUI |
| Sync a záloha | CloudKit, privátní databáze | Data zůstávají moje, žádný cizí server |
| Přepis hlasu | Speech, na zařízení | Bez odesílání zvuku ven |
| Widgety | WidgetKit | Panel na domovské a zamykací obrazovce |
| Zkratky | App Intents | Siri, akční tlačítko, Ovládací centrum |
| Grafy | Vlastní kreslení v Canvas | Systémové grafy do tohohle designu nezapadnou |
| Zámek | LocalAuthentication | Face ID nad finančními daty |

Backend zatím žádný. Monitor ve fázi 3 čte veřejná a autorizovaná API přímo
z telefonu, klíče v Keychainu. Kdyby to nestačilo (limity, běh na pozadí),
přibude jedna malá funkce na Vercelu, který už používám.

---

## Datový model, hrubý náčrt

```
Klient      jméno, firma, IČO, kontakty, odkud přišel, poznámky
Zakazka     klient, název, typ, fáze, cena, záloha, termín, odhad hodin, další krok
Zaznam      zakázka, začátek, konec, kategorie, popis, fakturovatelné
Platba      zakázka, částka, druh (záloha, doplatek), splatnost, zaplaceno
Nabidka     klient, položky, cena, stav, odesláno, odpověď
Zapis       text, přepis, příloha, vazba (zakázka nebo klient), zařazeno
Slib        text, termín, komu, splněno
Rozhodnuti  zakázka, co, proč, co jsme zavrhli, datum
Checklist   typ, položky, vazba na zakázku
Metrika     zdroj, klíč, hodnota, čas (pro Monitor a Kroniku)
```

Deset entit. Kronika se nikam neukládá zvlášť, skládá se dotazem přes ostatní
tabulky podle data.

---

## Design systém jako balíček

Nejdřív vzniká Swift Package `EtalonUI`, teprve pak obrazovky. Obsah:

```
EtalonUI
  Tokens        tónová stupnice, hloubky, křivky, odsazení
  Materials     Smalt, Ocel, Sklo, Guma, Papir, Tus
  Shaders       zrno, broušený kov, vnitřní stín, odlesk podle náklonu
  Controls      Tlacitko, Packa, Knoflik, Soupatko, Krytka
  Displays      KlapkovePocitadlo, Budik, Kontrolka, Stitek
  Containers    Karta, Panel, Suplik
  Motion        pružiny, dojezdy, probuzení panelu
  Haptics       mapa akcí na odezvu
```

Když je tohle hotové a vypadá to dobře na jedné obrazovce, zbytek appky je už
jen skládání. Když to nevypadá dobře, není důvod psát dál.

---

## Výkonové riziko

Měkké stíny jsou v SwiftUI drahé. Dvacet karet v seznamu, každá se dvěma
rozostřenými stíny a zrnem, spolehlivě shodí snímkovou frekvenci.

Řešení, v tomhle pořadí:

1. Materiál se kreslí jedním shaderem, ne skládáním několika vrstev `shadow`.
2. Statické povrchy se rasterizují přes `drawingGroup`.
3. V seznamech nemá hloubku nic. Řádky dělí vlasová linka, ne stín.
4. Odlesk podle náklonu běží jen na viditelných prvcích a maximálně 30 snímků
   za sekundu.
5. Plochý režim je i pojistka výkonu.

Doktrína vzdušnosti tohle riziko z velké části vyřešila sama: když na obrazovce
vystupuje nejvýš jeden předmět, není co překreslovat. Rozostřených stínů je
v celé appce řádově pár, ne stovky.

Tohle je jediné místo, kde se návrh může rozbít o realitu, takže se testuje
hned ve fázi 0.

---

## Fáze

**Fáze 0, ověření vzhledu. Rozpracovaná.**
Hotovo je tohle:

- návrhový systém v `preview/etalon.css` (tokeny, typografie, komponenty, oba skiny),
- 13 obrazovek MVP nakreslených v `preview/screens/`, skládá je `preview/build.py`,
- měřicí smyčka `preview/dev.js`, která hlídá přetečení a rozpočet vystouplých ploch,
- základ balíčku `EtalonUI` v `ios/` jako překlad systému do SwiftUI.

Zbývá to nejdůležitější: pustit to na skutečném displeji v ruce. Náhled
v prohlížeči neřekne nic o tom, jak se chová zrno na OLED, jestli je medailon
pod palcem tam, kde má být, a jestli odlesk podle náklonu působí fyzicky nebo
lacině. Dokud tohle neproběhne, nemá smysl psát obrazovky.

**Fáze 1, MVP.** Panel, Jobs, Stopky, Kasa v základu, Diktafon, hledání,
nastavení. Widget se stopkami a počítadlem měsíce. Zkratky na start měření.
SwiftData bez syncu. Od téhle chvíle appku používám denně a další fáze se
plánují podle toho, co mi v ní chybí, ne podle tohohle dokumentu.

**Fáze 2, obchod.** Kartotéka, Sazebník a nabídky, splatnosti a upomínky,
QR platba, podklad k faktuře, CloudKit sync.

**Fáze 3, přehled.** Monitor, Mozek, Kronika, Nástroje, týdenní souhrn.

**Fáze 4, dolaďování.** Apple Watch, osobní modul, zvuky, obsahová část,
statistiky za rok.

Odhady v hodinách vědomě nepíšu. Je to večerní projekt bez termínu a odhad by
byl jediné číslo v celém dokumentu, které by nemělo oporu.

---

## Praktické věci kolem vydání

- ~~Appka jde jen na moje zařízení, nikdy do App Store.~~
  **ZRUŠENÉ ROZHODNUTÍ, 26. srpna 2026.** Otočilo ho zadání Davida z téhož
  dne: první ostrý build má jít do App Store a appka na iPhone i MacBook
  zároveň. Plán té otočky je `docs/29-appstore.md`, oddíl 0. Řádek se maže
  nerad, protože se s ním ztratí důvod, proč tu stál: appka vznikala jako
  přístroj pro jednoho člověka, kde recenze ani obchod nedávaly smysl.
  Co otočka stojí, je spočítané v `docs/29-appstore.md`: 6 blokátorů
  uploadu a 8 blokátorů review, z toho tři (A6 Xcode 26, B3 demo účet,
  B7 CORS) zbývají na Davida, protože chtějí jeho účet nebo jeho Mac.
- **Bezplatné podepsání v Xcode vyprší po 7 dnech** a neumí widgety ani
  CloudKit. Na denní používání to nestačí.
- Placený Apple Developer Program (99 USD ročně) je tedy prakticky podmínka:
  roční platnost, widgety, Live Activity, iCloud sync, TestFlight.
- Rozhodnout se to musí před fází 1, ne po ní.
- Zálohu dat řeší CloudKit, plus ruční export do jednoho souboru JSON, aby data
  nebyly rukojmím jedné appky.

---

## Co appka dělat nebude

Stejně důležité jako seznam funkcí.

- **Není účetnictví.** Nepočítá daně, nedělá daňový doklad, nekomunikuje
  s finanční správou. Připraví podklad a předá ho dál.
- **Není pro tým.** Žádné sdílení, role, komentáře, přiřazování.
- **Není klientský portál.** Klient do ní nikdy nevidí.
- **Není chat ani e-mail.** Odkaz na hovor otevře telefon, na mail otevře mail.
- ~~**Nemá webovou ani androidí verzi.**~~
  **ZRUŠENÉ ROZHODNUTÍ, 26. srpna 2026, jen v půlce o webu.** Webová verze
  je dneska ta appka, co existuje: 35 obrazovek v jediném sestaveném
  `index.html` (měřeno 27. srpna, počet bloků `class="screen"`), offline
  přes `sw.js`, a zadání z 26. srpna říká, že web zůstat musí. Velikost
  souboru se tu vědomě nepíše, mění se každou vlnou. Androidí verze pořád
  není a neplánuje se.
- ~~**Nemá cloudový účet.**~~ Když spadne cizí služba, appka funguje dál.
  **ZRUŠENÉ ROZHODNUTÍ, jen v první větě.** Účet přes Supabase v appce je:
  36 zmínek Supabase v sestaveném `index.html`, obrazovka Přihlášení
  a 5 migrací v `supabase/migrations/` (měřeno 27. srpna). Druhá věta platí
  dál a je to podmínka: data leží v IndexedDB v přístroji, účet je navrch,
  ne pod tím. Odsud plyne blokátor B6 v `docs/29-appstore.md`, tedy že
  smazání účtu musí mazat záznam, ne jen přihlášení z přístroje.
- **Nemá reklamu, analytiku ani SDK třetích stran.**
- **Nemá barvu.**
- **Nemá notifikace na všechno.** Tři důvody zazvonit, jinak mlčí.
- **Neřídí nic v produkci.** Monitor jen čte.

---

## Jak poznám, že to má smysl

Tři měřítka, nic jiného.

1. Otevřu ji denně, aniž bych si to musel připomínat.
2. Otázka "kolik mám tenhle měsíc" trvá pod pět vteřin, ne dvacet minut.
3. Za měsíc používání v ní bude zapsaný čas, který bych jinak neevidoval.

Když po měsíci neplatí ani jedno, appka se zavře a fáze 2 nezačne.
