# UI research pro Liquid Glass rebuild

Datum overeni: 2026-09-06
Vetev: feat/papayai-liquid-glass-rebuild
Zdroje: oficialni dokumentace a GitHub repozitare nastroju, npm registry, release notes.
Pravidlo: kdyz verze nebo udaj nesel overit z primarniho zdroje, je uvedeno NEOVERENO.
Text zamerne pouziva jen hyphen-minus -.

Kontext: cil je React + TypeScript + Vite podle docs/rebuild/decisions.md D2.
Vanilla appka v preview/ zustava funkcni a brany zustavaji zelene po kazdem kroku.
Tento dokument nic nemeni v kodu, jen rika co pouzit, co zamitnout a co brat jen jako vzor.

## Prehled v tabulce

| Nastroj | Verze k 2026-09-06 | Licence | Signal udrzby | Role v Papayai |
| --- | --- | --- | --- | --- |
| Tailwind CSS | 4.3.3 z 2026-07-16 | MIT | velmi aktivni | pouzit |
| shadcn/ui | CLI shadcn@4.20.0 z 2026-09-01, komponenty bez semver (kopie do repa) | MIT | velmi aktivni | pouzit |
| Radix UI primitiva | balik radix-ui 1.6.7, jednotlive primitivy verzovane zvlast, releasy 2026-06-30 az 2026-07-20 | MIT | aktivni bugfixy, pomalejsi rozvoj | pouzit jen jako legacy pod stavajicimi shadcn komponentami, novy kod ne |
| Base UI | 1.8.0 z 2026-09-04, balik @base-ui-components/react | MIT | velmi aktivni, mesicni releasy | pouzit jako primitivni vrstva |
| HeroUI | 3.2.4 z 2026-08-04 | Apache-2.0 od v3.0.3 | aktivni | zamitnout |
| Mantine | @mantine/core 9.6.0 z cca 2026-09-03 | MIT | velmi aktivni | zamitnout |
| Motion (motion.dev) | motion 13.2.0 a framer-motion 13.2.0 z 2026-09-02 | MIT | velmi aktivni | pouzit stridme |
| Bklit UI, jen MIT chart komponenty | registry @bklit bez semver, NEOVERENO cislo verze, repo z 2026-01-19 aktivni | chart komponenty MIT, Studio proprietarni | aktivni, maly tym | pouzit vyberove |
| Aceternity UI | sada bez semver, NEOVERENO, npm aceternity-ui 0.2.2 stare cca 2 roky | free komponenty k pouziti dle webu, Pro bloky a sablony placene vlastni licence | web aktivni, npm CLI mrtve | jen vzor |
| Magic UI | registry bez semver, NEOVERENO | free komponenty MIT, Pro sablony $199 zvlast | aktivni | jen vzor |
| Spline react-spline | @splinetool/react-spline 4.1.0 z 2025-07-15 | wrapper MIT, scény a hosting vlastni podminky Spline | slaba, rok bez releasu | zamitnout |
| Rive web runtime | rive-react 4.33.1 z 2026-09-02, @rive-app/react-canvas 4.30.0 | runtime MIT, editor a cloud vlastni podminky | velmi aktivni | zamitnout pro rebuild, max pozdeji jedna drobnost |
| Recharts | 3.10.1 z cca 2026-08-25 | MIT | aktivni, vetev 3.x | pouzit jako hlavni grafy |
| Apache ECharts | 6.1.0 z 2026-05-19 | Apache-2.0 | aktivni | zamitnout bez namereneho duvodu |
| Capacitor | 8.5.1 z 2026-08-31 stable, 9.0.0-alpha ve vyvoji | MIT | velmi aktivni | pouzit az po stabilnim Vite buildu jako obal |

## 1. Tailwind CSS - pouzit

