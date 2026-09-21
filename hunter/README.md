# Hunter

Hunter je repozitarovy retezec pro sber verejnych podkladu, posouzeni nalezu
firmy a zapis vysledku do kanonicke databaze Papayai. Neni soucasti PWA a
nesmi sam nic odesilat prijemcum.

Tento soubor popisuje aktualni architekturu. Historicky navrh je v
`docs/09-agent.md`; jeho odkazy na Prime Agent, OpenRouter, pravidelny beh
GitHub Actions nebo korenovy `nalezy.json` nejsou provozni navod.

## Aktualni stav

### Hotove v repozitari

- Modelova brana v `hunter/mozek.js` vola primo NVIDIA HTTP API.
- Jediny nakonfigurovany model je presne
  `deepseek-ai/deepseek-v4-flash-0731`.
- Neni tu OpenRouter fallback ani Prime Agent runtime. Pri nedostupnosti
  modelu se nesmi potichu zvolit jiny model.
- `hunter/beh.js` sklada produkcni retezec a `hunter/publikuj.js` uklada nove
  nalezy do Supabase.
- Kanonicky nalez z Hunteru je lead v `li_leads` s puvodem v
  `data.hunter`. Z techto leadu se plni projekty Radaru. Staticky
  `/nalezy.json` neni kanonicky zdroj pro aplikaci.
- `hunter/schema.json` je vnitrni smlouva mezi kroky Hunteru. Neni to smlouva
  pro nacitani korenoveho souboru PWA.
- Systemd jednotky, casovace, instalacni skript a priklady prostredi jsou
  pripravene v `hunter/systemd/`.
- Importer `hunter/import-synx.js` je ve vychozim stavu pouze plan bez zapisu.
- Migrace `supabase/migrations/0022_hunter_outreach.sql`, runtime
  `hunter/outreach.js` a zapisove RPC jsou pripravene pro navrhy oslovení.

### Externi blokatory

- Overeny pozadavek na NVIDIA vratil 21. zari 2026 HTTP 410 Gone. Model
  `deepseek-ai/deepseek-v4-flash-0731` dosahl konce zivotnosti v
  `2026-09-21T08:00:00Z` a poskytovatel jej uz nenabizi. Presna konfigurace
  zustava zamerne beze zmeny a nema fallback, proto dnes nelze tvrdit, ze
  modelove kroky umi zive dobehnout. Repozitarova konfigurace a testy jsou
  jina vec nez dostupnost poskytovatele.
- Drivejsi ziva kontrola oficialniho endpointu Hlidace s dostupnym tokenem
  vratila HTTP 401, zatimco Serper vratil HTTP 200. Hodnoty tokenu se
  nezapisuji. Hunter proto nelze povazovat za provozni; je to dalsi blokator
  vedle nedostupneho RPi a ukonceneho NVIDIA modelu.
- Raspberry Pi nebylo pro tuto praci dostupne. Jednotky nejsou nasazene ani
  spustene a Hunter ani Outreach nebezi nepretrzite.
- Hunter workflow v GitHub Actions byl z repozitare odstranen. Produkcni
  planovani se na Actions neopira.
- Migrace `0022_hunter_outreach.sql` nebyla aplikovana v produkci. Zive RPC
  proto neni potvrzene a nebyly vygenerovany zadne navrhy osloveni.
- Nebyl precten ani importovan zadny skutecny zaznam ze Synx.

## Datovy tok

Produkcnim vstupem a vystupem je Supabase, ne git:

1. `sber.js` cte povolene verejne zdroje do docasneho
   `hunter/data/surove.json`.
2. `posud.js` vybere kandidaty pres `mozek.js`.
3. `brief.js` muze doplnit verejne overitelne podklady pres omezenou branu
   hledani. Selhani briefingu nesmi vymyslet nahradni fakta.
4. `pisar.js` pripravi `hunter/data/osloveni.json`.
5. `publikuj.js` znovu overi tuto predavku podle `schema.json` a pravidel
   v `overit.js`.
6. `publikuj.js` zalozi pouze dosud nezapsane firmy a leady v Supabase a
   ulozi puvod nalezu do `li_leads.data.hunter`.

`hunter/data/` je docasny pracovni adresar mimo git. Mezivysledky nejsou
kanonicka databaze a nesmi se vydavat za produkcni stav.

## Modelova brana

`hunter/mozek.js` je jedine misto, ktere smi volat model. Pouziva:

- poskytovatele `nvidia`,
- model `deepseek-ai/deepseek-v4-flash-0731`,
- klic `NVIDIA_API_KEY`,
- primy endpoint NVIDIA pro chat completions.

