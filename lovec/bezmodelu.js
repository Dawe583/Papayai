/* Lovec, náhradní krok 2 až 4: návrh bez modelu.

   Vezme surová data ze sběru a udělá z nich návrh do nalezy.json BEZ
   jediného dotazu na model. Žádný posudek, žádný briefing, žádné návrhy
   oslovení. Jen to, co se dá spočítat aritmetikou nad daty ze zdroje.

   Použití:  node lovec/bezmodelu.js [surova.json]
             (bez argumentu bere lovec/data/surove.json,
              zapisuje do lovec/data/navrh.json)

   PROČ TENHLE SOUBOR VZNIKL. Do 31. 8. 2026 stál celý běh na klíči
   k modelu: první práce v .github/workflows/lovec.yml se zeptala, jestli
   je nastavené OPENROUTER_API_KEY nebo ANTHROPIC_API_KEY, a když nebylo,
   skončila kódem 1 a všech pět dalších prací se přeskočilo. Změřeno přes
   GitHub API 31. 8. 2026: posledních 27 běhů skončilo stavem failure,
   všechny na téhle jedné práci, poslední 21:27:20 UTC. Za tu dobu se
   nalezy.json nezměnil ani jednou a Radar v appce ukazoval nálezy z
   23. 8., tedy osm dní staré.

   Sběr sám model nepotřebuje. Zdroje jsou veřejné a čtou se HTTP dotazem,
   model přichází ke slovu až u posudku, briefingu a psaní. Bez klíče se
   tedy nemá zahazovat celý běh, má se zahodit ta část, na kterou klíč je.
   Tenhle soubor je ta zbývající část.

   CO SE ZTRATÍ, A JE TO SCHVÁLNĚ VIDĚT. Nález odsud nemá posudek, takže
   neprošel prahem "opravdu by na to David odpověděl", nemá dohledaná
   fakta a nemá návrhy oslovení. Věta u něj to říká rovnou, aby se
   nesetříděný nález nedal splést s posouzeným. Sloupec navrhy v souboru
   chybí celý; schema.json ho má jako nepovinný a Outreach místo něj
   nabídne šablonu ze zařízení.

   ZÁMKY ZŮSTÁVAJÍ VŠECHNY. Id, částka, odkaz i lhůta se berou ze
   zdrojového záznamu stejně jako v posud.js, protože se tu použije jeho
   normalizuj() a proberatelne(). Navíc: každý nález se před zařazením
   prožene ověřovačem z overit.js samostatně, a co neprojde, se zahodí
   i s důvodem. Jinak by jediný nadpis s akademickým titulem shodil celý
   běh na posledním kroku, tedy přesně tam, kde se to nejhůř hledá. */

'use strict';

const path = require('path');
const { SOUBORY, nacti, uloz, den, konec } = require('./spolecne');
const { normalizuj, proberatelne } = require('./posud');
const { over } = require('./overit');
const { bezPomlcek } = require('./zdroje/nastroje');

/* Verze souboru. Dvojka, ne jednička, i když návrhy oslovení chybí:
   verze říká, jakému tvaru soubor odpovídá, ne kolik nepovinných polí
   zrovna nese. Appka (preview/app.js, zvenkuZpracuj) čte jedničku
   i dvojku, vyšší číslo by zahodila. */
const VERZE = 2;

/* Strop je pět, ne tři jako u posudku. Není to změkčení prahu, je to
   přiznání, že tady žádný práh není: bez modelu se nedá vybrat těch pár
   nejlepších, dá se jen předat, co propustila aritmetika. Pět je číslo
   obrazovky (ZVENKU_STROP v preview/app.js), tedy kolik se jich stejně
   ukáže; šestý by se do appky nedostal, jen by nafoukl soubor. */
const NEJVIC_NALEZU = 5;

/* Meze textů. Opsané ze schema.json schválně nakrátko: tady se text
   skládá, tam se zamyká, a kdyby se ta dvě čísla rozešla, spadne to
   na zámku, ne na skládání. */
const NADPIS_NEJVIC = 60;
const VETA_NEJVIC = 160;

/* Věta u nálezu bez posudku. Musí mít aspoň 10 znaků (schema.json)
   a hlavně musí říct pravdu: tenhle nález nikdo neposoudil. Bez téhle
   věty by nesetříděný nález na obrazovce vypadal stejně jako posouzený
   a rozdíl mezi nimi je celý smysl posudku. */
const BEZ_POSUDKU = 'Nesetříděný nález ze sběru, posudek modelem neproběhl.';

/** Cizí text na jeden řádek. Ořezání na délku dělá až volající, tady jde
    o znaky, které v nálezu nemají co dělat: ostré závorky (na obrazovce
    by z věty udělaly značku), řídicí znaky a pomlčka, kterou zakazuje
    zadavatel v celém repozitáři. */