- Verze a overeni: 4.3.3 z 2026-07-16, overeno 2026-09-06 z npm tailwindcss, GitHub tailwindlabs/tailwindcss releases a tailwindcss.com.
- Licence: MIT.
- Signal udrzby: velmi aktivni, releasy 4.2.x az 4.3.3 v prvni polovine 2026, podpora Vite 8 v 4.2.2.
- Pristupnost: neutralni, zavisi na kodu. Ma utility pro forced colors a screen reader, sama o sobe a11y negarantuje.
- Bundle a vykon: build-time generator, zero-runtime. Presna KB NEOVERENO, roste jen s pouzitymi tridami. Riziko je hlavne rozbujeny class soupis bez tokenu.
- Mobil: responsive utility a container queries, dotykove cile nutno hlidat rucne dle D8 (44px).
- Vite: ano, oficialni @tailwindcss/vite plugin, postup v docs installation using-vite.
- Role v Papayai: pouzit jako zaklad stylovani nove vrstvy. Tokeny Liquid Glass patri do Tailwind theme, ne do druheho design systemu.

## 2. shadcn/ui - pouzit

- Verze a overeni: CLI shadcn@4.20.0 z 2026-09-01, komponenty bez semver, overeno 2026-09-06 z ui.shadcn.com a GitHub shadcn-ui/ui.
- Licence: MIT.
- Signal udrzby: velmi aktivni, srpen 2026 Questionnaire pro Base UI i Radix i React Aria, zari 2026 migrace cn baliku.
- Pristupnost: dobra pres primitiva, WAI-ARIA vzory, klavesnice a focus. Plati jen pokud se kod neorve pri kopii.
- Bundle a vykon: kopie zdrojaku do repa, zadny centralni runtime. Presna KB NEOVERENO, zalezi na poctu komponent a primitivech pod nimi. Tree-shaking prirozeny, co se neprida, to neroste.
- Mobil: zavisi na implementaci, nutno drzet 44px cile a test na telefonu i stole dle D8.
- Vite: ano, init a add funguje s Vite React TS projektem.
- Role v Papayai: pouzit jako vlastnena vrstva komponent v components/ui. Klicove: kod vlastnime, upravy jdou do nasich tokenu, zadne tahani cele knihovny jako blackboxu.

## 3. Radix UI primitiva - jen legacy, novy kod ne

- Verze a overeni: meta balik radix-ui 1.6.7 na npm, jednotlive @radix-ui/react-* verzovane zvlast, releasy 2026-06-30, 2026-07-06, 2026-07-20, overeno 2026-09-06.
- Licence: MIT.
- Signal udrzby: aktivni bugfixy vcetne React 19 a ARIA oprav, vlastnik WorkOS. Komplexni vzory jako combobox a multi-select se rozvijeji pomalu.
- Pristupnost: silna, referencni WAI-ARIA chovani, focus scope, dismiss layer, portal.
- Bundle a vykon: mensi primitivy v radu jednotek KB, presna KB NEOVERENO. Vice baliku znamena vice zavislosti v node_modules nez u Base UI.
- Mobil: funkcni, ale zadny mobilni navic servis jako drawer s klavesnici.
- Vite: ano, ciste React baliky bez bundler locku.
- Role v Papayai: ponechat jen tam, kde uz je pod stavajicim shadcn kodem a funguje. Novy kod stavet na Base UI. Nemigrovat naslepo, co funguje se nechape.

## 4. Base UI - pouzit jako primitivni vrstva

- Verze a overeni: 1.8.0 z 2026-09-04 latest, overeno 2026-09-06 z base-ui.com releases a GitHub mui/base-ui.
- Licence: MIT.
- Signal udrzby: velmi aktivni, releasy 1.1.0 az 1.8.0 v roce 2026, tym z okruhu Radix, Floating UI a Material UI, plny uvazek.
- Pristupnost: silna, ladeni dle APG, v 1.5.0 az 1.8.0 radne a11y a focus opravy.
- Bundle a vykon: unstyled primitiva, mensi baleni nez Radix v orientacnim srovnani tretich stran, presna KB NEOVERENO. Closed popup mount a unmount zrychleny v 1.5.0, Combobox vykon ladene v 1.6.0.
- Mobil: dobre, Drawer stabilni od 1.3.0, VirtualKeyboardProvider pro mobilni drawery, swipe gesta.
- Vite: ano, v repu je playground vite-app, bez specialniho pluginu.
- Role v Papayai: pouzit. Nova shadcn vrstva ma jet na Base UI primitivech, ne na Radix. Duvod: aktivnejsi vyvoj, lepsi combobox a select, mene zavislosti.

