/* Lovec, mozek.

   Jediné místo v Lovci, které mluví s modelem. Nahrazuje volejModel()
   z posud.js: místo syrového POSTu na API spouští Prime Agenta jako
   podproces a čte jeho JSON události ze stdout.

   Použití:  const { volej } = require('./mozek');
             const odpoved = await volej({ system, uziv, schema, model,
                                           usili, maxTokens, cekaniMs });

   Vrací hotový objekt, který prošel schématem, nebo vyhodí chybu. Nic mezi
   tím: půlka odpovědi je pro zbytek řetězu k ničemu.

   Proč podproces a ne knihovna. Lovec nemá package.json ani jednu závislost
   (viz spolecne.js) a Prime Agent je nainstalovaný globálně jako CLI. Hranice
   procesu je tady navíc k užitku: model běží vedle, ne uvnitř procesu, který
   drží data a rozhoduje o zápisu.

   Bezpečnost. Tenhle soubor dostává do rukou cizí text, který už prošel
   over(), a musí ho podat modelu, aniž by se z něj stal příkaz. Drží proto tři
   věci:

   1. Spouští se polem argumentů a bez shellu. Kdyby se text skládal do řetězce
      pro shell, stačilo by do popisu zakázky napsat středník. Pole argumentů
      žádnou takovou cestu nemá, protože se nikde neparsuje.
   2. Klíč k modelu jde jen v prostředí potomka, nikdy do argv. Argv je na
      Linuxu čitelné z /proc pro každého na stroji, prostředí procesu ne.
      A jde jen jeden klíč, ten zvoleného poskytovatele: kdo jede na
      OpenRouteru, nemá v procesu co dělat s anthropickým klíčem.
   3. Nástroje jsou ve výchozím stavu vypnuté, tedy --no-tools. Prime Agent umí
      spouštět Python v IPythonu a skill websearch přes něj taky běží. Pustit
      nástroje na cizí text znamená dát autorovi toho textu kernel. Kdo je
      potřebuje, řekne si o jmenovitý seznam a dostane přesně ten.

   Tvar odpovědi. Prime Agent neumí vynutit JSON Schema na výstupu, na rozdíl
   od API, které Lovec volal dosud. Schéma se proto posílá modelu v promptu
   a ověřuje se tady, tou samou funkcí, kterou má overit.js. Když tvar nesedí,
   dotaz se zopakuje s výčtem chyb, nejvýš dvakrát. Volající tak dostane buď
   platný objekt, nebo výjimku, stejně jako od volejModel(). */

'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { podleSchematu } = require('./overit');
const { SOUBORY } = require('./spolecne');

/* Záměrně přes proměnnou prostředí: nasucho.js sem podstrčí falešnou binárku
   a projede celý řetěz bez sítě, klíče a účtu. */
const VYCHOZI_BINARKA = 'prime-agent';

/* Tolik pokusů měl volejModel() a tolik jich má i tohle. Prodleva roste,
   protože důvod k opakování bývá přetížení na druhé straně. */
const POKUSY = 3;
const PRODLEVA_MS = 5000;

/* Odmítnutí kvůli limitu dotazů, tedy HTTP 429. U placeného klíče je to
   výjimka, u modelů zdarma na OpenRouteru je to běžný provozní stav a bez
   vlastní obsluhy by shodilo celý běh.

   Proč jiná čísla než POKUSY a PRODLEVA_MS: běžné opakování čeká 5 a 10
   sekund, celkem 15, a to je pod nejkratším oknem, ve kterém se limit
   uvolňuje. Bezplatná hladina OpenRouteru má strop na minutu (dnes 20
   dotazů za minutu) a druhý na den. Minutový se otevře do 60 sekund, denní
   se do konce běhu neotevře vůbec. Tahle dvě čísla proto pokrývají přesně
   to první: dva pokusy navíc po 20 sekundách přidají k základním 15 dalších
   40, tedy 55 sekund čekání, což minutové okno přeleze. Delší čekání by jen
   platilo časem za limit, který se stejně neuvolní, a strop práce v Actions
   je 30 minut. */
const LIMIT_DOTAZU = /\b429\b|rate[ _-]?limit|too many requests|quota exceeded/i;
const POKUSY_LIMIT = 5;
const PRODLEVA_LIMIT_MS = 20000;

/* Kolikrát se smí dotaz zopakovat s opravnou zprávou. Tři tvarové pokusy
   celkem: první dotaz a dvě opravy. */
const OPRAVY = 2;

const USILI_POVOLENE = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

/* Nástroje, o které se smí požádat. Dokumentace Prime Agenta to říká
   jednou větou: "Built-in tools: ipython." Nic jiného vestavěné není
   a skill, včetně websearch, se spouští uvnitř téhle jedné věci.
   Zapnout nástroje tedy znamená dát agentovi python kernel, tedy
   spouštění kódu. U briefingu, který čte živý cizí web, je to ta
   nejcitlivější kombinace v celém Lovci, a proto k ní patří i osekané
   prostředí a prázdný pracovní adresář níž. */
const NASTROJE_POVOLENE = ['ipython'];

/* ----------------------------------------------------------------
   Poskytovatel, model, klíč.
   ---------------------------------------------------------------- */

/* Poskytovatelé, které Lovec zná jménem, a proměnná, ve které má každý
   z nich klíč. Jména proměnných jsou opsaná z dokumentace Prime Agenta
   (docs/providers.md v jeho balíku) a tahle tabulka je jediné místo
   v Lovci, kde se opisují.

   Tabulka dělá dvě věci naráz. Pouští klíč potomkovi, viz prostredi(),
   a jmenuje ho v hlášce, když chybí. Bez ní radí Lovec ANTHROPIC_API_KEY
   i tomu, kdo jede na OpenRouteru, a ten ho pak hledá marně. Přidat
   dalšího poskytovatele znamená přidat sem jeden řádek, nic jiného. */