function radek(text) {
  return bezPomlcek(String(text || ''))
    .replace(/[<>]/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Nadpis z názvu zakázky. Ořezává se na hranici slova, ne uprostřed:
    useknuté slovo se na displeji čte jako chyba v datech. Když se ani
    první slovo nevejde, ořízne se natvrdo, protože nadpis být musí. */
function nadpisZ(nazev) {
  const cely = radek(nazev);
  if (cely.length <= NADPIS_NEJVIC) return cely;
  const kratsi = cely.slice(0, NADPIS_NEJVIC);
  const mezera = kratsi.lastIndexOf(' ');
  return (mezera > 20 ? kratsi.slice(0, mezera) : kratsi).trim();
}

/** Věta k nálezu. Zadavatel je jediné, co se dá bez modelu poctivě říct
    navíc, a i ten jen tehdy, když se s přiznáním o chybějícím posudku
    vejde do 160 znaků. Částka ani lhůta se do věty nepíšou: mají vlastní
    pole a číslo o devíti číslicích ve větě bere overit.js jako telefon. */
function vetaZ(zadavatel) {
  const kdo = radek(zadavatel);
  if (!kdo) return BEZ_POSUDKU;
  const cela = 'Zadavatel ' + kdo + '. ' + BEZ_POSUDKU;
  return cela.length <= VETA_NEJVIC ? cela : BEZ_POSUDKU;
}

/** Nález z jednoho normalizovaného záznamu. Vrací null, když se z něj
    nález poskládat nedá; kontrolu obsahu dělá až ověřovač níž. */
function nalezZ(z) {
  const nadpis = nadpisZ(z.nazev);
  if (nadpis.length < 3) return null;
  return {
    id: z.id,
    nadpis,
    veta: vetaZ(z.zadavatel),
    castka: z.castka,
    zdroj: 'Hlídač státu',
    url: z.url,
    do: z.do,
  };
}

/** Návrh z surových dat. Volá se i z nasucho.js, proto bere data,
    ne cestu, a proto nic nezapisuje ani nekončí procesem.

    Pořadí je od nejnovějšího podle dne zveřejnění. Bez modelu není podle
    čeho řadit líp: částka by nahoru vytáhla ty největší, tedy nejspíš ty,
    které jsou na jednoho člověka moc, a lhůta by nahoru vytáhla ty, které
    zítra propadnou. Čerstvost je jediné řazení, které si nic nevymýšlí. */
function navrhBezModelu(surova, dnes) {
  const dnesek = den(dnes || new Date());
  const zaznamy = (surova.zaznamy || [])
    .map(normalizuj)
    .filter((z) => z !== null);

  const prosle = proberatelne(zaznamy, dnesek);

  prosle.sort((a, b) => String(b.zverejneno || '').localeCompare(String(a.zverejneno || '')));

  const nalezy = [];
  const zahozeno = [];

  for (const z of prosle) {
    if (nalezy.length >= NEJVIC_NALEZU) break;

    const n = nalezZ(z);
    if (!n) { zahozeno.push(z.id + ': nedá se poskládat nadpis'); continue; }

    /* Ověřovač na jediném nálezu. Pouští se tady, u skládání, ne až na
       konci nad celým souborem: overit.js je zámek před zápisem a jeho
       úkolem je běh zastavit, kdežto tady jde o to vybrat, co projde.
       Kdyby se spoléhalo jen na ten konečný, stačil by jeden nadpis
       s titulem Ing. a zahodil by se celý týden sběru. */
    const chyby = over({ verze: VERZE, vzniklo: dnesek, nalezy: [n] });
    if (chyby.length) {
      zahozeno.push(z.id + ': ' + chyby[0]);
      continue;
    }

    nalezy.push(n);
  }

  return { navrh: { verze: VERZE, vzniklo: dnesek, nalezy }, zahozeno, kandidatu: prosle.length };
}

function main() {
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.surove;

  let surova;
  try {
    surova = nacti(zdroj);
  } catch (e) {
    konec('nejde přečíst surová data ' + zdroj + ', nejdřív musí proběhnout sběr: ' + e.message);
  }

  const { navrh, zahozeno, kandidatu } = navrhBezModelu(surova);

  uloz(SOUBORY.navrh, navrh);

  console.log('Lovec: BEZ MODELU. Ze ' + (surova.zaznamy || []).length +
    ' zakázek prošlo aritmetikou ' + kandidatu + ', do návrhu jde ' +
    navrh.nalezy.length + '. Uloženo do ' + SOUBORY.navrh + '.');
  console.log('Lovec: nálezy nemají posudek, briefing ani návrhy oslovení. ' +
    'Zapnou se nastavením tajemství OPENROUTER_API_KEY, viz docs/09-agent.md.');

  /* Zahozené se vypisují, ale jen prvních pár. Když se jednou zdroj
     pohne a přestane odpovídat tvaru, je z tohohle řádku hned vidět, že
     se nálezy nezahazují náhodou, ale všechny ze stejného důvodu. */
  if (zahozeno.length) {
    console.log('Lovec: zahozeno ' + zahozeno.length + ' kandidátů, důvody: ' +
      zahozeno.slice(0, 5).join('; '));
  }
}

if (require.main === module) main();

module.exports = { navrhBezModelu, nadpisZ, vetaZ, VERZE, NEJVIC_NALEZU, BEZ_POSUDKU };