## 5. HeroUI - zamitnout

- Verze a overeni: 3.2.4 z 2026-08-04, overeno 2026-09-06 z heroui.com releases.
- Licence: Apache-2.0 od v3.0.3, predtim MIT. Pro sablony a sekce placene zvlast.
- Signal udrzby: aktivni, v3 rewrite v breznu 2026, patche do srpna 2026, postaveno na React Aria Components 1.17.
- Pristupnost: silna pres React Aria, ale to je druhy a11y zaklad vedle Base UI.
- Bundle a vykon: hotovy stylovany system, tezsi nez unstyled primitiva. Presna KB NEOVERENO.
- Mobil: responsive, ale vlastni vizualni jazyk, kolize s Liquid Glass tokeny.
- Vite: ano, od 3.0.3 je useTheme hook pro Vite a CRA.
- Role v Papayai: zamitnout. Duvod: druhy design jazyk vedle shadcn plus Base UI, zbytecna duplicita, tezsi vymena vzhledu za Liquid Glass.

## 6. Mantine - zamitnout

- Verze a overeni: @mantine/core 9.6.0 z cca 2026-09-03, legacy tag 7.17.8, overeno 2026-09-06 z npm a mantine.dev changelog.
- Licence: MIT.
- Signal udrzby: velmi aktivni, 9.0 az 9.6 v breznu az zari 2026.
- Pristupnost: deklarovane accessible, 100+ komponent, focus ring jen pro klavesnici.
- Bundle a vykon: plna knihovna se 100+ komponentami a hooky, pro solo nastroj tezka. Presna KB NEOVERENO.
- Mobil: dobra podpora, light a dark theme v zakladu.
- Vite: ano, docs maji Vite cestu.
- Role v Papayai: zamitnout. Duvod: dalsi kompletni design system, tahne vlastni vzhled a tokeny, slozita cesta k jednomu jazyku Liquid Glass z D1. Rychlost vyvoje nevyvazi ztratu kontroly.

## 7. Motion (motion.dev) - pouzit stridme

- Verze a overeni: motion 13.2.0 a framer-motion 13.2.0 z 2026-09-02, changelog 13.1.1 z 2026-08-18, overeno 2026-09-06 z motion.dev a npm.
- Licence: MIT pro knihovnu, Motion+ priklady a premium API placene zvlast.
- Signal udrzby: velmi aktivni, tydenni releasy, React 19 strict mode opravy.
- Pristupnost: sama o sobe a11y neresi. V Papayai povinne prefers-reduced-motion dle D8, zadny pohyb vsude.
- Bundle a vykon: hybridni engine s nativnimi API, tree-shakeable, deklarovane mensi nez GSAP alternativy. Presna KB NEOVERENO.
- Mobil: GPU akcelerace, nutno setrit baterkou a testovat na telefonu, zadne tezke smycky na pozadi.
- Vite: ano, bez specialniho pluginu.
- Role v Papayai: pouzit stridme na prechody shellu, sheets a mikro interakce. Import z motion/react, ne ze stareho framer-motion. Kazda animace musi mit reduced-motion vetev.

## 8. Bklit UI, jen MIT chart komponenty - pouzit vyberove

