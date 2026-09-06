# Mapa obrazovek do nove IA, 7. zari 2026

Zdroje: `preview/build.py` (SESTAVENI 100, OBRAZOVKY 40 polozek, PLACHTY 3 polozky), `preview/screens/*.html` (43 fragmentu), `preview/data.js` (MODULY 24 polozek), `preview/app.js` (router `jdi`, `DOMOV='prehled'`), `docs/rebuild/audit.md`, `docs/rebuild/decisions.md`.

Pravidla: rozhoduje D7 (cil nejvyz 15 ploch, zadne ruseni naslepo, mapa slouceni ke schvaleni) a D1 (stary vzhled se maze az po ekvivalentnim Liquid Glass pokryti se zelenymi branami). Verdikt u kazde polozky: zachovat / predelat / sloucit / vyradit (navrh). Kde si nejsem jisty, stoji KE SCHVALENI.

## Router kontrakt, ktery mapa nesmi rozbit

- Navigace: `jdi(jmeno, id, zpet)` v `preview/app.js`. Deep link je hash `#jmeno` nebo `#jmeno:id`.
- Domov je `prehled`. Zmena domova jen se schvalenim.
- Plochy `kasa-rok`, `faktura`, `scenarios` nejsou obrazovky: nemaji listu, nevede na ne historie, otvira je `Etalon.plochy`. Volani `jdi('faktura')` a `data-go="scenarios"` musi fungovat i po rebuildu, jako alias nebo jako nova plocha.
- Klavesy `/` (hledani), `m` (nabidka), `a` (ukony) a gesto taze medailonu zustavaji, dokud novy shell nedefinuje nahradu.
- Zamerne mimo MODULY: `soukromi` (pozadavek obchodu, nesmi jit vypnout) a `ukony` (akce, ne misto). To se prejima.

## Souhrn: kolik ceho kam patri (navrh)

| Cilova skupina | Obrazovek dnes | Ploch dnes | Poznamka |
|---|---|---|---|
| Command Center | 3 | 0 | prehled, ridic, nabidka jako shell |
| Work | 5 | 0 | zakazky, zakazka, nova, board, ukony |
| CRM | 6 | 0 | klienti, klient, klient-plus, nabidky, sliby, pipeline |
| Growth/SEO | 6 | 0 | radar, outreach, automation a 4 dilci |
| Calendar/Schedule | 2 | 0 | kalendar, terminy |
| Team | 2 | 0 | github, report |
| Inbox/Capture | 3 | 0 | zapis, hromadka, hledani |
| Insights | 4 | 3 | vyhled, kasa, cashflow, report presah + 3 plochy |
| Settings/Connections | 6 | 0 | nastaveni, data, pripojeni, prihlaseni, soukromi, uvod |
| Docasne bez cile | 2 | 0 | provoz, dokumenty, oboji KE SCHVALENI |
| Mimo app IA | 1 | 0 | knihovna, navrh vyradit |
| Celkem | 40 | 3 | 43 fragmentu |

Cesta k nejvyz 15 plocham vede jen sloucenim nize. Zadny radek s verdiktem vyradit se nemaze bez schvaleni.

## Obrazovky 1 az 40

