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
const { podleSchematu } = require('./overit');

/* Záměrně přes proměnnou prostředí: nasucho.js sem podstrčí falešnou binárku
   a projede celý řetěz bez sítě, klíče a účtu. */
const VYCHOZI_BINARKA = 'prime-agent';

/* Tolik pokusů měl volejModel() a tolik jich má i tohle. Prodleva roste,
   protože důvod k opakování bývá přetížení na druhé straně. */
const POKUSY = 3;
const PRODLEVA_MS = 5000;

/* Kolikrát se smí dotaz zopakovat s opravnou zprávou. Tři tvarové pokusy
   celkem: první dotaz a dvě opravy. */
const OPRAVY = 2;

const USILI_POVOLENE = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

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
    // Jmenovitý seznam, ne pouhé zapnutí nástrojů. Neznámé jméno Prime Agent
    // mlčky přeskočí, takže překlep znamená míň nástrojů, ne víc.
    argumenty.push('--tools', p.nastroje.join(','));
  } else {
    argumenty.push('--no-tools');
  }

  argumenty.push('--provider', process.env.PRIME_PROVIDER || 'anthropic');

  const model = p.model || process.env.PRIME_MODEL;
  if (model) argumenty.push('--model', model);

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
function spustProces(argumenty, zprava, cekaniMs) {
  const binarka = process.env.PRIME_AGENT_BIN || VYCHOZI_BINARKA;

  return new Promise((hotovo, chyba) => {
    const rizeni = new AbortController();

    const dite = spawn(binarka, [...argumenty, '--', zprava], {
      shell: false,
      // stdin zavřený schválně: bez něj by Prime Agent mohl čekat na vstup,
      // který mu nikdo nepošle, a lhůta by vypršela zbytečně.
      stdio: ['ignore', 'pipe', 'pipe'],
      // Klíče jdou jen tudy. V argv nemají co dělat.
      env: process.env,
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

    const uklid = () => {
      clearTimeout(casovac);
      if (dorazil) clearTimeout(dorazil);
    };

    dite.on('error', (e) => {
      uklid();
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
      uklid();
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

const BEZ_KLICE = /No API key found|Run \/login|authentication_error|invalid x-api-key/i;

const RADA_KE_KLICI = 'Nastav ANTHROPIC_API_KEY, nebo spusť prime-agent a přihlas se přes /login.';

/** Pošle dotaz a vrátí text odpovědi. Opakuje jen to, co má smysl opakovat:
    spadlý proces a výpadek na druhé straně. Chybějící klíč se neopakuje,
    ten se za pět vteřin sám nespraví. */
async function zeptejSe(p, zprava) {
  const argumenty = sestavArgumenty(p);

  for (const kus of [...argumenty, zprava]) {
    if (kus.length > MEZ_ARGUMENTU) {
      throw new Error('mozek: jeden argument má ' + kus.length + ' znaků a nevejde se do argv ' +
        '(strop je ' + MEZ_ARGUMENTU + '). Rozděl dávku na menší.');
    }
  }

  let posledni = null;
  for (let pokus = 1; pokus <= POKUSY; pokus++) {
    if (pokus > 1) await spi(pokus * PRODLEVA_MS);

    let vysledek;
    try {
      vysledek = await spustProces(argumenty, zprava, p.cekaniMs);
    } catch (e) {
      if (e.trvala) throw e;
      posledni = e;
      continue;
    }

    const { kod, stdout, stderr } = vysledek;

    // Chybějící klíč Prime Agent hlásí na stderr a končí jedničkou, selhání
    // přihlášení naopak projde jako událost s kódem nula. Obojí je tentýž
    // problém pro toho, kdo běh spustil, tak ať dostane tutéž radu.
    if (BEZ_KLICE.test(stderr)) {
      throw new Error('mozek: prime-agent nemá přístup k modelu. ' + RADA_KE_KLICI);
    }

    if (kod !== 0) {
      posledni = new Error('mozek: prime-agent skončil kódem ' + kod +
        (stderr.trim() ? ': ' + stderr.trim().slice(0, 300) : ''));
      continue;
    }

    const { text, chyba } = precti(stdout);

    if (chyba) {
      if (BEZ_KLICE.test(chyba)) {
        throw new Error('mozek: prime-agent nemá přístup k modelu. ' + RADA_KE_KLICI);
      }
      posledni = new Error('mozek: model odpověděl chybou: ' + chyba.slice(0, 300));
      continue;
    }

    if (!text.trim()) {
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

/** Zeptá se modelu a vrátí ověřený objekt. Vyhazuje chybu, když se tvar
    nepovede ani na třetí pokus: kdo volá, dostane objekt, nebo výjimku. */
async function volej(p) {
  if (!p || typeof p.uziv !== 'string') throw new Error('mozek: chybí text dotazu');
  const cekaniMs = p.cekaniMs || 120000;

  let zprava = p.uziv;
  let posledniChyby = [];

  for (let kolo = 0; kolo <= OPRAVY; kolo++) {
    const text = await zeptejSe(Object.assign({}, p, { cekaniMs }), zprava);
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

module.exports = { volej, vyjmiJson, precti, sestavArgumenty };