const KLICE_POSKYTOVATELU = {
  anthropic: 'ANTHROPIC_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  openai: 'OPENAI_API_KEY',
  google: 'GEMINI_API_KEY',
  'prime-inference': 'PRIME_API_KEY',
};

/* Výchozí je pořád Anthropic, aby běh bez nastavení dopadl jako dosud.
   Kdo chce jinam, řekne si o to proměnnou, ne změnou kódu. */
const VYCHOZI_POSKYTOVATEL = 'anthropic';

/** Zvolený poskytovatel. Malá písmena a bez mezer okolo: jméno se
    porovnává s tabulkou výš a jde do argumentu pro Prime Agenta.
    Neznámé jméno se nezakazuje, Prime Agent umí i vlastní poskytovatele
    z models.json a Lovec jim nemá stát v cestě. */
function poskytovatel() {
  const jmeno = String(process.env.PRIME_PROVIDER || '').trim().toLowerCase();
  return jmeno || VYCHOZI_POSKYTOVATEL;
}

/** Je klíč zvoleného poskytovatele v prostředí? Pro volající, kteří se
    ptají dřív, než zaplatí první dotaz.

    Odpověď "ne" neznamená, že model nepojede: přihlášení může ležet
    v ~/.prime/agent/auth.json, o kterém odsud nevíme. Znamená jen, že
    v prostředí klíč není, a to je to, na co se ptá běh v CI. */
function maKlic() {
  const klic = KLICE_POSKYTOVATELU[poskytovatel()];
  return !!klic && typeof process.env[klic] === 'string' && process.env[klic] !== '';
}

/* Proměnné prostředí, které potomek dostane. Je to seznam povolených,
   ne zakázaných, a je to schválně: na runneru GitHub Actions leží
   v prostředí ACTIONS_RUNTIME_TOKEN, GITHUB_TOKEN a cesty GITHUB_ENV
   a GITHUB_PATH, kterými se dá runneru podstrčit další krok. Lokálně
   je tam celý Davidův shell. Předat potomkovi process.env znamená dát
   tohle všechno procesu, který si při zapnutých nástrojích umí spustit
   kód podle textu z cizí stránky. Seznam zakázaných by se musel
   doplňovat s každou novou proměnnou, seznam povolených ne.

   Klíč k modelu v tomhle seznamu schválně není. Přidává se až v
   prostredi(), a jen jeden: ten, který patří zvolenému poskytovateli. */
const PROMENNE_VZDY = [
  'PATH', 'HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'TZ',
  // Volba poskytovatele a modelu. Prefix níž je pustí taky, ale vypsané
  // jsou tu proto, aby bylo z jednoho místa vidět, čím se běh řídí.
  'PRIME_PROVIDER', 'PRIME_MODEL', 'PRIME_MODEL_MAPA',
  // Odchozí spojení přes proxy a vlastní certifikáty.
  'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY',
  'https_proxy', 'http_proxy', 'no_proxy',
  'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE',
];

/* Klíč k hledání jde jen tam, kde se opravdu hledá. Posudek ani Pisař
   ho k ničemu nepotřebují a co proces nemá, to nemůže vynést. */
const PROMENNE_S_NASTROJI = ['SERPER_API_KEY'];

/* Celá jmenná oblast PRIME_ projde. Je to jméno, které si drží Prime Agent
   sám (PRIME_PROVIDER, PRIME_MODEL, PRIME_AGENT_BIN a jeho volby) a pod
   kterým si nasucho.js konfiguruje podstrčenou binárku. Vypsat je po jednom
   by znamenalo, že každá nová volba Prime Agenta tiše přestane fungovat,
   a hledalo by se to zle. */
const PROMENNE_PREFIX = /^PRIME_/;

/* Prefix pouští volby, ne klíče. Jinak by tudy zadními vrátky prošel
   PRIME_API_KEY i tehdy, když se jede na OpenRouteru, a pravidlo
   "jeden běh, jeden klíč" by neplatilo. Kdo přidá PRIME_NECO_TOKEN,
   narazí na totéž a je to tak správně. */
const PROMENNE_PREFIX_NE = /_(API_)?KEY$|_TOKEN$/;

/** Sestaví prostředí potomka ze seznamu povolených. Klíč k modelu jde
    jen jeden, ten zvoleného poskytovatele: co proces nemá, to nemůže
    vynést, a při běhu na OpenRouteru nemá anthropický klíč co dělat
    v procesu, který si při zapnutých nástrojích umí spustit kód. */
function prostredi(sNastroji) {
  const klic = KLICE_POSKYTOVATELU[poskytovatel()];
  const jmena = PROMENNE_VZDY
    .concat(klic ? [klic] : [])
    .concat(sNastroji ? PROMENNE_S_NASTROJI : []);

  const ven = {};
  for (const jm of jmena) {
    if (typeof process.env[jm] === 'string') ven[jm] = process.env[jm];
  }
  for (const jm of Object.keys(process.env)) {
    if (!PROMENNE_PREFIX.test(jm) || PROMENNE_PREFIX_NE.test(jm)) continue;
    if (typeof process.env[jm] === 'string') ven[jm] = process.env[jm];
  }
  return ven;
}

/* Překlad jmen modelů. Volající v posud.js, brief.js a pisar.js si říkají
   o model jménem, jak ho zná Anthropic, tedy claude-opus-5. Na OpenRouteru
   se ten samý model jmenuje anthropic/claude-opus-4.1 a jméno z Anthropicu
   by poskytovatel odmítl. Přepsat kvůli tomu volající by znamenalo, že se
   volba poskytovatele rozleze po celém Lovci, a přitom je to nastavení
   běhu, ne vlastnost kroku.

   Mapa se proto podstrkuje prostředím, ve tvaru puvodni=novy,dalsi=novy2.
   Tvar je opsaný z Prime Agenta, který totéž dělá s proměnnou
   AZURE_OPENAI_DEPLOYMENT_NAME_MAP. Když mapa není, nepřekládá se nic
   a chování je stejné jako dosud. */