| Soubor | View a hash | Dnesni vyznam | Cil | Verdikt | Deep link a redirect |
|---|---|---|---|---|---|
| 21-uvod.html | uvod, #uvod | First run a prvotni cisla | Settings/Connections | predelat | #uvod zustava jako brana prvniho behu |
| 36-prehled.html | prehled, #prehled | Home, souhrn vseho | Command Center | predelat | #prehled zustava, DOMOV se nemeni |
| 02-nabidka.html | nabidka, #nabidka | Main menu a editace modulu | Command Center | predelat | #nabidka zustava do noveho shellu, pak nahradi systemova navigace |
| 04-zakazky.html | zakazky, #zakazky | Jobs seznam | Work | predelat | #zakazky zustava |
| 05-zakazka.html | zakazka, #zakazka:[id] | Job detail a faze | Work | predelat | #zakazka:[id] zustava |
| 06-nova-zakazka.html | nova, #nova | New job formular | Work | sloucit s 05-zakazka | #nova zustava, po slouceni alias na rezim vytvoreni, KE SCHVALENI |
| 23-vyhled.html | vyhled, #vyhled | Runway prognoza | Insights | predelat | #vyhled zustava |
| 09-kasa.html | kasa, #kasa | Cash pokladna | Insights | predelat | #kasa zustava |
| 10-zapis.html | zapis, #zapis | Capture nahravani | Inbox/Capture | predelat | #zapis zustava, gesto medailonu zustava |
| 11-hromadka.html | hromadka, #hromadka | Inbox | Inbox/Capture | predelat | #hromadka zustava |
| 12-hledani.html | hledani, #hledani | Search paleta | Inbox/Capture | predelat | #hledani zustava, klavesa / zustava, cil globalni paleta |
| 17-klienti.html | klienti, #klienti | Clients seznam | CRM | predelat | #klienti zustava |
| 18-klient.html | klient, #klient:[id] | Client detail stary | CRM | sloucit se 46-klient | #klient zustava jako alias na #klient-plus do smazani, KE SCHVALENI |
| 19-nabidky.html | nabidky, #nabidky | Proposals cekajici | CRM | sloucit do Pending oddilu | #nabidky zustava do slouceni, KE SCHVALENI |
| 20-sliby.html | sliby, #sliby | Pending sliby a cekani | CRM | predelat | #sliby zustava |
| 24-terminy.html | terminy, #terminy | Deadlines povinnosti | Calendar/Schedule | sloucit s 37-kalendar | #terminy alias na #kalendar, KE SCHVALENI |
| 37-kalendar.html | kalendar, #kalendar | Calendar mesic a export | Calendar/Schedule | predelat | #kalendar zustava, export .ics zustava |
| 26-radar.html | radar, #radar | Radar nalezy | Growth/SEO | predelat | #radar zustava |
| 27-outreach.html | outreach, #outreach | Outreach navrh osloveni | Growth/SEO | sloucit s 26-radar | #outreach alias na #radar, KE SCHVALENI |
| 38-automation-leads.html | automation-leads, #automation-leads | Leads fronta | Growth/SEO | predelat | Hash zustava, read-only kontrakt zustava |
| 39-automation-sends.html | automation-sends, #automation-sends | Sends dnesek a limity | Growth/SEO | predelat | Hash zustava, read-only kontrakt zustava |
| 40-automation-accounts.html | automation-accounts, #automation-accounts | Accounts schranky | Growth/SEO | predelat | Hash zustava, jen cteni zustava |
| 41-automation-replies.html | automation-replies, #automation-replies | Replies odpovedi | Growth/SEO | predelat | Hash zustava, jen cteni zustava |
| 42-automation.html | automation, #automation | Automation prehled a pravidla | Growth/SEO | predelat | #automation zustava, slouceni 4 dilcich do oddilu KE SCHVALENI |
| 29-board.html | board, #board | Board rozdeleni prace | Work | sloucit do Work pohledu | #board alias na #zakazky do smazani, KE SCHVALENI |
| 30-report.html | report, #report | Report za obdobi | Team | predelat | #report zustava, zarazeni Team vs Insights KE SCHVALENI |
| 31-ukony.html | ukony, #ukony | Actions tah medailonu | Work | zachovat jako akce shellu | #ukony zustava jako akce, ne plocha, KE SCHVALENI |
| 32-github.html | github, #github | GitHub mrizka a fronty | Team | predelat | #github zustava |
| 33-pripojeni.html | pripojeni, #pripojeni | GitHub connection | Settings/Connections | sloucit jako zasuvka | #pripojeni zustava do noveho shellu |
| 34-prihlaseni.html | prihlaseni, #prihlaseni | Sign in a auth stavy | Settings/Connections | zachovat | #prihlaseni zustava vzdy jako brana |
| 22-data.html | data, #data | Data a zaloha | Settings/Connections | sloucit jako zasuvka | #data zustava, po slouceni alias na nastaveni, KE SCHVALENI |
| 13-nastaveni.html | nastaveni, #nastaveni | Settings penize a lide | Settings/Connections | predelat | #nastaveni zustava |
| 43-soukromi.html | soukromi, #soukromi | Privacy policy | Settings/Connections | zachovat | #soukromi zustava vzdy, mimo MODULY schvalne |
| 44-cashflow.html | cashflow, #cashflow | Cashflow a upominky | Insights | predelat | #cashflow zustava do rozhodnuti o vztahu ke kase, KE SCHVALENI |
| 45-pipeline.html | pipeline, #pipeline | Pipeline kanban prodeje | CRM | predelat | #pipeline zustava, vztah k nabidkam KE SCHVALENI |
| 46-klient.html | klient-plus, #klient-plus | Client plus novy detail | CRM | predelat | #klient-plus zustava, cil slouceni detailu |
| 47-provoz.html | provoz, #provoz | Operations smlouvy a ukoly | KE SCHVALENI | predelat az po rozhodnuti | #provoz zustava do rozhodnuti, KE SCHVALENI |
| 48-dokumenty.html | dokumenty, #dokumenty | Documents rady a archív | KE SCHVALENI | predelat az po rozhodnuti | #dokumenty zustava do rozhodnuti, KE SCHVALENI |
| 49-ridic.html | ridic, #ridic | Driver overview a alerty | Command Center | sloucit s 36-prehled | #ridic alias na #prehled, KE SCHVALENI |
| 35-knihovna.html | knihovna, #knihovna | Component library vzornik | Mimo app IA | vyradit z app IA (navrh) | #knihovna zustava do nahrazeni design systemem, KE SCHVALENI |

