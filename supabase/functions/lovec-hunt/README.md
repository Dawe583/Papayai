# Lovec-hunt: Supabase Edge Function

Alternativa k GitHub Actions pro hledání zakázek. Actions jsou výchozí
cestou a běží po každých čtyřech hodinách (`.github/workflows/lovec.yml`);
tahle funkce je pro běh na počkání nebo častěji, než dovolí fronta Actions.

## Co dělá

1. **Šest portálů přes Serper.** Jobs.cz, Freelance.cz, Welcome to the
   Jungle, We Work Remotely, Remote OK, Upwork. Dotazy, počet výsledků
   (10), strop dotazů (6) i prodleva (1000 ms) jsou opsané z
   `lovec/zdroje/portaly.js`. Kdo je změní tam, ať je změní i tady.
2. **Dedupe otisků.** Otisk je `sha256(adresa bez ozdob + konec řádku +
   porovnávací tvar titulky)`, tedy přesně to, co počítá `portaly.js`.
   V rámci běhu se hlídá adresa i titulka zvlášť, mezi běhy paměť otisků.
3. **Posudek dvěma modely přes OpenRouter.** Třídění nad vším, posudek
   nad deseti nejnovějšími, nejvýš pět nálezů. Prompty, meze i oba zámky
   (křížová kontrola id, z modelu jen nadpis a věta) jsou z
   `lovec/posud.js`.
4. **Výstup v poli `navrh`**, což je přesně to, co čte `lovec/zapis.js`:
   `{verze, vzniklo, nalezy}`.

Surové odpovědi Serperu se **nevracejí**. V Actions jdou do artefaktu
běhu, tedy do soukromí; odpověď HTTP funkce čte kdokoli s anon klíčem.

## Co si musí nastavit David

Nasazení ani tajemství nejsou práce agenta. Jména, ne hodnoty:

| jméno | povinné | k čemu |
| --- | --- | --- |
| `SERPER_API_KEY` | ano | vyhledávání na portálech |
| `OPENROUTER_API_KEY` | ano | posudek modelem |
| `LOVEC_MODEL_TRIDENI` | ne | přepíše model třídění |
| `LOVEC_MODEL_POSUDEK` | ne | přepíše model posudku |

Výchozí model je `stealth/ox-alpha` se zálohou `openrouter/owl-alpha`,
tedy to, co má repozitář jako `PRIME_MODEL` (viz `lovec/README.md`).
Jsou to slugy modelů, ne tajemství.

Bez `SERPER_API_KEY` funkce vrátí 200, pole `preskoceno` a prázdný návrh:
prázdno je úspěch, ne porucha. Bez `OPENROUTER_API_KEY` proběhne sběr,
posudek ne, a návrh zůstane prázdný s poznámkou v poli `chyby`.

```
supabase functions deploy lovec-hunt
supabase secrets set SERPER_API_KEY=... OPENROUTER_API_KEY=...
```

## Volání

```
curl -s 'https://<projekt>.supabase.co/functions/v1/lovec-hunt' \
  -X POST -H 'Authorization: Bearer <anon key>' \
  -H 'Content-Type: application/json' \
  -d '{"videne": {}}'
```

### Paměť mezi běhy

Edge Function nemá disk, který by přežil běh, takže paměť otisků chodí
tam a zpět s požadavkem. V těle se posílá `videne`, v odpovědi se vrací
`otisky` ve stejném tvaru. Volající si je uloží a příště pošle zpátky.

Bere se obojí: objekt `{otisk: den}`, tedy přesně to, co leží v
`lovec/data/portaly-stav.json` pod klíčem `portaly`, i holé pole otisků.
Otisky z Actions a odsud na sebe sedí, změřeno níž, takže se paměť dá
mezi oběma cestami přenášet.

Nečitelné tělo znamená první běh, ne chybu: prázdná paměť jen pustí dál
i to, co už jednou vyšlo.

### Častý běh

Supabase Dashboard, Database, Cron (pg_cron plus pg_net), například
každé 3 hodiny volat adresu výš. Nebo nech běžet Actions a tahle funkce
ať je ruční spouštěč.

## Odpověď

| pole | co v něm je |
| --- | --- |
| `vzniklo` | den běhu, `YYYY-MM-DD` |
| `dotazu` | kolik dotazů šlo na Serper, nejvýš 6 |
| `nalezenoCelkem` | kolik výsledků Serper vrátil dohromady |
| `kandidatu` | kolik z nich prošlo očistou a dedupe |
| `chyby` | spadlé portály, spadlé dávky, zahozené nálezy |
| `prekazky` | na čem by návrh dneska padl u `lovec/overit.js` |
| `otisky` | paměť pro příští běh |
| `navrh` | `{verze, vzniklo, nalezy}` pro `lovec/zapis.js` |

## Tvar výstupu proti tomu, co čeká `lovec/zapis.js`

