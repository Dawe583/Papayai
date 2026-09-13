# Automatizace: backend zrcadla a jeho cteni v appce

STAV VETVE (doplneno za behu): rozhodnuti se zmenila. Plati jedna
databaze (Papaiyai, tabulky li_* z migraci 0015 az 0017), zadne role
(jen je_nas()), zadny e-mail kanal, frontend zustava vzhledove stejny
a pribyvaji jen tlacitka. Zrcadlo agregatu z oddilu "Beh" nize zustava
jako nouzova cesta pro cteni, dokud se migrace 0015 az 0017 nespusti;
prehled Automation umi cist snimek i zive pocty. Sklad sync pripravuje
F2 (VERZE 18, SLOUPCE_NAHORU), zapojeni do KOLEKCE_NAHORU prijde az po
spusteni SQL. F3 pridava mistni praci a tlacitka do 96-lautomation.js
a obrazovek 38 az 41. F4 pridava tydenni lov (lihunt/), prepinace
autonomie do li_settings (migrace 0018) a bok Autopilot do prehledu.
F5 pridava pomocnika (pomocnik/, claim RPC v migraci 0019): smycka,
rozpocet, pravidlo 20 cistych, oprava stavu, heartbeat. Zive klikani
se dokonci na domacim stroji podle portovaci mapy v prohlizec.js.
Rucni brana: fronta rozlisuje navrh (kontrola + klik Odeslat) a pending
(bere pomocnik), migrace 0021; podpis si nastavi kazdy u sve schranky;
ucty se pri prevzeti deli podle zateze; autopilot zatim vypnuty.

Vetev `automatizace-linkedin`. Zrcadlo LinkedIn pipeline do vlastni
databaze a cteni jeho snimku v prehledu Automation. Nic se nepushuje
do mainu bez Davidova pokynu.

## Proc to je takhle a ne jinak

Plny rozbor drzi `docs/36-leadautomatizace.md`. Zkracene:

1. **Robot zustava tam, kde je.** Odesilaci pipeline beha v projektu
   LAutomation na Maxovu odpovednost. Do `dsakapp` se nestehuje: nase
   pravidla to zakazuji (`docs/09-agent.md`, cervene pasmo: cokoli za
   prihlasenim, cokoli s anti-bot ochranou, LinkedIn), bezec Actions ma
   adresu datoveho centra a prihlaseni do cizi socialni site v tajemstvi
   repozitare, do ktereho pise agent, je kombinace, kterou nechceme.
2. **Appka je jeden staticky soubor bez serveru.** Neni v nem proces,
   ktery by bezel se zavrenou kartou, neni kam schovat klic a od vlny 13
   nedrzi data na disku. Automatizace, ktera beha jen s otevrenou appkou,
   neni automatizace, je to tlacitko. Prohlizec na cizi domenu stejne
   nedosahne (CORS).
3. **Papayai do cizi pipeline nezapisuje.** Ani schvaleni openeru, ani
   spusteni davky. Prehled je jen pro cteni, odesilani zustava v jejich
   `/app` (`docs/28-main-dodelani.md`, oddil 2).
4. **Zrcadlo nese jen cisla.** Zadna jmena lidi, zadne e-maily, zadne
   adresy profilu, zadne nazvy firem (`docs/09-agent.md`, zlute pasmo).
   Kdo chce videt jmena, otevre si jejich `/app`, kde ta data patri.

Co z toho plyne pro obrazovky: prehled Automation umi cisla i ze
snimku, takze stoji i bez pripojeni k cizimu projektu. Seznamy
v Leads a Replies zustavaji zive: ze snimku s agregaty se seznam
nakreslit neda a nakreslit ho z nej by znamenalo zpracovavat osobni
udaje cizich lidi. Odesilat se chodi do jejich `/app`.

## Co je v teto slozce

| Soubor | Co to je |
| --- | --- |
| `schema.json` | Smlouva o tvaru snimku. Jedna definice, ne dve. |
| `overit.js` | Overeni navrhu proti smlouve. `node automatizace/overit.js` |
| `sber.js` | Krok 1: precte cizi REST a slozi navrh do `data/`. Cte jen pocty. |
| `zapis.js` | Krok 3: overi navrh a zapise ho do `automation_snimek`. |
| `nasucho.js` | Zkouska retezu bez site a bez tajemstvi. `node automatizace/nasucho.js` |
| `vzorek/navrh.json` | Strukturalni vzorek: nuly a tvar, zadna jmena. |
| `data/` | Mezikrok mezi pracemi, do repozitare nepatri (`.gitignore`). |

## Databaze

Migrace `supabase/migrations/0014_automation_snimek.sql`: tabulka
`public.automation_snimek` (`id`, `vzniklo`, `snimek`), index na
`vzniklo desc`, RLS na cteni pres `public.je_nas()`, zadna politika na
zapis. Spousti ji David v SQL Editoru, DDL chce osobni token, ktery
agent nema a mit nema. Zkouska po spusteni je na konci migrace.

Tvar snimku (navrh, ne hotova smlouva bez Maxova slova):

