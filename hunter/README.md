# Hunter

Hunter je repozitarovy retezec pro sber verejnych podkladu, posouzeni nalezu
firmy a zapis vysledku do kanonicke databaze Papayai. Neni soucasti PWA a
nesmi sam nic odesilat prijemcum.

Tento soubor popisuje aktualni architekturu. Historicky navrh je v
`docs/09-agent.md`; jeho odkazy na Prime Agent, OpenRouter, pravidelny beh
GitHub Actions nebo korenovy `nalezy.json` nejsou provozni navod.

## Aktualni stav

### Hotove v repozitari

- Modelová brána v `hunter/mozek.js` zkouší nejdřív NVIDIA HTTP API.
- Výchozí model `nvidia/nemotron-3.5-lightning-30b-a3b` lze změnit
  přes `HUNTER_NVIDIA_MODEL`. Další poskytovatelé se zapínají výhradně
  konfigurací a bez klíče se přeskočí; výchozí seznam náhrad je prázdný.
- Není tu automatický OpenRouter ani Prime Agent runtime. Pokud žádný
  model neodpoví, chyba vypíše pokusy, přeskočené klíče a poslední
  odpověď poskytovatele; žádný nález se nevydává za výstup modelu.
- `hunter/beh.js` sklada produkcni retezec a `hunter/publikuj.js` uklada nove
  nalezy do Supabase.
- Kanonicky nalez z Hunteru je lead v `li_leads` s puvodem v
  `data.hunter`. Z techto leadu se plni projekty Radaru. Staticky
  `/nalezy.json` neni kanonicky zdroj pro aplikaci.
- `hunter/schema.json` je vnitrni smlouva mezi kroky Hunteru. Neni to smlouva
  pro nacitani korenoveho souboru PWA.
- Systemd jednotky, casovace, instalacni skript a priklady prostredi jsou
  pripravene v `hunter/systemd/` a nainstalovane na RPi bez spusteni.
- Importer `hunter/import-synx.js` je ve vychozim stavu pouze plan bez zapisu.
- Migrace `supabase/migrations/0022_hunter_outreach.sql`, runtime
  `hunter/outreach.js` a zapisove RPC jsou pripravene pro navrhy oslovení.

### Externi blokatory

- Historie: pozadavek na puvodni `deepseek-ai/deepseek-v4-flash-0731`
  vratil 21. zari 2026 HTTP 410 Gone. Model dosahl konce zivotnosti v
  `2026-09-21T08:00:00Z`.
- Uzivatel schvalil nahradu za `nvidia/nemotron-3.5-lightning-30b-a3b`.
  Katalog NVIDIA vratil HTTP 200 a tento model obsahuje. Oficialni
  [stranka modelu](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b)
  uvadi "Start building with a free API endpoint". To neni zaruka
  neomezeneho provozu. Zivy dotaz z RPi skoncil timeoutem po 120 s;
  nasledna 30s diagnostika take neobdrzela HTTP odpoved. Uspesna inference
  neni potvrzena a jiny model se nezkousel.
- Aktualni ziva kontrola RPi: databazovy klic je nepouzitelna hodnota delky 11,
  REST schema vratilo HTTP 401, `HLIDAC_TOKEN` a `SERPER_API_KEY` jsou
  prazdne a autorizacni priznaky jsou 0. Hlidac je povinny pro Hunter;
  Serper slouzi jen volitelnemu briefingu a neni tvrdy blokator. Runtime
  je nainstalovany, ale sluzby i timery zustavaji inactive/disabled.
- Historie: drivejsi kontrola Hlidace vratila HTTP 401 a Serper HTTP 200.
  Tento vysledek nedoklada aktualni konfiguraci RPi.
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

`hunter/mozek.js` volá primárně přímé NVIDIA chat completions. Nastavení:

- `NVIDIA_API_KEY`: klíč k primárnímu NVIDIA API.
- `HUNTER_NVIDIA_MODEL`: volitelná identita primárního modelu, výchozí
  `nvidia/nemotron-3.5-lightning-30b-a3b`.
- `HUNTER_MOZEK_KANDIDATI`: volitelné pole JSON v pořadí náhrad,
  například `[{"provider":"zaloha","model":"schvaleny-model","url":"https://api.poskytovatel.cz/v1/chat/completions"}]`.
  Výchozí hodnota je prázdné pole. Uveď jen poskytovatele s ověřeným
  kompatibilním API, podporou použitých schémat a podmínkami pro tato data.