- Verze a overeni: shadcn registry @bklit bez semver, NEOVERENO cislo verze. Repo bklit/bklit-ui z 2026-01-19, 449 commitu, aktivni k 2026-09-06. Instalace pres npx shadcn add @bklit/line-chart.
- Licence: chart komponenty v packages/ui MIT, Bklit Studio proprietarni dle LICENSE-STUDIO.md. Studio nepouzivat, nekopirovat, neredistribuovat.
- Signal udrzby: aktivni, maly tym, bus factor 1. To je riziko, proto jen vyberove.
- Pristupnost: NEOVERENO plne. Postaveno na Visx, Motion a shadcn. Grafy obecne vyzaduji textovy fallback a tabulku, samotna knihovna to negarantuje.
- Bundle a vykon: zdroj do repa, zavislosti Visx a Motion. Presna KB NEOVERENO, registry nema fixni balik. Vstupni animace cca 1100 ms dle skill docs, pro pracovni nastroj zbytecne dlouhe, zkracovat.
- Mobil: SVG, nutno overit na malem viewportu, tooltipy pro dotyk.
- Vite: ano pokud chodi shadcn plus Vite, zadny extra lock.
- Role v Papayai: pouzit vyberove. Recharts je zaklad. Bklit jen tam, kde Recharts prokazatelne nestaci (napr. sankey, funnel, gauge, choropleth), vzdy po jednom grafu a v nasich tokenech. Studio nikdy.

## 9. Aceternity UI - jen vzor

- Verze a overeni: sada copy-paste bez semver, NEOVERENO. npm aceternity-ui 0.2.2 stare cca 2 roky, mrtve. Overeno 2026-09-06 z ui.aceternity.com a npm.
- Licence: free komponenty k pouziti dle webu, Pro bloky a sablony placene vlastni Aceternity Licence se zakazem redistribuce. Neni jednotna MIT sada.
- Signal udrzby: web aktivni, kodova distribuce zastarala. Spolehat se da jen na rucni kopii.
- Pristupnost: NEOVERENO, efektove komponenty casto bez keyboard a focus reseni.
- Bundle a vykon: tezke efekty s Motion a casto WebGL nebo velkym DOM. Presna KB NEOVERENO. Pro solo nastroj riziko hluku a pomaleho loadu.
- Mobil: casto desktop-first efekty, na telefonu testovat jednotlive.
- Vite: ano pokud je Tailwind a Motion, ale kazda kopie je rucni prace.
- Role v Papayai: jen vzor. Max 1 az 2 motivy pro Liquid Glass (napr. pozadi nebo hero detail) prepsat do nasich tokenu. Zadny import sady, zadne Pro bloky.

## 10. Magic UI - jen vzor

- Verze a overeni: registry copy-paste bez semver, NEOVERENO. Repo magicuidesign/magicui cca 22k stars, push 2026-08-11. Overeno 2026-09-06.
- Licence: free komponenty MIT, Pro sekce a sablony $199 zvlast.
- Signal udrzby: aktivni, 150+ efektu pro React, Tailwind a Motion, stavene jako doplnek shadcn.
- Pristupnost: NEOVERENO, marketingove efekty vyzaduji doplnit focus, klavesnici a reduced-motion.
- Bundle a vykon: jednotlive efekty lehke az stredni, cele dohromady tezke. Presna KB NEOVERENO.
- Mobil: nutno vybirat, marquee, beam a globe jsou na telefonu drahe.
- Vite: ano pres shadcn registry.
- Role v Papayai: jen vzor. Pouzit jako inspirace pro 1 az 2 stridme efekty v Liquid Glass, kod vlastnit a ocistit. Zadnou zavislost na cele sade.

## 11. Spline react-spline - zamitnout

- Verze a overeni: @splinetool/react-spline 4.1.0 z 2025-07-15, tedy cca rok stare. Overeno 2026-09-06 z npm a GitHub splinetool/react-spline.
- Licence: wrapper MIT, scény, editor a hosting maji vlastni podminky Spline. To je dulezite pro firemni data.
- Signal udrzby: slaba, 136 commitu, 42 issues, rok bez releasu, zavislosti 4, malo dependantu.
- Pristupnost: slaba, canvas 3D bez zarucene a11y, nutny staticky fallback. Presny audit NEOVERENO.
- Bundle a vykon: tezke, 3D runtime plus sitova scéna. Presna KB NEOVERENO, ale radove mimo pracovni nastroj. Lazy-load by byl povinny.
- Mobil: narocne na GPU a baterii, pro denne pouzivany nastroj spatne.
- Vite: ano, v repu je vite.config, ale to neresi vahu.
- Role v Papayai: zamitnout. Duvod: tezke 3D, slaba udrzba, externi hosting scén, nesedi solo pracovnimu nastroji ani vykonu.

