# Prime Agent v Lovci

Lovec už nemluví s modelem sám. Veškeré uvažování i veškeré hledání dělá
Prime Agent, CLI verze 0.7.1, nainstalované globálně. Tenhle dokument je
o tom, co to znamená v provozu a co je potřeba nastavit.

Návrh Lovce je v `docs/09-agent.md`, provozní příručka v `lovec/README.md`.
Tenhle soubor je nadřazený oběma všude tam, kde se mluví o volání modelu.

---

## Co je Prime Agent a proč zrovna on

Prime Agent je kódovací agent s vlastním IPythonem, shellem, skilly
a relacemi. Spustí se i bezhlavě, tedy `-p --mode json`, a pak z něj leze
proud událostí ve tvaru JSON, řádek po řádku.

Přepnutí je zadání uživatele: **veškerá práce s modelem a veškeré hledání
má jít přes Prime Agenta, ne přes ruční volání API.** Dva praktické důvody,
které to podpírají:

1. Přihlášení je jedno pro všechno. Klíč, předplatné i volba poskytovatele
   se řeší na jednom místě, ne v každém skriptu zvlášť.
2. Hledání na webu je hotové. Skill `websearch` je součást balíku, takže
   Lovec nemusí psát vlastního klienta k vyhledávači.

Za to se platí jednou konkrétní ztrátou, viz oddíl "Co se přechodem
ztratilo". Je poctivé ji vidět dřív, než se něco rozbije.

---

## Co přesně se změnilo

**Jedno místo mluví s modelem: `lovec/mozek.js`.** Nahrazuje `volejModel()`,
který dřív seděl v `posud.js` a posílal syrový POST na API. Rozhraní zůstalo
skoro stejné, takže volající se skoro nezměnili:

```js
const { volej } = require('./mozek');

const odpoved = await volej({
  system,      // systémový prompt, nahradí ten výchozí celý
  uziv,        // zpráva, tedy cizí text po over()
  schema,      // tvar odpovědi, viz níž
  model,       // třeba claude-opus-5
  usili,       // off, minimal, low, medium, high, xhigh, max
  nastroje,    // jmenovitý seznam, chybí-li, jede se s --no-tools
  cekaniMs,
});
```

`volej()` vrací hotový objekt, který prošel schématem, nebo vyhodí chybu.
Nic mezi tím.

Uvnitř se spouští podproces, ne knihovna. Lovec nemá `package.json` ani
jednu závislost a Prime Agent je CLI. Hranice procesu je tu navíc k užitku:
model běží vedle procesu, který drží data a rozhoduje o zápisu, ne v něm.

Kdo dnes volá mozek:

| Krok | Soubor | Model | Úsilí | Nástroje |
| --- | --- | --- | --- | --- |
| Protřídění | `posud.js` | Haiku | výchozí | žádné |
| Posudek | `posud.js` | Opus | high | žádné |
| Briefing | `brief.js` | Opus | low | jmenovitý seznam, hledání |
| Návrhy oslovení | `pisar.js` | Opus | medium | žádné |

Briefing je nový krok. Ke každému nálezu sežene pár veřejných fakt
o organizaci, která zakázku vypsala, a uloží je do `lovec/data/brief.json`.
Bez něj má Pisař jen nadpis, větu, částku a lhůtu, a z toho se konkrétní
text napsat nedá.

Nové proměnné prostředí, všechny volitelné:

| Proměnná | K čemu |
| --- | --- |
| `PRIME_AGENT_BIN` | jiná binárka než `prime-agent`, používá běh nasucho |
| `PRIME_PROVIDER` | jiný poskytovatel než `anthropic` |
| `PRIME_MODEL` | model, když ho volající neurčí |

---

## Jak se přihlásit

Vedou tam dvě cesty a stačí jedna.

**V CI není co dělat.** `ANTHROPIC_API_KEY` je už uložený jako tajemství
repozitáře a workflow ho posílá do prostředí kroku. Prime Agent čte tu samou
proměnnou, jakou četlo staré volání API, takže přechod na téhle straně
nevyžaduje ani řádek.