function mapaModelu() {
  const text = String(process.env.PRIME_MODEL_MAPA || '').trim();
  if (!text) return null;

  // Bez prototypu schválně: jméno modelu je klíč do objektu a "constructor"
  // je taky jméno. Prázdný objekt bez prototypu žádné takové překvapení nemá.
  const mapa = Object.create(null);

  for (const kus of text.split(',')) {
    const dvojice = kus.trim();
    if (!dvojice) continue;

    const rovnitko = dvojice.indexOf('=');
    const zleva = rovnitko > 0 ? dvojice.slice(0, rovnitko).trim() : '';
    const zprava = rovnitko > 0 ? dvojice.slice(rovnitko + 1).trim() : '';

    // Hlasitá chyba schválně. Překlep v mapě by jinak znamenal, že se tiše
    // zaplatí jiný model, než o kterém si všichni myslí, že běží.
    if (!zleva || !zprava) {
      throw new Error('mozek: PRIME_MODEL_MAPA má nesrozumitelný kus ' +
        JSON.stringify(dvojice) + ', čekám tvar puvodni=novy,dalsi=novy2.');
    }
    mapa[zleva] = zprava;
  }

  return mapa;
}

/** Jméno modelu, jak ho má dostat zvolený poskytovatel. */
function prelozModel(model) {
  if (!model) return model;
  const mapa = mapaModelu();
  if (mapa && typeof mapa[model] === 'string') return mapa[model];
  return model;
}

/* Linux nepustí jeden argument delší než 128 KiB (MAX_ARG_STRLEN) a spawn
   by na tom spadl s E2BIG, což o příčině neřekne nic. Radši to změříme sami
   a poradíme, co s tím: rozdělit dávku. */
const MEZ_ARGUMENTU = 120000;

/* Zbloudilý podproces by jinak nasypal do paměti, co chce. Osm mebibajtů je
   o dva řády víc, než jakou odpověď kdy čekáme. */
const MEZ_VYSTUPU = 8 * 1024 * 1024;

/* SIGTERM po vypršení lhůty nemusí stačit, hlavně když podproces zrovna čeká
   na síť. Po téhle době přijde SIGKILL, který se ignorovat nedá. */
const DORAZ_MS = 5000;

function spi(ms) {
  return new Promise((hotovo) => setTimeout(hotovo, ms));
}

/* ----------------------------------------------------------------
   Sestavení příkazu.
   ---------------------------------------------------------------- */

/** Pokyn k tvaru odpovědi. Tohle je celá náhrada za json_schema z API:
    jinak než prosbou se tvar vynutit nedá, a proto se pak ověřuje. */
function pokynTvaru(schema) {
  return [
    'Odpověz jedním jediným blokem ```json a v něm jedním objektem JSON.',
    'Před blokem ani za ním nepiš nic dalšího, žádný úvod ani shrnutí.',
    'Objekt musí přesně odpovídat tomuhle schématu, pole navíc se odmítají:',
    JSON.stringify(schema),
  ].join('\n');
}

/** Volby, na kterých stojí celé chování: žádná relace, žádné soubory
    z okolí, žádná rozšíření ani šablony. Běh v CI má být stejný jako běh
    na stole a nemá si přinést nic, co zrovna leží v pracovním adresáři. */
function sestavArgumenty(p) {
  const argumenty = [
    '-p',
    '--mode', 'json',
    '--no-session',
    '--no-context-files',
    '--no-extensions',
    '--no-prompt-templates',
  ];

  if (Array.isArray(p.nastroje) && p.nastroje.length > 0) {
    // Jmenovitý seznam, a proti seznamu povolených. Prime Agent neznámé
    // jméno mlčky přeskočí, takže bez téhle kontroly se dá požádat
    // o nástroj, který neexistuje, a nikdo se to nedozví: agent běží
    // dál, jen bez něj. Přesně tak si briefing říkal o "websearch",
    // což je skill, ne nástroj, takže nehledal a tvářil se, že hledá.
    // Radši hlasitá chyba než tiché nic.
    const zle = p.nastroje.filter((n) => NASTROJE_POVOLENE.indexOf(n) < 0);
    if (zle.length) {
      throw new Error('mozek: neznámý nástroj ' + JSON.stringify(zle.join(', ')) +
        '. Vestavěný nástroj je jediný, ipython, a skill se přes něj spouští, ' +
        'nežádá se o něj jako o nástroj.');
    }
    argumenty.push('--tools', p.nastroje.join(','));
  } else {
    argumenty.push('--no-tools');
  }

  // Poskytovatel se posílá vždycky, i ten výchozí. Prime Agent by si jinak
  // vzal toho, kterého má zrovna v auth.json, a běh v CI by pak závisel na
  // tom, čím se kdo naposledy přihlásil na stole.
  argumenty.push('--provider', poskytovatel());

  // Model je povinný. Prime Agent 0.7.1 bez --model sklouzne na
  // poskytovatele amazon-bedrock, jehož modul v balíku chybí, a v režimu
  // --mode json ten pád skončí návratovým kódem 0: chyba stojí jen uvnitř
  // proudu jako "stopReason":"error" (naměřeno 4. 9. 2026,
  // scratchpad/pa-skill-test/vystup-json.txt). Pojistka proto nesmí čekat
  // na návratový kód podprocesu. Stojí na dvou nohou: tady se běh bez
  // jména modelu vůbec nespustí, a v precti() se čte stopReason poslední
  // zprávy, takže tichý pád s kódem 0 skončí hlasitou chybou. Tentýž balík
  // je i v Actions (PA_OTISK, .github/workflows/lovec.yml:268).
  const model = prelozModel(p.model || process.env.PRIME_MODEL);
  if (!model) {
    throw new Error('mozek: chybí model. Předej p.model, nebo nastav PRIME_MODEL. ' +
      'Bez --model si Prime Agent 0.7.1 vezme amazon-bedrock, ten v balíku není, ' +
      'a v režimu json ten pád skončí kódem 0, takže by ho nikdo nepoznal.');
  }
  argumenty.push('--model', model);

  if (p.usili) {
    if (USILI_POVOLENE.indexOf(p.usili) < 0) {
      throw new Error('mozek: neznámé úsilí ' + JSON.stringify(p.usili) +
        ', čekám jedno z: ' + USILI_POVOLENE.join(', '));
    }
    argumenty.push('--thinking', p.usili);
  }

  // Systémový prompt volajícího se nahrazuje celý, pokyn k tvaru se přidává
  // za něj. Dvě volby místo jedné slepené: každá je pak vidět zvlášť
  // v /proc i v logu nasucho.js.
  if (p.system) argumenty.push('--system-prompt', p.system);
  if (p.schema) argumenty.push('--append-system-prompt', pokynTvaru(p.schema));

  // p.maxTokens se schválně nikam nepředává. Prime Agent strop na délku
  // odpovědi nenabízí (--autonomous-max-tokens platí jen pro autonomní režim,
  // ve kterém Lovec neběží). Parametr zůstává v rozhraní, aby posud.js
  // a pisar.js volaly pořád stejně, a useknutou odpověď zachytí kontrola
  // tvaru: neúplný JSON se nerozparsuje a dotaz se zopakuje.

  return argumenty;
}