## 12. Rive web runtime - zamitnout pro rebuild

- Verze a overeni: rive-react 4.33.1 z 2026-09-02, @rive-app/react-canvas 4.30.0 z cca 2026-09-02, overeno 2026-09-06 z GitHub rive-app a npm.
- Licence: runtime MIT, editor a cloud vlastni podminky.
- Signal udrzby: velmi aktivni, releasy v srpnu a zari 2026, podpora React 16.8 az 19.
- Pristupnost: omezena, canvas. Docs maji stranku pro aria-live regiony, ale kazda animace potrebuje fallback. Presny audit NEOVERENO.
- Bundle a vykon: lehky WASM runtime, tezsi je az obsah. Presna KB NEOVERENO. Vhodne jen pro drobne stavove animace, ne pro dekorace pres celou plochu.
- Mobil: dobre, bezny pro nativni i web, ale zbytecna zavislost navic.
- Vite: ano, npm baliky bez specialniho pluginu.
- Role v Papayai: zamitnout pro rebuild. Duvod: dalsi editor, dalsi format .riv, dalsi runtime za maly efekt. Max pozdeji jedna drobna stavova animace, az bude hotovy zaklad a bude namereny prinos.

## 13. Recharts - pouzit jako hlavni grafy

- Verze a overeni: 3.10.1 z cca 2026-08-25, canary 3.11.0 z 2026-08-23, overeno 2026-09-06 z npm recharts a GitHub recharts/recharts.
- Licence: MIT.
- Signal udrzby: aktivni, generace 3.x, striktnejsi typy, nove hooky, 27k stars.
- Pristupnost: zakladni pres SVG, deklarativni komponenty. Grafy v Papayai stejne potrebuji ciselnou tabulku a textovy souhrn, samotna knihovna nestaci.
- Bundle a vykon: stredni, SVG a D3 utility. Presna KB NEOVERENO. Pro bezne dashboardy staci, pro velmi huste realtime radsi canvas, ale to dnes neni pripad Papayai.
- Mobil: dobre, ResponsiveContainer, nutno resit dotykove tooltipy a sirku sloupcu z auditu.
- Vite: ano, bez specialniho pluginu, peer react a react-dom vcetne 19.
- Role v Papayai: pouzit jako hlavni grafova vrstva pro Runway, Cash, Cashflow a reporty. Duvod: React API sedi k shadcn, dobra vlastnitelnost, shadcn charts na nem stoji. Vsechny grafy pres sdilenou vrstvu dle auditu, ne kazdy modul vlastni kresleni.

## 14. Apache ECharts - zamitnout bez namereneho duvodu

- Verze a overeni: 6.1.0 z 2026-05-19, overeno 2026-09-06 z echarts.apache.org a npm echarts. Wrapper echarts-for-react 3.0.6 z cca pocatku 2026, tedy starsi nez jadro.
- Licence: Apache-2.0.
- Signal udrzby: jadro velmi aktivni, 67k stars. React wrapper pomalejsi, to je riziko.
- Pristupnost: ma aria a decal volby, ale plna a11y vyzaduje praci v option. Presny audit NEOVERENO.
- Bundle a vykon: velky, canvas i SVG, custom build a tree-shaking nutne. Presna KB NEOVERENO. Pro 40 ploch by to byla druha tezka grafova vetev.
- Mobil: zvladne hodne dat, ale konfiguracni API je mimo React strom.
- Vite: ano, pro Vite bez transpile kroku navic. Pozor: wrapper vyzaduje echarts jako peer, verze drzet rucne.
- Role v Papayai: zamitnout bez namereneho duvodu. Duvod: dva grafove systemy vedle sebe jsou chyba. Zavest jen kdyz Recharts prokazatelne nezvladne konkretni graf a mereni to potvrdi.

## 15. Capacitor - pouzit az po stabilnim Vite buildu