`zapis.js` čte JSON, pustí na něj `over()` z `lovec/overit.js` a teprve
pak zapíše. Ověřovač stojí na `lovec/schema.json`. Pole po poli, změřeno
spuštěním `node lovec/overit.js` nad návrhem, který funkce doopravdy
vydala:

| pole | co chce schéma | co posílá funkce | projde |
| --- | --- | --- | --- |
| `verze` | konstanta 2 | 2 | ano |
| `vzniklo` | `^\d{4}-\d{2}-\d{2}$` | den běhu | ano |
| `nalezy` | pole, nejvýš 5 | nejvýš 5 | ano |
| `nalezy[].id` | 1 az 64 znaků, `[A-Za-z0-9._:-]` | `p-` a 16 znaků otisku | ano |
| `nalezy[].nadpis` | 3 az 60 znaků | text modelu, meze hlídá funkce sama | ano |
| `nalezy[].veta` | 10 az 160 znaků | text modelu, meze hlídá funkce sama | ano |
| `nalezy[].castka` | celé číslo 25 000 az 2 000 000 | `null` | **ne** |
| `nalezy[].zdroj` | jen `Hlídač státu` | `portaly:<portál>` | **ne** |
| `nalezy[].url` | `^https://www\.hlidacstatu\.cz/` | adresa inzerátu | **ne** |
| `nalezy[].do` | den, nebo `null` | `null` | ano |
| `nalezy[].navrhy` | volitelné | neposílá se | ano |

Tři pole neprojdou a **není to chyba téhle funkce**. `schema.json` zná
jediný zdroj, Hlídač státu, a podle toho má zamčenou částku, jméno zdroje
i doménu odkazu. Portál je druhý zdroj a smlouva na něj zatím napsaná
není. Funkce to neschovává: u každého nálezu spočítá, na čem by dneska
padl, a pošle to v poli `prekazky`. Prázdné `prekazky` znamenají, že se
návrh dá poslat rovnou do `zapis.js`.

Čtvrtou překážku jsme našli měřením a je uklizená. `overit.js:577` má
pravidlo nad rámec schématu: `do` starší než `vzniklo` je chyba ve filtru
a soubor se nemá zapsat. `portaly.js` přitom do `do` plní datum z pole
`date` v odpovědi Serperu, což je datum inzerátu, ne lhůta, a to je skoro
vždycky v minulosti. Do nálezu proto jde `null`: schéma ho povoluje
a nikomu netvrdí, že lhůta uplynula. Kandidát si datum drží dál, ať se
otisky i tvar shodují s `portaly.js`.

Co s tím dál, rozhodne majitel `lovec/schema.json`, ne tahle funkce.
Rozšířit `enum` u `zdroj`, povolit u `url` domény šesti portálů a pustit
u `castka` `null` je jedna změna ve dvou souborech (`schema.json`
a `lovec/posud.js`, kde je `ODKAZ_ZDROJE`). Do té doby je `navrh` odsud
použitelný jako podklad pro člověka, ne jako zápis do `nalezy.json`.

Do `nalezy.json` funkce nezapisuje tak jako tak. To zůstává na Actions,
kde má zápis vlastní proces bez klíče k modelu (viz `lovec.yml`).

## Jak se to měřilo

Deno na stroji nebylo, stáhlo se 2.9.5 a pustilo se:

```
deno check index.ts     # 0 chyb
deno lint index.ts      # 0 nálezů
```

Nad živou funkcí se pustil běh nasucho s podstrčeným `fetch`: klíče
vymyšlené, síť nikam nešla. Šest dotazů na Serper, pět výsledků, z toho
1 zahozený (bez `https` a moc krátká adresa) a 1 na dedupe, zbyli
3 kandidáti, 2 dotazy na model, 1 nález. Druhý běh se stejnou pamětí
vrátil 0 kandidátů, takže dedupe mezi běhy drží. Běh bez klíče vrátil
200, `preskoceno` a prázdný návrh, který `overit.js` schválil.

Zámky na text od modelu se měřily zvlášť. Model dostal příležitost
vrátit vymyšlené id, nadpis s dlouhou pomlčkou a větu o 200 znacích:
všechny tři spadly do `chyby` a do návrhu se nedostaly, čtvrtý, čistý,
prošel.

Shoda otisků s `portaly.js` se měřila tak, že se týž pár adresy
a titulky pustil oběma cestami. Node `portaly.otisk()` i funkce vrátily
`8b9fe697eac04cfd...`, `25e6f7119689d485...` a `6b3099c55069f3b5...`,
tedy tytéž tři hodnoty.

## Pravidla Lovce platí i tady

Prázdno je úspěch, surová data se nevracejí, do appky jdou jen ověřené
nálezy, jeden klíč na běh. Model vrací verdikt, ne pravdu: posudek je
podklad pro člověka, ne zápis do dat.