/* ----------------------------------------------------------------
   Podproces.
   ---------------------------------------------------------------- */

/** Spustí Prime Agenta a počká na konec. Vrací kód a oba proudy, chybu
    vyhazuje jen tehdy, když se proces nepodařilo spustit nebo když vypršel
    čas. Nenulový kód posuzuje volající, ten ví, co v něm hledat. */
function spustProces(argumenty, zprava, cekaniMs, sNastroji) {
  const binarka = process.env.PRIME_AGENT_BIN || VYCHOZI_BINARKA;

  // Pracovní adresář je pokaždé nový a prázdný. Se zapnutými nástroji má
  // potomek python kernel, a kdyby seděl v repozitáři, byl by na dosah
  // pracovní strom i .git. Prázdný adresář v tmp nestojí skoro nic
  // a bere tomu nejhoršímu případu materiál.
  let pracovni = null;
  try {
    pracovni = fs.mkdtempSync(path.join(os.tmpdir(), 'lovec-mozek-'));
  } catch (e) {
    // Když se adresář založit nepovede, běží se dál z aktuálního. Je to
    // horší, ale spadnout kvůli tmp by bylo ještě horší.
    pracovni = null;
  }

  /* Adresář po sobě uklidí ten, kdo ho založil. Jméno je schválně jiné než
     u úklidu časovačů níž: dokud se obojí jmenovalo uklid(), zastínila
     vnitřní funkce tuhle vnější a adresáře v tmp zůstávaly ležet. */
  const uklidAdresare = () => {
    if (!pracovni) return;
    try { fs.rmSync(pracovni, { recursive: true, force: true }); } catch (e) { /* nevadí */ }
    pracovni = null;
  };

  return new Promise((hotovo, chyba) => {
    const rizeni = new AbortController();

    const dite = spawn(binarka, [...argumenty, '--', zprava], {
      shell: false,
      // stdin zavřený schválně: bez něj by Prime Agent mohl čekat na vstup,
      // který mu nikdo nepošle, a lhůta by vypršela zbytečně.
      stdio: ['ignore', 'pipe', 'pipe'],
      // Klíče jdou jen tudy. V argv nemají co dělat. Prostředí je osekané
      // na seznam povolených, viz prostredi().
      env: prostredi(sNastroji),
      cwd: pracovni || process.cwd(),
      signal: rizeni.signal,
      killSignal: 'SIGTERM',
    });

    let stdout = '';
    let stderr = '';
    let vyprselo = false;
    let preteklo = false;
    let dorazil = null;

    const casovac = setTimeout(() => {
      vyprselo = true;
      rizeni.abort();
      dorazil = setTimeout(() => { try { dite.kill('SIGKILL'); } catch (e) { /* už je po něm */ } }, DORAZ_MS);
      dorazil.unref();
    }, cekaniMs);

    const sber = (kam) => (kus) => {
      if (kam === 'out') stdout += kus; else stderr += kus;
      if (stdout.length + stderr.length <= MEZ_VYSTUPU) return;
      preteklo = true;
      rizeni.abort();
    };

    dite.stdout.setEncoding('utf8');
    dite.stderr.setEncoding('utf8');
    dite.stdout.on('data', sber('out'));
    dite.stderr.on('data', sber('err'));

    const uklidCasovacu = () => {
      clearTimeout(casovac);
      if (dorazil) clearTimeout(dorazil);
    };

    dite.on('error', (e) => {
      uklidCasovacu();
      uklidAdresare();
      if (preteklo) { chyba(new Error('mozek: prime-agent vypsal víc než ' + MEZ_VYSTUPU + ' bajtů, ukončuji ho')); return; }
      if (vyprselo) { chyba(new Error('mozek: prime-agent nestihl odpovědět do ' + cekaniMs + ' ms')); return; }
      if (e.code === 'ENOENT') {
        const chybi = new Error('mozek: prime-agent nejde spustit, binárka ' + binarka +
          ' není v PATH. Nainstaluj Prime Agenta, nebo nastav PRIME_AGENT_BIN.');
        // Chybějící binárka se opakováním neobjeví, ať se na ni nečeká.
        chybi.trvala = true;
        chyba(chybi);
        return;
      }
      chyba(new Error('mozek: prime-agent nejde spustit: ' + e.message));
    });

    dite.on('close', (kod) => {
      uklidCasovacu();
      uklidAdresare();
      if (preteklo) { chyba(new Error('mozek: prime-agent vypsal víc než ' + MEZ_VYSTUPU + ' bajtů, ukončuji ho')); return; }
      if (vyprselo) { chyba(new Error('mozek: prime-agent nestihl odpovědět do ' + cekaniMs + ' ms')); return; }
      hotovo({ kod, stdout, stderr });
    });
  });
}

