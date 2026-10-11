# Rozhodnutí k novému vzhledu Papayai

Tento soubor obsahuje aktivní návrhová rozhodnutí z posledních sedmi
dnů. Starší designové plány byly na žádost vlastníka odstraněny. Aktivním
zdrojem vzhledu je podle D63 oficiální React šablona Vision UI Dashboard;
D64 vyžaduje kompletní náhradu PWA vrstvy.

## D60. Graphite & Marigold a Precision outline (4. října 2026)

Vlastník tehdy schválil paletu Graphite & Marigold a Precision outline. Tato
volba je historická a D61 ji v barvách i aktivním materiálovém jazyce
nahrazuje. Licenčně vhodné lokální SVG zůstávají v PWA; Apple SF Symbols se
nepřibalují do webového balíku.

## D61. Liquid Glass je výchozí jazyk a ASCII ilustrace končí (6. října 2026)

Vlastník změnil směr: celá PWA dostane novou vizuální hierarchii podle
aktuálních Apple HIG. Liquid Glass je výchozí pro plovoucí navigaci a důležitá
ovládání. Karty, seznamy, tabulky a formuláře zůstávají na standardních
obsahových plochách, jak Apple výslovně požaduje. Sklo je bez vlastního
odstínu; barvy vycházejí ze systémového vzhledu a akcent je střídmý.

- Regular se používá pro navigaci a textová překrytí. Clear se nepoužívá,
  protože pracovní obsah není fotografie ani video.
- Rozhraní respektuje světlý a tmavý vzhled, omezenou průhlednost, vyšší
  kontrast, omezený pohyb a forced colors.
- Nově se navrhují menu, hledání, Overview, navigace, ovládací prvky, formuláře,
  tabulky, dialogy, listy akcí, prázdné stavy a galerijní náhledy.
- Funkční akce, datové selektory, přihlašování a Supabase kontrakty zůstávají
  zachované, dokud nový vzhled neprojde odpovídajícími bránami.
- ASCII kresby se ve výsledném rozhraní nevykreslují. Prázdné stavy používají
  jednotný lokální outline symbol a běžnou textovou zprávu.
- Lokální specifikace tohoto historického směru byla odstraněna poté, co ji D63 nahradilo novým zdrojem UI.