**Lokálně se dá přihlásit přes `/login`.** Spusť `prime-agent`, v relaci
napiš `/login` a vyber poskytovatele. Nabízí se dvě věci:

- vložit klíč z konzole, tedy to samé, co je v CI,
- přihlásit se předplatným Claude Pro nebo Max.

Přihlášení se uloží do `~/.prime/agent/auth.json` a obnovuje se samo.

**Pozor na dvě věci.**

Předplatné v cizím nástroji se chová jinak, než člověk čeká. Použití
z aplikace třetí strany, a Lovec i Prime Agent jsou třetí strana, čerpá
z **extra usage** a **účtuje se po tokenech, ne proti limitům předplatného.**
Kdo si to plete, čeká paušál a dostane fakturu.

Pořadí zdrojů přihlášení je: `--api-key`, potom `auth.json`, teprve potom
proměnná prostředí. Kdo se jednou přihlásil přes `/login`, jede na tom, i když
má vedle nastavený `ANTHROPIC_API_KEY`. Na stole to obvykle nevadí, při hledání
příčiny divné faktury to vadí hodně.

Když klíč chybí úplně, `mozek.js` to pozná a hlásí to jednou větou, ať už to
Prime Agent oznámí na chybovém výstupu, nebo jako událost s kódem nula.

---

## Hledání