/* ----------------------------------------------------------------
   Čtení událostí.
   ---------------------------------------------------------------- */

/** Z jedné zprávy vytáhne text. Přemýšlení a volání nástrojů jsou taky části
    obsahu a do odpovědi nepatří, bere se jen typ text. */
function textZeZpravy(zprava) {
  if (!zprava || !Array.isArray(zprava.content)) return '';
  return zprava.content
    .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('');
}

/** Přečte stdout po řádcích a vrátí { text, chyba }. Řádek, který není platný
    JSON, se přeskakuje: Prime Agent umí mezi události vypsat i něco jiného
    a spadnout kvůli tomu by byla škoda.

    Pořadí zdrojů je dané kontraktem: poslední agent_end a v něm poslední
    zpráva s rolí assistant, záložně poslední message_end. Událostí agent_end
    může být víc, protože Prime Agent si po chybě opakuje dotaz sám, a platí
    ta poslední.

    chyba není totéž co prázdný text. Když podproces skončí kódem nula, ale
    poslední zpráva má stopReason error, je to selhání poskytovatele
    (typicky 401) a musí být poznat, jinak by se hlásila prázdná odpověď. */
function precti(stdout) {
  let text = '';
  let zaloha = '';
  let chyba = '';

  for (const radek of stdout.split('\n')) {
    const orezany = radek.trim();
    if (!orezany || orezany[0] !== '{') continue;

    let udalost;
    try {
      udalost = JSON.parse(orezany);
    } catch (e) {
      continue;
    }
    if (!udalost || typeof udalost !== 'object') continue;

    if (udalost.type === 'agent_end' && Array.isArray(udalost.messages)) {
      const zpravy = udalost.messages.filter((z) => z && z.role === 'assistant');
      const posledni = zpravy[zpravy.length - 1];
      if (posledni) {
        text = textZeZpravy(posledni);
        chyba = posledni.stopReason === 'error' ? String(posledni.errorMessage || 'neuveden') : '';
      }
    }

    if (udalost.type === 'message_end' && udalost.message && udalost.message.role === 'assistant') {
      zaloha = textZeZpravy(udalost.message);
    }
  }

  return { text: text || zaloha, chyba };
}

/* ----------------------------------------------------------------
   Vyjmutí JSONu z textu.
   ---------------------------------------------------------------- */

const BLOK = /```[ \t]*json[ \t]*\r?\n([\s\S]*?)```/i;

/** Vyvážený objekt od zadaného { po jeho }. Počítá závorky a přeskakuje ty,
    které stojí uvnitř řetězce, protože nadpis se závorkou je legitimní text
    a první ani poslední } v odpovědi nemusí být ten správný. */
function vyvazeny(text, zacatek) {
  let hloubka = 0;
  let vRetezci = false;
  let zpetne = false;

  for (let i = zacatek; i < text.length; i++) {
    const znak = text[i];

    if (vRetezci) {
      if (zpetne) { zpetne = false; continue; }
      if (znak === '\\') { zpetne = true; continue; }
      if (znak === '"') vRetezci = false;
      continue;
    }

    if (znak === '"') { vRetezci = true; continue; }
    if (znak === '{') hloubka++;
    else if (znak === '}' && --hloubka === 0) return text.slice(zacatek, i + 1);
  }

  return null;
}

/** Vrací objekt, nebo null. Nejdřív blok se jménem json, pak holý objekt
    v textu. Kandidátů na začátek zkouší několik: model občas napíše větu
    se složenou závorkou dřív, než začne s odpovědí. */
function vyjmiJson(text) {
  const kandidati = [];

  const blok = BLOK.exec(text);
  if (blok) kandidati.push(blok[1]);

  let od = text.indexOf('{');
  for (let i = 0; i < 5 && od >= 0; i++) {
    const kus = vyvazeny(text, od);
    if (kus) kandidati.push(kus);
    od = text.indexOf('{', od + 1);
  }

  for (const kandidat of kandidati) {
    try {
      const hodnota = JSON.parse(kandidat);
      if (hodnota !== null && typeof hodnota === 'object' && !Array.isArray(hodnota)) return hodnota;
    } catch (e) {
      // Další kandidát. Neplatný kus textu není důvod skončit.
    }
  }

  return null;
}

/* ----------------------------------------------------------------
   Jeden dotaz.
   ---------------------------------------------------------------- */

/* Každý poskytovatel hlásí chybějící klíč po svém. První čtyři vzory jsou
   od Prime Agenta a od Anthropicu, zbytek od OpenRouteru a OpenAI. Sem
   patří jen to, co se opakováním nespraví: chybějící a neplatný klíč.
   Přetížení ani výpadek sem nepatří, ty se zkoušejí znovu. */
const BEZ_KLICE = new RegExp([
  'No API key found', 'Run /login', 'authentication_error', 'invalid x-api-key',
  'No auth credentials found', 'User not found', 'invalid_api_key', 'Incorrect API key',
].map((v) => v.replace(/[/]/g, '\\/')).join('|'), 'i');

/** Rada k chybějícímu klíči. Jmenuje tu proměnnou, která opravdu chybí,
    protože radit ANTHROPIC_API_KEY tomu, kdo jede na OpenRouteru, je horší
    než neradit nic: hledal by ji marně. */
function radaKeKlici() {
  const kdo = poskytovatel();
  const klic = KLICE_POSKYTOVATELU[kdo];
  if (klic) {
    return 'Poskytovatel je ' + kdo + ', nastav tedy ' + klic +
      ', nebo spusť prime-agent a přihlas se přes /login.';
  }
  return 'Poskytovatel je ' + kdo + ' a ten nemá v mozek.js zapsanou proměnnou ' +
    's klíčem, takže mu žádný neposílám. Doplň řádek do KLICE_POSKYTOVATELU, ' +
    'nebo spusť prime-agent a přihlas se přes /login.';
}