```
{
  "verze": 1,
  "vzniklo": "2026-09-09",
  "fronta":   { "celkem": 137, "podleStavu": { "NEW": 61 } },
  "dnes":     { "den": "2026-09-09", "pozvanky": 12, "stropPozvanky": 15,
                "zpravy": 8, "stropZpravy": 30 },
  "schranky": [ { "klic": "prvni", "dnes": 9, "strop": 45,
                  "chyby7d": 0, "posledniChyba": null } ],
  "kOku":     { "ceka": 4, "koncepty": 6 },
  "ulohy":    { "ceka": 3 }
}
```

Cisla vyse jsou tvar, ne mereni: skutecna cisla prijdou prvnim behem.

## Tajemstvi

Do dokumentace patri jmeno tajemstvi, nikdy jeho hodnota.

| Jmeno | Karta | Povinne | Co zapne |
| --- | --- | --- | --- |
| `LAUTOMATION_URL` | Secrets | ano pro sber | Adresa ciziho Supabase projektu. |
| `LAUTOMATION_KEY` | Secrets | ano pro sber | Jeho anon klic jen ke cteni. |
| `AUTOMATION_SUPABASE_URL` | Secrets | ano pro zapis | Adresa naseho Supabase projektu. |
| `AUTOMATION_SUPABASE_KLIC` | Secrets | ano pro zapis | Nas tajny klic. Jen prostredi behu, nikdy repozitar. |

Bez tajemstvi se sber ani zapis na sit nesahnou a skonci nulou.
Nasucho zadne tajemstvi nema a nepotrebuje.

## Beh

Workflow `.github/workflows/automatizace.yml`: tri prace, tri ruzna
opravneni, stejny postup jako u Lovce a u Tymu.

| Prace | Co dela | Co drzi | Pravo zapisu |
| --- | --- | --- | --- |
| `sber` | precte cizi REST, slozi navrh | `LAUTOMATION_*` | nema |
| `nasucho` | projede retez na ulozenem vzorku | nic | nema |
| `zapis` | overi navrh a zapise snimek do nasi DB | `AUTOMATION_*` | jen cteni, do repozitare se necommituje nic |

Mezi pracemi se predava jen soubor pres artefakt a posledni prace ho
pusti do databaze, teprve kdyz projde schematem. Proces, ktery cte cizi
data, neni proces, ktery zapisuje do nasi databaze.

Rozvrh je vypnuty a zapne ho David, az uvidi, ze radky pribyvaji.
Beh po push neni a nebude: snimek za hodinu se za hodinu nemeni a kazdy
beh by jinak vyrabel hluk bez obsahu. Rucni beh je `workflow_dispatch`.

## Appka

Prehled Automation (`preview/screens/42-automation.html`, inline skript)
umi treti zdroj: zive, ze snimku, nepripojeno. Kdyz v Settings neni
vyplnene pripojeni k cizimu projektu, sahne si pro posledni snimek do
vlastni tabulky pres `Etalon.ucet` a nakresli z nej ctyri cisla. Vedle
vety o dnesku stoji stari snimku, aby stary snimek nevypadal jako
cerstvy. Snimek starsi sedmi dni se zahodi, stejne jako u tymu
(`TYM_STARI` v `preview/app.js`). Ctou se pocty, ne radky. Ctyri moduly
v `96-lautomation.js` zustavaji zive: jmena patri do jejich `/app`.

## Co se delat nebude

Obrazovka na spousteni davky a schvalovani openeru. Oboji je zapis do
cizi pipeline. Kdyby to David chtel, neni to uprava modulu: je to
rozhodnuti, ktere meni, za co Papayai odpovida.

## Poradi

1. Migraci 0014 spusti David (DDL potrebuje osobni token).
2. Doplni se ctyri tajemstvi a pusti se workflow rucne.
3. Kdyz radky pribyvaji, zapne David rozvrh.
4. Pate pravidlo v `97-pravidla.js` ("automatizace stoji") az po zrcadle:
   jeho vstupem je historie snimku, ktera dnes neexistuje.
5. Rozhodnuti o Leads a Replies: zustavaji seznamy, nebo se z nich
   stanou cisla. Vymena "vidim jmena v Papayai" za "Papayai
   nezpracovava osobni udaje cizich lidi". Rozhoduje David, ne agent.

## Otevrene otazky

1. Ci je ten Supabase projekt LAutomation a kdo ho plati.
2. Posila pipeline i e-maily, nebo jen LinkedIn. Kdyz e-maily, je ve hre
   zakon 480/2004 Sb. a oddil "Cold e-mail: nikdy" z `docs/09-agent.md`.
3. Vi Max, co je v `accounts`. Jestli tam lezi prihlaseni do LinkedInu,
   mela by ta tabulka mit vlastni RLS, ktera ji anon roli neukaze vubec.
4. Jaka je kadence robota. Hodina v teto slozce je odhad, ne zjisteni.
5. Ma appka nekdy umet spustit davku. Dnes to zakazuje oddil 2
   v `docs/28-main-dodelani.md`.