## Plochy 1 az 3

| Soubor | Plocha | Dnesni vyznam | Cil | Verdikt | Link |
|---|---|---|---|---|---|
| 14-kasa-rok.html | kasa-rok | Cash rok a predpoved | Insights | zachovat jako plocha Cash | `jdi('kasa-rok')` zustava pres Etalon.plochy |
| 15-faktura.html | faktura | Invoice draft a QR | Insights | zachovat jako plocha Cash | `jdi('faktura')` zustava, ciselna rada jen ze serveru zustava |
| 28-scenarios.html | scenarios | Scenarios posun runwaye | Insights | zachovat jako plocha Runway | `jdi('scenarios')` a `data-go="scenarios"` zustava |

## Zname duplicity a navrh slouceni

| Duplicita | Navrh | Stav |
|---|---|---|
| 18-klient vs 46-klient | cil je klient-plus, stary detail jen alias | KE SCHVALENI termin smazani |
| 06-nova-zakazka vs 05-zakazka | nova jako rezim detailu | KE SCHVALENI |
| 19-nabidky vs 20-sliby vs 45-pipeline | Pending oddil plus pipeline kanban, ne tri plochy | KE SCHVALENI |
| 24-terminy vs 37-kalendar | terminy jako oddil kalendare | KE SCHVALENI |
| 27-outreach vs 26-radar | outreach jako akce z nalezu | KE SCHVALENI |
| 29-board vs 04-zakazky | board jako pohled Work | KE SCHVALENI |
| 09-kasa vs 44-cashflow | dve polohy Money nebo dve plochy | KE SCHVALENI |
| 49-ridic vs 36-prehled | ridic jako rozsireny Command Center | KE SCHVALENI |

## Navrh k vyrazeni

- Jen `35-knihovna`: neni app obrazovka, ale vzornik. Nahradi ji design system mimo appku. Do te doby zustava dosazitelna. KE SCHVALENI.
- Nic dalsiho se nenavrhuje k vyrazeni. Vse ostatni ma verdikt zachovat, predelat nebo sloucit.

## Otevrene body KE SCHVALENI

- Cil pro `47-provoz`: rozdelit mezi Work a Insights, nebo drzet jako jeden celek.
- Cil pro `48-dokumenty`: rozdelit podle rad (faktury k Insights, ostatni k Work), nebo drzet.
- Cil pro `30-report`: Team nebo Insights.
- Cil pro `31-ukony`: akce shellu bez vlastni plochy.
- Slouceni 4 automation dilcich do oddilu `42-automation`.
- Termin smazani kazdeho aliasu v tabulce vyse.