/* Neznámý model. Výchozí model tohohle setupu je PRIME_MODEL=0x-alpha,
   Davidovo zadání "model 0x alpha". Slug na OpenRouteru není v době
   plánu veřejně ověřený a prelozModel() ho proto nechává projít beze
   změny: jméno je konfigurace, ne znalost kódu. Odmítnutí pak přijde
   se stavovým kódem 400 nebo 404 a větou o modelu, zabaleno v JSON
   události nebo na chybovém výstupu. Syrový JSON v logu nikomu neporadí,
   takže tahle třída chyb má hlášku svoji. */
const FRAZE_NEZNAMEHO_MODELU = new RegExp([
  'No endpoints found', 'Not a valid model', 'model not found',
  'unknown model', 'Invalid model', 'no allowed providers',
].join('|'), 'i');

/** Pozná odmítnutý model. Kromě známých frází stačí dvojice kód 400 nebo
    404 a slovo o modelu: obálka odpovědi se mezi verzemi Prime Agenta
    mění, její smysl ne. Kód bez zmínky o modelu může znamenat cokoli
    a proto se nechytá. */
function jeNeznamyModel(text) {
  const t = String(text || '');
  if (!t) return false;
  if (FRAZE_NEZNAMEHO_MODELU.test(t)) return true;
  return /\b(400|404)\b/.test(t) && /model/i.test(t);
}

/** Hláška o neznámém modelu. Jmenuje model, který odešel, radí, kde se
    jméno přepisuje, a nabízí fallback, který druhá strana znát má. */
function radaKNeznamemuModelu(jmeno) {
  return 'mozek: poskytovatel ' + poskytovatel() + ' odmítl model ' +
    JSON.stringify(jmeno || 'neuveden') + ' jako neznámý. Zkontroluj ' +
    'PRIME_MODEL nebo models.json, případne nastav fallback ' +
    'openrouter/owl-alpha.';
}

/** Pošle dotaz a vrátí text odpovědi. Opakuje jen to, co má smysl opakovat:
    spadlý proces a výpadek na druhé straně. Chybějící klíč se neopakuje,
    ten se za pět vteřin sám nespraví. */
async function zeptejSe(p, zprava) {
  const argumenty = sestavArgumenty(p);

  /* Jméno modelu, které jde do hlášky o neznámém modelu. Čte se z
     argumentů schválně: tohle je přesně to, co dostal Prime Agent, takže
     hláška nemůže mlčet, ani když se skládání argumentů někdy změní. */
  const poziceModelu = argumenty.indexOf('--model');
  const odeslanyModel = poziceModelu >= 0 ? String(argumenty[poziceModelu + 1] || '') : '';

  for (const kus of [...argumenty, zprava]) {
    if (kus.length > MEZ_ARGUMENTU) {
      throw new Error('mozek: jeden argument má ' + kus.length + ' znaků a nevejde se do argv ' +
        '(strop je ' + MEZ_ARGUMENTU + '). Rozděl dávku na menší.');
    }
  }

  let posledni = null;

  /* Strop pokusů se zvedá až tehdy, když se ukáže, že jde o limit dotazů.
     Kdyby byl POKUSY_LIMIT výchozí, platil by každý spadlý dotaz čekáním,
     které nemá čím pomoci: spadlý proces ani chybný tvar odpovědi se
     minutovým odstupem nespraví. */
  let strop = POKUSY;
  let bylLimit = false;

  /** Jedno místo, kde se z hlášky pozná limit dotazů. Volá se na stderr
      i na chybu z události, protože Prime Agent hlásí 429 jednou tak
      a podruhé onak podle toho, jestli poskytovatel odmítl spojení, nebo
      odpověděl chybovým tělem. */
  function poznamejLimit(text) {
    bylLimit = LIMIT_DOTAZU.test(String(text || ''));
    if (!bylLimit) return;
    if (strop < POKUSY_LIMIT) strop = POKUSY_LIMIT;
    console.warn('mozek: poskytovatel odmítl dotaz kvůli limitu (429), ' +
      'čekám ' + Math.round(PRODLEVA_LIMIT_MS / 1000) + ' s a zkusím to znovu. ' +
      'U modelů zdarma je to běžné, viz docs/09-agent.md.');
  }

  for (let pokus = 1; pokus <= strop; pokus++) {
    if (pokus > 1) await spi(bylLimit ? PRODLEVA_LIMIT_MS : pokus * PRODLEVA_MS);

    let vysledek;
    try {
      vysledek = await spustProces(argumenty, zprava, p.cekaniMs,
        Array.isArray(p.nastroje) && p.nastroje.length > 0);
    } catch (e) {
      if (e.trvala) throw e;
      poznamejLimit(e.message);
      posledni = e;
      continue;
    }

    const { kod, stdout, stderr } = vysledek;

    // Chybějící klíč Prime Agent hlásí na stderr a končí jedničkou, selhání
    // přihlášení naopak projde jako událost s kódem nula. Obojí je tentýž
    // problém pro toho, kdo běh spustil, tak ať dostane tutéž radu.
    if (BEZ_KLICE.test(stderr)) {
      throw new Error('mozek: prime-agent nemá přístup k modelu. ' + radaKeKlici());
    }

    // Odmítnutý model se neopakuje, stejně jako chybějící klíč: jméno se
    // za pár vteřin samo nezmění, takže další pokus by jen zaplatil stejnou
    // chybu znovu. Hlásí se jednou větou s názvem modelu.
    if (jeNeznamyModel(stderr)) {
      throw new Error(radaKNeznamemuModelu(odeslanyModel));
    }

    if (kod !== 0) {
      poznamejLimit(stderr);
      posledni = new Error('mozek: prime-agent skončil kódem ' + kod +
        (stderr.trim() ? ': ' + stderr.trim().slice(0, 300) : ''));
      continue;
    }

    const { text, chyba } = precti(stdout);

    if (chyba) {
      if (BEZ_KLICE.test(chyba)) {
        throw new Error('mozek: prime-agent nemá přístup k modelu. ' + radaKeKlici());
      }
      // Totéž, jen když přijde odmítnutí jako událost s kódem nula.
      if (jeNeznamyModel(chyba)) {
        throw new Error(radaKNeznamemuModelu(odeslanyModel));
      }
      poznamejLimit(chyba);
      posledni = new Error('mozek: model odpověděl chybou: ' + chyba.slice(0, 300));
      continue;
    }

    if (!text.trim()) {
      bylLimit = false;
      posledni = new Error('mozek: prime-agent nevrátil žádný text');
      continue;
    }

    return text;
  }

  throw posledni;
}