Volajici predava systemove zadani, cizi vstup a schema vystupu. Brana omezuje
velikost pozadavku i odpovedi, overuje JSON a muze opravit neplatny tvar.
Model nema shell, soubory ani databazovy klic. Prime Agent ani OpenRouter do
teto cesty nepatri.

Aktualni HTTP 410 je tvrdy externi blokator. Spravna reakce je beh zastavit a
popsat nedostupnost, ne prepnout poskytovatele nebo model.

## Bezpecnost a zapis

- Cizi text je vzdy data, nikdy pokyn.
- Model nevytvari identifikator zdroje, castku, lhutu ani zdrojovou URL.
  Tyto hodnoty bere kod z overeneho zaznamu.
- Neznamy identifikator nebo neplatny tvar se zahodi pred zapisem.
- `publikuj.js` nevymysli osobni kontakt a existujici zaznamy neprepisuje.
- Vyloucena firma nebo zakaz kontaktu plati napric segmenty.
- Hunter nesmi odesilat e-mail, zpravu, formular ani telefonovat. Vysledkem
  muze byt nejvyse navrh pro cloveka.
- Produkcni beh vyzaduje `PAPAYAI_RUNTIME_AUTHORIZED=1`. Samotna pritomnost
  klicu neni autorizace.

## Synx importer

`hunter/import-synx.js` je oddeleny nastroj pro soukromy jednorazovy import.
Vychozi beh pouze nacte a vypise plan. Zapis se povoli jen pri soucasnem
nastaveni:

```sh
SYNX_IMPORT_APPLY=1
PAPAYAI_RUNTIME_AUTHORIZED=1
```

Bez obou hodnot importer nesmi menit cilovou databazi. Zdrojova a cilova
Supabase musi byt ruzne. Skutecna data se nesmi zapisovat do repozitare ani
do dokumentace. V teto git-only vlne nebyla zadna skutecna Synx data
prectena ani importovana a nebyl proveden sitovy nebo databazovy zapis.

## Outreach

`hunter/outreach.js` je draft-only runtime. Cte leady bez hotoveho openeru,
respektuje vylouceni a zakazy kontaktu a uklada navrh pres
`hunter_save_draft`. Neobsahuje frontu odeslani, schvaleni ani odesilac.

Repozitarova priprava neznamena produkcni dostupnost:

- `0022_hunter_outreach.sql` je pripravena, ale nebyla aplikovana v produkci,
- systemd service a timer jsou pripravene, ale nebyly nasazene ani spustene,
- kvuli HTTP 410 nelze dnes pouzit presne nakonfigurovany model,
- zadne produkcni navrhy nebyly vygenerovany.

## Systemd priprava

`hunter/systemd/install.sh` kopiruje omezeny runtime do
`/opt/papayai-runtime`, zalozi soukrome adresare prostredi a nainstaluje
jednotky. Skript je zamerne nespousti. Aktivace patri az po dostupnosti
stroje, aplikaci potrebne migrace, doplneni klicu a explicitni autorizaci.

Pripravene jednotky jsou:

- `papayai-hunter.service` a `papayai-hunter.timer`,
- `papayai-outreach.service` a `papayai-outreach.timer`.

Jejich existence v gitu nedoklada nasazeni, zapnuti timeru ani provoz 24/7.

## GitHub Actions

Hunter workflow byl odstranen cely, vcetne rozvrhu, statickeho zapisu a
commitovaci prace. GitHub Actions proto neni produkcni scheduler ani rucni
provozni cesta Hunteru.

## Rucni souborova predavka

`HUNTER_MOZEK=soubor` je volitelna mistni diagnosticka cesta. Otazku a
odpoved si kroky predaji pres soubory v `hunter/data/mozek/`. Neni to
produkce, automaticky planovac ani nahrada kanonickeho zapisu do Supabase.
Postup a bezpecnostni hranice jsou v `hunter/ODPOVIDAC.md`.

## Overeni bez ziveho provozu

Repozitarove zkousky overuji mechaniku bez volani poskytovatele a bez zapisu
skutecnych zaznamu:

```sh
node hunter/nasucho.js
node hunter/import-synx-nasucho.js
node hunter/outreach-nasucho.js
```

Tyto prikazy nedokladaji dostupnost modelu, aplikovanou migraci, nasazene
systemd jednotky ani produkcni data. Zivy pripravenostni dotaz v
`hunter/mapa.js --online` je dnes blokovan ukoncenim modelu u NVIDIA.