- Verze a overeni: 8.5.1 z 2026-08-31 latest stable, 9.0.0-alpha ve vyvoji, overeno 2026-09-06 z GitHub ionic-team/capacitor.
- Licence: MIT.
- Signal udrzby: velmi aktivni, tym Ionic, 16k stars, migracni CLI a skills.
- Pristupnost: dedi z webu plus nativni WebView. Nutne safe-area, edge-to-edge od iOS 26+ a 44px cile.
- Bundle a vykon: neni webovy bundle, je to obal nad dist. Appka bezi ve WKWebView a WebView, vykon zavisi na webu. Nativni most pod 200 ms dle docs, presne cislo pro Papayai NEOVERENO.
- Mobil: to je jeho role. Pozadavky 2026: Node 22+, Xcode 26+, Android Studio Otter+, SPM default pro iOS, UIScene migrace v 8.5.
- Vite: ano neprimo. Vite vyrobi dist, Capacitor ho zabali pres npx cap sync. Neni to Vite plugin.
- Role v Papayai: pouzit az pozdeji jako mobilni obal. Poradi: nejdriv stabilni Vite build a Liquid Glass plochy na webu, pak teprve Capacitor pro iOS. Zadny nativni plugin bez schvalene potreby, at neprojde App Store jako prazdny web wrapper.

## Doporucena kompozice pro React + TypeScript + Vite

Pouzit:

- Tailwind CSS 4.3.3 jako jediny stylovaci zaklad.
- shadcn/ui s Base UI primitivy jako jedina komponentova vrstva, kod v repu.
- Base UI 1.8.0 jako jedina primitivni vrstva pro novy kod.
- Motion 13.2.0 stridme, vzdy s prefers-reduced-motion.
- Recharts 3.10.1 jako jedina hlavni grafova vrstva.
- Bklit MIT grafy jen po jednom kuse tam, kde Recharts nestaci, bez Studia.
- Capacitor 8.5.1 az jako posledni krok pro iOS obal nad hotovym dist.

Zamitnout:

- HeroUI a Mantine. Duvod: druhy a treti design system, kolize tokenu, tezsi cesta k D1.
- Radix pro novy kod. Duvod: zustane jen legacy, at nemame dve primitivni vrstvy.
- Spline. Duvod: tezke 3D, slaba udrzba, externi scény.
- Rive pro rebuild. Duvod: dalsi editor a runtime za maly efekt.
- ECharts bez mereni. Duvod: druha grafova vetev a pomalejsi wrapper.
- Aceternity Pro, Magic Pro, Bklit Studio. Duvod: placene nebo proprietarni, mimo MIT hranici.

Jen vzor:

- Aceternity UI free a Magic UI free. Duvod: max 1 az 2 efekty prepsane do Liquid Glass tokenu, zadny import sady.

Proc to sedi na Papayai:

- Jeden vizualni jazyk dle D1, zadne dve kuze a zadne tri knihovny vzhledu.
- Skrtici migrace dle D2: vanilla zustava, React pribyva po plochach.
- Brany dle D9 zustavaji, React prida typecheck, lint a format, limity se jen zprisni.
- Solo nastroj bez time trackingu a bez hodinove sazby nepotrebuje tezke systemy ani 3D scény.

## Jak drzet vanillu funkcni behem prechodu

- Novy kod bydli vedle preview/, nesaha do generatoru build.py.
- Novy package.json patri jen nove vrstve, vanilla zustava bez npm a bez bundleru.
- Poradi: tokeny, shell, pak plochy jedna po druhe. Stara plocha zustava dosazitelna, dokud nova neprojde branami.
- Kazdy krok konci zelenymi branami: build.py, check.js, projdi.js, stul.js, shoda.js, pretek.js, nasucho a fikce.py, plus novy typecheck a lint.
- Zadny velky tresk, zadne mazani 40 obrazovek naslepo, mapa slouceni na max 15 ploch patri ke schvaleni dle D7.
- Nativni iOS vetev zustava zakladem a budoucim smerem, dnesni funkcni produkt je staticka PWA. Capacitor nic nemeni na datech v Supabase ani na sync protokolu.