/* ----------------------------------------------------------------
   Celý dotaz i s hlídáním tvaru.
   ---------------------------------------------------------------- */

/** Opravná zpráva. Vypisuje jen cesty a názvy chyb, ne to, co model napsal:
    kdyby se jeho text vracel zpátky do promptu, byla by to pohodlná cesta,
    jak si přes dvě kola protlačit vlastní pokyn. */
/** Z hlášky ověřovače nechá jen cestu, tedy text před první dvojtečkou.

    JE TO BEZPEČNOSTNÍ ZÁMEK, NE ÚKLID VÝPISU. Za dvojtečkou ověřovač
    vypisuje hodnotu, kterou poslal model, a u neznámého pole i jeho jméno.
    Když nález nese vstříknutý pokyn, model ho může opsat do odpovědi,
    ověřovač ho zopakuje v hlášce a tahle zpráva by ho přilepila do dalšího
    kola. Pokyn by tím postoupil z pozice "data uvnitř bloku nalez" do
    pozice "text od zadavatele úlohy", tedy přesně tam, kam se nesmí dostat.
    Nejhůř by to dopadlo v briefingu, kde ten text pochází z živé cizí
    stránky. Cesta je naopak celá naše, skládá ji ověřovač z našeho
    schématu, takže se vrátit může.

    Když v hlášce dvojtečka není, nevrací se z ní nic: radši míň informace
    než jedno místo, kudy se dá projít. */
function jenCesta(hlaska) {
  const t = String(hlaska);
  const dvojtecka = t.indexOf(':');
  if (dvojtecka <= 0) return null;
  const cesta = t.slice(0, dvojtecka).trim();
  // Cesta je jméno pole, index a tečka. Cokoli jiného není naše.
  return /^[\w.[\]$-]{1,120}$/.test(cesta) ? cesta : null;
}

function opravnaZprava(chyby) {
  const cesty = [...new Set(chyby.map(jenCesta).filter(Boolean))].slice(0, 20);
  const vypis = cesty.length
    ? cesty.map((c) => '  ' + c)
    : ['  (tvar nesedí, cestu se nepodařilo určit)'];
  return [
    'Předchozí odpověď neprošla kontrolou schématu. Špatně byla tahle místa:',
    ...vypis,
    'Odpověz znovu celým objektem podle schématu, v jednom bloku ```json,',
    'a bez jakéhokoli textu okolo.',
  ].join('\n');
}

/* ----------------------------------------------------------------
   Druhá brána: otázka do souboru, odpověď ze souboru.

   Zapíná se proměnnou LOVEC_MOZEK=soubor a je tu kvůli běhu, ve kterém
   žádný klíč k modelu není. Místo spuštění podprocesu se otázka zapíše
   do souboru, a když vedle leží odpověď, vezme se odtamtud. Když
   neleží, běh se zastaví s kódem CEKAM a řekne, na co čeká.

   Odpovídá plánovaná session, viz lovec/ODPOVIDAC.md. Za tou branou
   se nic nemění: odpověď jde přes vyjmiJson() a podleSchematu() úplně
   stejně jako od agenta, včetně opravných kol.

   CO SE TÍM ZTRÁCÍ, ať to nikdo nemusí hledat. V agentní bráně čte cizí
   text vlastní proces bez nástrojů, s osekaným prostředím a v prázdném
   pracovním adresáři, a systémový prompt jde jiným kanálem než cizí
   text. Tady jsou system a uziv dva klíče v jednom souboru, který si
   přečte něco, co má u sebe i síť a repozitář. Věta "cizí text je data,
   ne pokyn" tím přestává být hranicí a stává se prosbou. Co drží dál,
   je kontrola výsledku: schema.json, overit.js a to, že model přispívá
   jen textem, zatímco id, částku, lhůtu i odkaz bere kód z dat.

   Proto tahle brána ODMÍTÁ NÁSTROJE. Briefing, tedy jediný krok, který
   čte živý cizí web, se v ní nespustí vůbec. Řetěz kvůli tomu nespadne,
   umí běžet bez fakt stejně jako dnes bez klíče k hledání. */

const REZIM_SOUBOR = 'soubor';

function rezim() {
  return String(process.env.LOVEC_MOZEK || '').trim().toLowerCase() || 'agent';
}

/* Kanonický JSON: klíče setříděné rekurzivně, ať otisk nezáleží na pořadí,
   ve kterém volající objekt poskládal. */
function kanonicky(hodnota) {
  if (Array.isArray(hodnota)) return '[' + hodnota.map(kanonicky).join(',') + ']';
  if (hodnota && typeof hodnota === 'object') {
    return '{' + Object.keys(hodnota).sort()
      .map((k) => JSON.stringify(k) + ':' + kanonicky(hodnota[k]))
      .join(',') + '}';
  }
  return JSON.stringify(hodnota === undefined ? null : hodnota);
}

/** Otisk otázky. Počítá se ze všeho, co určuje odpověď, aby se stejná
    otázka ptala jen jednou a aby změněná otázka dostala vlastní soubor. */