Hledá vestavěný skill `websearch`, který jde přes službu **Serper**. Klíč
se jmenuje `SERPER_API_KEY` a dá se pořídit zdarma na
[serper.dev](https://serper.dev). Do CI patří jako další tajemství
repozitáře, vedle `ANTHROPIC_API_KEY`.

**Bez klíče běží všechno ostatní dál.** Skill vrátí srozumitelnou hlášku
o tom, že hledání není nastavené. Briefing to pozná, napíše jednu větu do
logu, skončí kódem nula a řetěz pokračuje bez `brief.json`. Sběr, posudek,
Pisař, ověření i zápis fungují úplně stejně jako dosud. Briefing je
vylepšení, ne podmínka běhu, a tak je i napsaný.

Klíč se navíc kontroluje dřív, než se zaplatí první dotaz, takže hláška
o něm je jedna, ne pět.

**Past, do které briefing spadl a je z ní ponaučení.** `websearch` je skill,
ne nástroj. Skill je Python a spouští se vestavěným IPythonem, a dokumentace
Prime Agenta říká jednou větou, co vestavěné je: "Built-in tools: `ipython`."
Nic jiného. V `brief.js` proto chvíli stálo `NASTROJE = ['websearch']`, což
Prime Agent mlčky přeskočil, takže briefing běžel bez hledání a tvářil se,
že hledá. Nespadlo to, jen to nic nedělalo, a to je horší než chyba.

Opravené je to na dvou místech naráz. `brief.js` si říká o `ipython`,
a `mozek.js` má seznam povolených jmen a na neznámé jméno vyhodí chybu.
Tichý běh bez nástroje, o který si někdo řekl, tím přestal být možný.

---

## Bezpečnost

**Tohle je nejdůležitější oddíl celého dokumentu.**

Prime Agent není klient k API. Je to kódovací agent: umí spustit Python
v IPythonu, umí sáhnout na soubory a umí spustit příkaz. Pustit takový
nástroj na cizí neověřený text znamená dát autorovi toho textu do ruky
stroj, na kterém běží.

Proto platí jedno pravidlo a jedna výjimka.

**Pravidlo: kdo čte cizí text, běží s `--no-tools`.** To je výchozí stav
v `mozek.js`. Nástroje se nezapínají tím, že se odebere zákaz, ale tím, že
si volající řekne o jmenovitý seznam, a ten se kontroluje proti seznamu
povolených. Neznámé jméno skončí chybou, ne tichým během bez nástroje.

Ke stejnému pravidlu patří dvě věci, které `mozek.js` dělá potomkovi
navíc, a obě jsou tu kvůli briefingu. Prostředí se skládá ze seznamu
povolených proměnných, ne z `process.env`: na runneru jinak leží
`ACTIONS_RUNTIME_TOKEN`, `GITHUB_TOKEN` a cesty `GITHUB_ENV` a
`GITHUB_PATH`, kterými se dá podstrčit další krok běhu. A pracovní
adresář je pokaždé nový a prázdný, aby kernel neseděl v repozitáři.
Klíč `SERPER_API_KEY` navíc dostane jen běh, který opravdu hledá.

Do stejné kategorie patří i to, co `mozek.js` posílá vždycky:
`--no-session`, `--no-context-files`, `--no-extensions`,
`--no-prompt-templates`. Běh v CI má být stejný jako běh na stole a nemá si
přinést nic, co zrovna leží v pracovním adresáři. Agent, který si cestou
načte `CLAUDE.md` z repozitáře, není agent, jehož chování se dá popsat
v dokumentaci.

**Výjimka: briefing.** Jediný krok, který nástroje má, protože bez hledání
by neměl kde brát fakta. A právě proto je to **vlastní krok a vlastní
proces**, ne kus posudku:

- **Nemá právo zápisu do repozitáře.** V CI patří do práce s `contents: read`.
- **Nemá u sebe surová data.** Stahuje jen návrh, který prošel `overit.js`,
  takže kontaktní osoby zakázek ani celý cizí text u sebe nemá.
- **Nemá token k Hlídači.**
- **Výstup ověřuje druhý zámek.** Fakt od modelu prochází stejnou baterií
  jako věta nálezu, tedy `over()`, a k tomu pravidly, která se týkají jen
  fakt: doména místo odkazu, žádná role člověka, žádný pokyn, nic o zakázce
  a nic o Davidovi. Co neprojde, se zahodí. Když nezbude nic, nález prostě
  brief nemá a to je v pořádku.

Proč ten rozdíl mezi krokem s nástroji a bez nich stojí za vlastní proces:
krok bez nástrojů může selhat nejhůř tak, že napíše nesmysl, a nesmysl
zastaví ověření. Krok s nástroji může selhat tak, že něco **udělá**. Tyhle
dvě selhání se nesmí potkat v jednom procesu, protože pak už se nedá říct,
co všechno mohl otrávený text způsobit. Rozdělení není opatrnost navíc, je
to jediná věc, díky které se dá o následcích vůbec uvažovat.

Tři menší věci, které drží `mozek.js` a nemají se rozbít:

1. **Spouští se polem argumentů a bez shellu.** Kdyby se text skládal do
   řetězce pro shell, stačilo by do popisu zakázky napsat středník.
2. **Klíč jde jen v prostředí potomka, nikdy do `argv`.** `argv` je na Linuxu
   čitelné z `/proc` pro každého na stroji, prostředí procesu ne.
3. **Do opravné zprávy se nevrací text od modelu**, jen cesty a názvy chyb.
   Kdyby se jeho text vracel zpátky do promptu, byla by to pohodlná cesta,
   jak si přes dvě kola protlačit vlastní pokyn.

Pět zámků Lovce z `lovec/README.md` platí beze změny. Tenhle oddíl je nad
nimi, ne místo nich.

---

## Co se přechodem ztratilo

**API umělo vynutit JSON Schema na výstupu. Prime Agent to neumí.**

Dřív se do těla dotazu poslalo `output_config.format.type: "json_schema"`
a odpověď buď odpovídala schématu, nebo dotaz vůbec neprošel. Byla to záruka
na straně poskytovatele.

Teď je to prosba. Schéma se modelu pošle v promptu, s pokynem odpovědět
jedním blokem `json` a ničím jiným, a tvar si **vynucuje a ověřuje
`mozek.js` sám**:

1. Z odpovědi vyjme objekt JSON. Zkouší blok se jménem `json`, pak vyvážený
   objekt v textu, a to u několika kandidátů, protože model občas napíše
   větu se složenou závorkou dřív, než začne odpovídat.
2. Ověří ho funkcí `podleSchematu()` z `overit.js`, tedy tou samou, kterou
   se měří hotový soubor.
3. Když tvar nesedí, zopakuje dotaz s výčtem chyb. Celkem tři tvarové
   pokusy: první dotaz a dvě opravy.
4. Když se to nepovede ani napotřetí, vyhodí chybu. Volající dostane platný
   objekt, nebo výjimku, nikdy půlku.

**Je to skutečná ztráta záruky, ne kosmetika.** Co z ní plyne:

- Občas se zaplatí dvakrát nebo třikrát za jednu odpověď. V logu je to
  vidět jako hláška "odpověď neprošla tvarem".
- Neúplný JSON, tedy useknutá odpověď, se pozná až podle toho, že se
  nerozparsuje. `maxTokens` se nikam nepředává, protože Prime Agent strop
  na délku odpovědi mimo autonomní režim nenabízí.
- Kdyby model začal odpovídat úplně jinak, řetěz se zastaví, ale zastaví se
  až tady, ne u poskytovatele.

Co se naopak nezměnilo: ověření hotového souboru proti `lovec/schema.json`.
Ten zámek je pořád na svém místě a je pořád poslední. Výstup modelu se
ověřuje stejně přísně jako vstup, jinak se nezapisuje nic.

---

## Cena a kadence

Kadence se nemění: **jednou týdně, ne denně.** Skutečné problémy firem
nevznikají přes noc a denní běh vyrobí stejné nálezy dokola za šestkrát
vyšší cenu.

Řády podle `docs/09-agent.md` a `lovec/README.md`, tedy odhad, ne účet:

| Položka | Odhad na běh |
| --- | --- |
| Protřídění, Haiku | asi 1 Kč |
| Posudek deseti kandidátů, Opus | asi 2 Kč |
| Briefing, Opus s hledáním | asi 1 Kč za nález, většina týdnů 0 Kč |
| Návrhy oslovení, Opus | asi 1 Kč za nález, většina týdnů 0 Kč |
| Zdroje dat, Actions | 0 Kč |

Měsíčně to zůstává v řádu desetikorun, ročně v řádu stokorun, stejně jako
před přechodem. Briefing přidá nejvýš pět dotazů týdně a Serper má štědrou
bezplatnou hladinu.

Dvě věci cenu proti starému stavu **zvedají** a je poctivé je pojmenovat:
opravné pokusy (odpověď, která neprojde tvarem, se platí a zahodí) a keš
promptu, kterou přes CLI nejde nastavit. U Haiku se stejně skoro nechytala,
viz `lovec/README.md`, oddíl "Po prvním ostrém běhu".

Jedna zakázka za 25 000 Kč pořád zaplatí desítky let provozu. Cena není
důvod, proč tady přemýšlet nad optimalizací.

---

## Když to nefunguje

| Hláška v logu | Co s tím |
| --- | --- |
| `prime-agent nejde spustit, binárka ... není v PATH` | nainstalovat Prime Agenta, nebo nastavit `PRIME_AGENT_BIN` |
| `prime-agent nemá přístup k modelu` | chybí `ANTHROPIC_API_KEY`, nebo je potřeba `/login` |
| `odpověď neprošla tvarem` | samo se opraví, dvakrát. Když se to opakuje pořád, je špatně prompt nebo schéma |
| `model nevrátil platný tvar ani po 3 pokusech` | běh se zastavil schválně, nic se nezapsalo |
| `prime-agent nestihl odpovědět do ... ms` | lhůta je u každého volajícího, briefing má nejdelší |
| `jeden argument má ... znaků a nevejde se do argv` | prompt je moc dlouhý, rozdělit dávku |
| `briefing přeskočen, chybí SERPER_API_KEY` | není chyba, jen chybí vylepšení |

Běh nasucho (`node lovec/nasucho.js`) nepotřebuje síť, klíč ani účet. Model
se podstrkuje zvenčí, buď jako funkce místo `volej()`, nebo falešnou binárkou
přes `PRIME_AGENT_BIN`. Druhá cesta je poctivější, protože projede i čtení
událostí a hlídání tvaru, tedy přesně to, co na přechodu přibylo.
