# Prime Agent v Hunteru: historicky zaznam

Tento dokument je prekonany. Prime Agent ani OpenRouter nejsou soucasti
aktualniho Hunter runtime a tenhle soubor neni provozni navod.

> Oprava (2026-09-28): tento dokument popisuje historicky Prime Agent
> a puvodni jediny model. Dnes je NVIDIA primarni, dalsi kandidati
> se nastavuji v prostredi a bez sveho klice se nezkouseji. Vychozi
> seznam nahrad je prazdny. Token Harbor neni zapojen: oba volne
> modely vratily HTTP 429. Aktualni navod je `hunter/README.md`.

Aktualni architekturu, datovy tok, bezpecnostni hranice a pravdivy stav drzi
`hunter/README.md`. Strucne:

- `hunter/mozek.js` vola primarne NVIDIA HTTP API,
- vychozi model `nvidia/nemotron-3.5-lightning-30b-a3b` lze nastavit,
- dalsi kandidati jsou volitelni, bez konfigurace a klice se nespousteji,
- kanonicke nalezy se publikuji do Supabase `li_leads.data.hunter`, ne do
  statickeho souboru v koreni repozitare,
- GitHub Actions Hunter workflow byl odstranen a neni produkcni planovac,
- systemd runtime je nainstalovany na Raspberry Pi, ale nebyl spusten;
  sluzby i timery zustavaji inactive/disabled.

## Historie modelu a dnesni rozhodnuti

Zivy worker pozadavek vratil 21. zari 2026 HTTP 410 Gone. NVIDIA ukoncila
puvodni model `deepseek-ai/deepseek-v4-flash-0731` v
`2026-09-21T08:00:00Z`. To je historicky vysledek, ne stav noveho modelu.

Uzivatel schvalil nahradu za `nvidia/nemotron-3.5-lightning-30b-a3b`.
Katalog NVIDIA vratil HTTP 200 a model obsahuje. Oficialni
[stranka modelu](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b)
nabizi free API endpoint, nikoli neomezeny provoz. Autentizovane volani
noveho modelu z RPi skoncilo timeoutem. Uspesna inference neni potvrzena.
Request pouziva
`chat_template_kwargs.enable_thinking` (`true` pro `high`/`max`, `false`
pro `none`), nikoli `reasoning_effort`. Tehdy nebyla nakonfigurovana nahrada.

Ziva kontrola RPi zjistila nepouzitelnou hodnotu databazoveho klice delky 11
a REST schema HTTP 401. Klice Hlidace a Serperu jsou prazdne, autorizacni
priznaky jsou 0. Hlidac je povinny pro Hunter; Serper je pouze volitelny
briefing, ne tvrdy blokator. Runtime byl nainstalovan bez startu sluzeb
nebo timeru. Instalace ani testy nasucho nedokladaji zivy modelovy beh.

## Co z historie neprebirat

Neprebirat stare navody pro:

- instalaci nebo prihlaseni Prime Agenta,
- `PRIME_PROVIDER`, `PRIME_MODEL`, mapy modelu nebo OpenRouter klice,
- planovani Hunteru pres GitHub Actions,
- commitovani nebo verejne servirovani `nalezy.json`,
- tvrzeni o provozu 24/7.

Volitelny diagnosticky rezim `HUNTER_MOZEK=soubor` je pouze rucni souborova
predavka popsana v `hunter/ODPOVIDAC.md`. Neni to Prime Agent runtime ani
produkce.