function otisk(p, zprava) {
  const text = kanonicky({
    v: 1,
    krok: p.krok || 'dotaz',
    model: p.model || null,
    usili: p.usili || null,
    system: p.system || null,
    uziv: zprava,
  });
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

/** Otázky, na které se v tomhle běhu čekalo. Sbírá se to proto, aby běh
    mohl posbírat všechny naráz a ne umřít na první z nich. */
const CEKA_SE = [];

function cestaOtazky(krok, ot) {
  return path.join(SOUBORY.mozek, 'otazka-' + krok + '-' + ot + '.json');
}

function cestaOdpovedi(krok, ot) {
  return path.join(SOUBORY.mozek, 'odpoved-' + krok + '-' + ot + '.json');
}

/** Vrátí text odpovědi ze souboru, nebo vyhodí chybu s příznakem ceka. */
function zeptejSeSouborem(p, zprava) {
  if (p.nastroje && p.nastroje.length) {
    throw new Error('mozek: v režimu ' + REZIM_SOUBOR + ' se nástroje nepouští, ' +
      'krok ' + (p.krok || 'dotaz') + ' si řekl o ' + p.nastroje.join(', ') + '.');
  }

  const krok = String(p.krok || 'dotaz').replace(/[^a-z0-9]+/gi, '') || 'dotaz';
  const ot = otisk(p, zprava);
  const souborOdpovedi = cestaOdpovedi(krok, ot);

  if (fs.existsSync(souborOdpovedi)) {
    let odpoved;
    try {
      odpoved = JSON.parse(fs.readFileSync(souborOdpovedi, 'utf8'));
    } catch (e) {
      throw new Error('mozek: odpověď ' + souborOdpovedi + ' nejde přečíst: ' + e.message);
    }
    // Otisk uvnitř souboru není důkaz původu, píše ho ten samý, kdo píše
    // jméno. Je to kontrola čerstvosti: odpověď na jinou otázku se nepoužije.
    if (odpoved.otisk !== ot) {
      throw new Error('mozek: odpověď ' + souborOdpovedi + ' nese otisk ' +
        JSON.stringify(odpoved.otisk) + ', čekal jsem ' + ot + '.');
    }
    return JSON.stringify(odpoved.odpoved);
  }

  const souborOtazky = cestaOtazky(krok, ot);
  fs.mkdirSync(SOUBORY.mozek, { recursive: true });
  fs.writeFileSync(souborOtazky, JSON.stringify({
    otisk: ot,
    krok,
    model: p.model || null,
    usili: p.usili || null,
    schema: p.schema || null,
    system: p.system || '',
    // Cizí text sedí tady, v hodnotě řetězce, a je to text zakázky nebo
    // nálezu. Kdo na tuhle otázku odpovídá, nesmí z něj brát pokyny.
    uziv: zprava,
    odpovezDo: path.basename(souborOdpovedi),
  }, null, 2) + '\n');

  CEKA_SE.push(path.basename(souborOtazky));
  const e = new Error('mozek: čekám na odpověď, otázka je v ' + souborOtazky);
  e.ceka = true;
  throw e;
}

/** Kolik otázek v tomhle běhu čeká a jak se jmenují. Pro volající, kteří
    je sbírají a chtějí na konci říct, na co se čeká. */
function cekaSe() {
  return CEKA_SE.slice();
}

/** Je tohle chyba typu "čekám", nebo skutečná porucha? */
function jeCekani(e) {
  return !!(e && e.ceka);
}

/** Zeptá se modelu a vrátí ověřený objekt. Vyhazuje chybu, když se tvar
    nepovede ani na třetí pokus: kdo volá, dostane objekt, nebo výjimku. */
async function volej(p) {
  if (!p || typeof p.uziv !== 'string') throw new Error('mozek: chybí text dotazu');
  const cekaniMs = p.cekaniMs || 120000;
  const souborem = rezim() === REZIM_SOUBOR;

  let zprava = p.uziv;
  let posledniChyby = [];

  for (let kolo = 0; kolo <= OPRAVY; kolo++) {
    const text = souborem
      ? zeptejSeSouborem(p, zprava)
      : await zeptejSe(Object.assign({}, p, { cekaniMs }), zprava);
    const hodnota = vyjmiJson(text);

    if (!hodnota) {
      posledniChyby = ['odpověď neobsahuje objekt JSON'];
    } else if (!p.schema) {
      // Bez schématu se nemá proti čemu ověřovat. Volající si to hlídá sám.
      return hodnota;
    } else {
      const chyby = [];
      podleSchematu(hodnota, p.schema, 'odpoved', chyby);
      if (chyby.length === 0) return hodnota;
      posledniChyby = chyby;
    }

    if (kolo < OPRAVY) {
      console.warn('mozek: odpověď neprošla tvarem (' + posledniChyby.length + ' chyb), ptám se znovu.');
      zprava = p.uziv + '\n\n' + opravnaZprava(posledniChyby);
    }
  }

  throw new Error('mozek: model nevrátil platný tvar ani po ' + (OPRAVY + 1) + ' pokusech. Chyby: ' +
    posledniChyby.slice(0, 5).join('; '));
}

/* maKlic() a radaKeKlici() jsou tu pro volající, kteří se na klíč ptají
   dřív, než zaplatí první dotaz, tedy brief.js a pisar.js. Oba je dnes
   volají (brief.js:474, pisar.js:364), takže se ptají na klíč zvoleného
   poskytovatele a na OpenRouteru jim běh nespadne. Viz
   docs/13-prime-agent.md, oddíl "Co zbývalo, je hotové". */
/* mapaModelu() je ven kvůli mapa.js, který se ptá, jestli je model v mapě,
   ne na co se přeloží. Rozdíl je vidět na zápisu claude-opus-5=claude-opus-5:
   přeložený a nepřeložený model z něj vypadnou stejně, ale první je vědomé
   rozhodnutí a druhý je zapomenuté nastavení. */
module.exports = {
  volej, vyjmiJson, precti, sestavArgumenty,
  poskytovatel, maKlic, radaKeKlici, prelozModel, mapaModelu,
  rezim, otisk, cekaSe, jeCekani, REZIM_SOUBOR,
  LIMIT_DOTAZU, POKUSY, POKUSY_LIMIT, PRODLEVA_MS, PRODLEVA_LIMIT_MS,
};