Rozhodnutí vychází přímo z Apple HIG: [Materials](https://developer.apple.com/design/human-interface-guidelines/materials),
[Color](https://developer.apple.com/design/human-interface-guidelines/color),
[Layout](https://developer.apple.com/design/human-interface-guidelines/layout),
[Typography](https://developer.apple.com/design/human-interface-guidelines/typography),
[Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons),
[Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars),
[Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars),
[Search Fields](https://developer.apple.com/design/human-interface-guidelines/search-fields),
[Lists and Tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables),
[Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) a
[Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).


## D62. Vision UI Dashboard React je implementační zdroj; Figma zůstává měřítkem (10. října 2026)

Vlastník zvolil oficiální repozitář Creative Tim `creativetimofficial/vision-ui-dashboard-react` na commitu `7876269` jako schválený implementační zdroj a šablonu Vision UI pro redesignovanou PWA. Tím D62 nahrazuje D61 jako aktivní vizuální směr, ale nenahrazuje ani neoslabuje požadavek na přímé ověření 1:1 proti dekódovaným rámům Figmy, který drží implementační plán (`docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:33-35,211-214`). [Upstream README](https://github.com/creativetimofficial/vision-ui-dashboard-react/blob/7876269/README.md#L9-L30) popisuje hotové stránky a stavební bloky (`README.md:9-17,28-30`). Zdrojové kompozice jsou `src/layouts/dashboard/index.js:1-293`, `src/layouts/tables/index.js:1-98`, `src/layouts/billing/index.js:1-80`, `src/layouts/profile/index.js:1-217` a `src/layouts/authentication/sign-in/index.js:1-138`, `sign-up/index.js:1-294` na stejném commitu.

- Stránky a komponenty upstream jsou implementační vzory, nikoli důkaz vizuální parity. U každého registrovaného zobrazení a interaktivní plochy zůstává dekódovaný Figma rám autoritativní pro rozměry, kompozici, tokeny, písmo, ikony i stavy. Skutečné vykreslení se musí porovnat 1:1 s odpovídajícím rámem a jeho screenshot fixture před tvrzením o shodě. Obrazovka bez přímého vzoru v repozitáři je adaptace, nikoli kopie; dál však vyžaduje stejné ověření proti Figma rámci. Plán navíc vyžaduje testy při 390, 768 a 1440 CSS px (`docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:33-35,211-214`).
- Přenáší se vzhled a rozvržení, nikoli demo data, ukázkové účty ani navigační a autentizační logika šablony. Zachovávají se Papayai navigace `jdi()` (`preview/app.js:1031`), in-memory datová smlouva (`preview/data.js:605`) a Supabase síťová vrstva (`preview/sklad.js:989-1007`). Obchodní data se nevymýšlejí ani neukládají lokálně (`README.md:3-5`).
- MIT oznámení se zachovává v `third_party/vision-ui-dashboard/LICENSE.md:1-21` v souladu s podmínkami upstream licence.

Důvodem je výslovná volba vlastníka. Alternativy byly pokračovat podle D61 nebo převzít ukázkovou aplikaci včetně jejích dat a toku přihlášení; první neodpovídá nové volbě a druhá porušuje datové a autentizační hranice Papayai.

## D63. Oficiální Vision UI React repozitář je jediným zdrojem šablony (11. října 2026)

Vlastník výslovně rozhodl použít celý oficiální repozitář [Creative Tim Vision UI Dashboard React](https://github.com/creativetimofficial/vision-ui-dashboard-react/tree/7876269) na commitu `7876269` jako jediný zdroj implementace a vzhledu nového frontendu. D63 nahrazuje požadavek D62 na Figma ověření: Figma je zcela mimo rozsah. Nevyžaduje se její přístup, inspekce rámů ani porovnávání snímků a Figma už není blokátor. Všech 40 registrovaných zobrazení a interaktivní plochy se sestaví z layoutů a komponent upstream repozitáře (`preview/build.py:144-231,368`, plán `docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:33-35`).

- Upstream se používá jako skutečný zdroj kódu a layoutů, ne pouze jako inspirace. Ve finálním zdroji ani buildu nesmí zůstat stará prezentační vrstva nebo hybrid starého a nového UI. Staré UI odstraň až po implementaci a ověření náhrad (`docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:192-198`).
- Nepřebírají se demo data, ukázkové účty ani autentizační logika šablony. Zachovají se Papayai obchodní data, datová vrstva a Auth kontrakty; backend a Supabase schéma se nemění (`preview/data.js:605`, `preview/ucet.js:1081-1103`, `preview/sklad.js:989-1007`).
- Vlastník preferuje předělat také PWA shell, instalaci, offline chování a service worker kolem nové React aplikace. PWA funkce musí zůstat zachované a ověřené; toto nepovoluje smazat datovou, Auth ani synchronizační vrstvu (`preview/build.py:2202-2215`, `preview/sw.js`).
- MIT oznámení zůstává zachováno v `third_party/vision-ui-dashboard/LICENSE.md:1-21`.

## D64. PWA vrstva se povinně předělá společně s frontendem (11. října 2026)

Vlastník upřesnil, že kompletní přepsání PWA je povinné, ne pouze preferované. D64 nahrazuje v D63 slovo „preferuje“ pro PWA rozsah. PWA shell, service worker, instalace, offline chování, cache a aktualizace se předělají jako součást nového frontendu podle rozhodnutí D63; implementace musí zachovat stávající PWA funkce (`preview/build.py:2202-2215`, `preview/sw.js:1-101`, `manifest.webmanifest:1-53`).

- Finální zdroj ani build nesmí obsahovat starou prezentační ani starou PWA implementaci. Staré části se odstraní až po dokončení a ověření jejich náhrad.
- Papayai obchodní data, datová a Auth vrstva a současná synchronizace se zachovají; nemění se backend ani Supabase schéma (`preview/data.js:605`, `preview/ucet.js:1081-1103`, `preview/sklad.js:989-1007`).
- Jediným zdrojem UI šablony zůstává oficiální repozitář Vision UI na commitu `7876269`; Figma zůstává mimo rozsah (D63). Nepřebírají se demo data, účty ani auth šablony. Zachovává se MIT oznámení (`third_party/vision-ui-dashboard/LICENSE.md:1-21`).