- `HUNTER_FALLBACK_API_KEY`: výchozí klíč náhrad. Kandidát může mít vlastní
  pole `keyEnv`, například `"keyEnv":"HUNTER_ALTERNATIVA_API_KEY"`. Pak musí
  být v prostředí dostupná právě tato proměnná. Kandidát bez svého klíče
  se přeskočí. Do JSON ani repozitáře samotný klíč nepatří.

Pokud primární klíč chybí, lze použít pouze výslovně nakonfigurovaného
kandidáta s vlastním klíčem. Bez jediného dostupného klíče se celý Hunter
zastaví ještě před sběrem a nahlásí přeskočené poskytovatele.

Na RPi patří konfigurace Hunteru a klíč náhrad do soukromého
`/etc/papayai-runtime/hunter.env`, pro Outreach do
`/etc/papayai-runtime/outreach.env`; NVIDIA klíč zůstává v
`/etc/papayai-runtime/nvidia.env`. `hunter/beh.js` předává tyto hodnoty
jen modelovým podprocesům. Bez ověřeného poskytovatele nevyplňuj
`HUNTER_MOZEK_KANDIDATI` ani klíč náhrad.

Volajici predava systemove zadani, cizi vstup a schema vystupu. Brana omezuje
velikost pozadavku i odpovedi, overuje JSON a muze opravit neplatny tvar.
Model nema shell, soubory ani databazovy klic. Prime Agent ani OpenRouter do
teto cesty nepatri.

Primární NVIDIA request používá `chat_template_kwargs.enable_thinking`:
`true` pro `high`/`max`, `false` pro `none`. Náhradní OpenAI kompatibilní
request tento parametr neposílá. Všechny odpovědi se ověřují schématem.
Při celkovém selhání se zapíše čitelná chyba a krok skončí nenulovým kódem;
žádná výplň ani domnělá odpověď se nevytvoří.
Outreach ukládá poskytovatele a model ze skutečně ověřené odpovědi, ne
z výchozí konfigurace. Bez odpovědi žádný návrh s poskytovatelem neukládá.

Dne 2026-09-28 byl z této stanice vyzkoušen `tokenharbor` na
`https://tokenharbor.ai/v1`: `mimo-v2.5:free` vrátil HTTP 429 za 284 ms,
`deepseek-v4.1-flash:free` HTTP 429 za 182 ms. Obě odpovědi měly
`rate_limit_exceeded` a `Retry-After: 2713`. Funkční inference ani použitelné
produkční limity nejsou potvrzeny, proto tento poskytovatel není náhradou.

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
- systemd service a timer jsou nainstalovane, ale inactive/disabled bez startu,
- autentizovane dotazy na novy model skoncily timeoutem, bez uspechu,
- zadne produkcni navrhy nebyly vygenerovany.

## Systemd instalace bez spusteni

`hunter/systemd/install.sh` kopiruje omezeny runtime do
`/opt/papayai-runtime`, zalozi soukrome adresare prostredi a nainstaluje
jednotky. Skript je zamerne nespousti. Aktivace patri az po dostupnosti
stroje, aplikaci potrebne migrace, doplneni klicu a explicitni autorizaci.

Pripravene jednotky jsou:

- `papayai-hunter.service` a `papayai-hunter.timer`,
- `papayai-outreach.service` a `papayai-outreach.timer`.

Runtime byl na RPi aktualizovan se zalohou
`/var/backups/papayai-runtime-20260922-2205/before.tar.gz` dostupnou jen rootovi.
Instalace a `systemd-analyze verify` skoncily kodem 0. Na Node 20 na RPi
proslo 8 modelovych testu, `hunter/nasucho.js` a `hunter/outreach-nasucho.js`.
Sluzby a timery zustaly inactive/disabled, bez startu. Instalace nedoklada
provoz 24/7 ani autentizovanou inferenci noveho modelu.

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
node --test hunter/mozek-nasucho.js
node hunter/systemd/install-nasucho.js
node hunter/nasucho.js
node hunter/import-synx-nasucho.js
node hunter/outreach-nasucho.js
```

Tyto prikazy nedokladaji dostupnost modelu, aplikovanou migraci, nasazene
systemd jednotky ani produkcni data. `hunter/mapa.js --online` overuje
autentizovanou inferenci malym neobchodnim dotazem. V teto kontrole
skoncil timeoutem; nedoklada uspesnou inferenci ani pripravenost databaze.
