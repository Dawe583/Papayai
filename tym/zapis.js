/* Tým, krok 3: zápis.

   Ověří návrh a teprve pak ho zapíše. Když ověření neprojde, nezapisuje
   se nic, nikam, a skript končí nenulovým kódem.

   Cíle jsou dva a nejsou rovnocenné:

     1. tym.json v kořeni repozitáře. Záloha a to, co čte galerie.
        Píše se VŽDYCKY, i bez sítě a bez tajemství.
     2. tabulka tym_snimek v Supabase. Píše se JEN TEHDY, když jsou
        nastavené obě proměnné prostředí TYM_SUPABASE_URL a
        TYM_SUPABASE_KLIC.

   Použití:  node tym/zapis.js [zdroj]
             TYM_CIL=/jina/cesta.json node tym/zapis.js   (pro nasucho)

   BEZ TAJEMSTVÍ SE TENHLE SKRIPT CHOVÁ PŘESNĚ JAKO DŘÍV. Je to ta
   nejdůležitější vlastnost celého souboru, ne ohled na pohodlí: kdyby
   chybějící tajemství znamenalo pád, položil by běh každému, kdo si
   repozitář rozklonuje nebo kdo secret ještě nedoplnil, a rozvrh by se
   nedal zapnout ani po částech. Když proměnné nejsou, nesáhne se na síť
   vůbec a na výstupu nepřibude ani řádek.

   PROČ TO DRUHÉ MÍSTO VŮBEC JE. Commit z tohohle skriptu je důvod, proč
   je hodinový rozvrh v .github/workflows/tym.yml vypnutý od 16. srpna:
   sběr tvořil 69 ze 100 posledních commitů. Zápis do Supabase se
   repozitáře nedotkne, takže rozvrh půjde zapnout bez hluku. Zapne ho
   David, az uvidí, že řádky přibývají; tenhle soubor ho nezapíná.
   Viz docs/28-main-dodelani.md, oddíl 4.1, a migraci
   supabase/migrations/0005_tym_snimek.sql.

   Ověření je tady schválně znovu, i když se dá pustit i samostatně jako
   overit.js. Zápis je poslední místo, kde se dá cokoli zastavit, a kdo ho
   pustí ručně bez ověření, ať se mu to nepovede.

   Tenhle proces jako jediný smí do repozitáře. Nemá GITHUB_TOKEN v ruce
   pro čtení API a z cizích dat nevidí ani řádek: čte jen soubor, který
   prošel schématem. To je celá pointa rozdělení, viz .github/workflows/tym.yml.
   Klíč k Supabase na tom nic nemění, protože míří do NAŠÍ databáze, a je
   to ten jediný klíč, který tahle práce drží.

   DĚDIČNOST PROSTŘEDÍ, UZAVŘENO 26. SRPNA. Do 26. srpna tady stálo
   varování, že kdo si obě proměnné vyexportuje do svého shellu, tomu
   začne na síť sahat i tym/nasucho.js, protože zkouška spouští tenhle
   skript s prostředím, které zdědí. Už to neplatí: tym/nasucho.js má
   funkci prostrediZapisu(), která obě proměnné dítěti MAŽE, ne jen
   nedoplňuje. Změřeno tak, že se obě proměnné namířily na místní
   server, který počítá dotazy, a pustila se celá zkouška nasucho:
   dotazů na podstrčený cíl 0, kód 0, 190 kontrol prošlo. Varování
   zůstává zapsané jako historie, protože komentář, který v přítomném
   čase mluví o uzavřeném riziku, pošle příštího čtenáře hledat díru,
   která tam není.

   V Actions se to stát nemohlo ani předtím: tajemství se v tym.yml
   dávají do prostředí jednoho jediného kroku a práce nasucho žádné
   nemá. Zavřené je to teď na obou stranách. */

'use strict';

const fs = require('fs');
const path = require('path');
const { SOUBORY, nacti, uloz, den, posun, spi, konec } = require('./spolecne');
const { over } = require('./overit');

/* Práce běží každou hodinu. Kdyby se zapisovalo pokaždé, přibylo by
   dvacet čtyři commitů denně a k nim dvacet čtyři nasazení Vercelu,
   a to všechno kvůli jednomu přepsanému datu. */
function stejnyObsah(a, b) {
  return JSON.stringify(bezData(a)) === JSON.stringify(bezData(b));
}

/** Kopie bez data vzniku. Datum se mění při každém běhu, obsah ne, a jen
    obsah rozhoduje, jestli má cenu commitovat. */
function bezData(x) {
  const kopie = Object.assign({}, x);
  delete kopie.vzniklo;
  return kopie;
}

/* Kdy se soubor přepíše, i když se obsah nezměnil. Appka soubor starší
   než týden zahodí (TYM_STARI v preview/app.js), takže tichý tým by po
   sedmi dnech vypadal jako rozbitá práce venku. Tři dny dávají rezervu
   a stojí nejvýš deset commitů za měsíc. */
const OBNOVA_DNU = 3;

/* Tabulka z migrace 0005. Jméno je tady jednou, ať se GET a POST nemůžou
   rozejít. */
const TABULKA = 'tym_snimek';

/* Dvacet vteřin na dotaz. Je to táž lhůta, jakou drží preview/ucet.js
   na tentýž projekt: lhůta je vlastnost sítě, ne vlastnost volajícího. */
const LHUTA = 20000;

/* Kolikrát se dotaz zopakuje, než to skript vzdá, a jak dlouho se mezi
   pokusy čeká. Opakuje se JEN na výpadek sítě, na 429 a na 5xx, tedy na
   to, co za chvíli může přejít. Špatný klíč nebo chybějící tabulka je
   4xx a opakovat se nemá: třikrát 401 je jen třikrát táž chyba a jen
   zdržuje běh, který stejně skončí červeně. */
const POKUSU = 3;
const CEKANI = [1000, 3000];

// ============================================================
// SOUBOR
// ============================================================

/** Zapíše tym.json, nebo ho vědomě nechá být. Vrací true, když se sáhlo
    na disk; volající to nepotřebuje, ale zkouška ano. */
function doSouboru(navrh, cil) {
  if (fs.existsSync(cil)) {
    let stary = null;
    try {
      stary = nacti(cil);
    } catch (e) {
      // Rozbitý soubor v cíli je důvod ho přepsat, ne důvod skončit.
      console.warn('Tým: stávající ' + cil + ' nejde přečíst, přepisuji.');
    }
    if (stary && stejnyObsah(stary, navrh)) {
      const stari = typeof stary.vzniklo === 'string' ? stary.vzniklo : '';
      if (!prosly(stari)) {
        console.log('Tým: obsah je stejný jako minule, nechávám soubor být.');
        return false;
      }
      console.log('Tým: obsah je stejný, ale soubor je z ' + (stari || 'neznáma') +
        ', obnovuji datum, ať ho appka nezahodí jako prošlý.');
    }
  }

  uloz(cil, navrh);
  console.log('Tým: zapsáno ' + navrh.lide.length + ' lidí, ' + navrh.pr.length +
    ' pull requestů a ' + navrh.issues.length + ' issues do ' + cil + '.');
  return true;
}

/** Je snímek z tohohle dne už tak starý, že se má obnovit, i když se obsah
    nezměnil? Jedno pravidlo pro obě cesty: appka nerozlišuje, odkud snímek
    přišel, a zahazuje ho podle téhož data. */
function prosly(denSnimku) {
  const hranice = den(posun(new Date(), -OBNOVA_DNU));
  return !(denSnimku >= hranice);
}

// ============================================================
// SUPABASE
// ============================================================

/** Adresa a klíč, nebo null. Obojí, nebo nic: adresa bez klíče skončí na
    401 a klíč bez adresy nemá kam jít, a obojí by byl jen složitější
    způsob, jak nezapsat nic. Prostředí je argument kvůli zkoušce. */
function cilSupabase(prostredi) {
  const p = prostredi || process.env;
  const url = String(p.TYM_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const klic = String(p.TYM_SUPABASE_KLIC || '').trim();
  if (!url || !klic) return null;
  return { url, klic };
}

/** Jeden dotaz s lhůtou a s opakováním. Klíč jde v hlavičce, ne v adrese,
    ať se neobjeví v logu Actions ani v hlášce o chybě: adresa se do chyby
    píše, hlavičky ne. */
async function dotaz(cil, cesta, nastaveni) {
  let posledni = '';
  for (let pokus = 0; pokus < POKUSU; pokus++) {
    if (pokus) await spi(CEKANI[Math.min(pokus - 1, CEKANI.length - 1)]);
    const volba = Object.assign({}, nastaveni);
    // Lhůta se zakládá u každého pokusu znovu: signál, který jednou
    // vypršel, je vypršelý napořád a druhý pokus by se odmítl hned.
    volba.signal = AbortSignal.timeout(LHUTA);
    volba.headers = Object.assign({
      apikey: cil.klic,
      Authorization: 'Bearer ' + cil.klic,
    }, nastaveni.headers || {});
    let o;
    try {
      o = await fetch(cil.url + cesta, volba);
    } catch (e) {
      // Sem spadne jedině spojení, které se neodmítlo ani neodpovědělo,
      // nebo vypršelá lhůta. Obojí za chvíli může přejít.
      posledni = 'síť: ' + (e && e.message ? e.message : String(e));
      continue;
    }
    if (o.ok) return o;
    // Tělo chybové odpovědi se přečte a zahodí. Nečíst ho znamená nechat
    // spojení viset otevřené a další pokus by čekal na nové; do hlášky se
    // nedostane, protože v ní nemá co dělat nic než stavový kód.
    await o.text().catch(() => {});
    posledni = 'server odpověděl ' + o.status + ' na ' + cesta;
    if (o.status !== 429 && o.status < 500) throw new Error(posledni);
  }
  throw new Error(posledni);
}

/** Poslední uložený snímek, nebo null, když tabulka zeje prázdnotou.
    Ptá se přesně tak, jak se ptá appka, tedy tím dotazem, na který stojí
    index tym_snimek_vzniklo z migrace 0005. */
async function posledni(cil) {
  const o = await dotaz(cil,
    '/rest/v1/' + TABULKA + '?select=snimek&order=vzniklo.desc&limit=1',
    { method: 'GET', headers: { Accept: 'application/json' } });
  const text = await o.text();
  let radky;
  try {
    radky = JSON.parse(text);
  } catch (e) {
    throw new Error('poslední snímek nejde přečíst jako JSON');
  }
  if (!Array.isArray(radky) || !radky.length) return null;
  return radky[0] && radky[0].snimek ? radky[0].snimek : null;
}

/** Vloží snímek. Sloupec vzniklo se neposílá: čas si doplní server ze
    svých hodin, protože podle něj se řadí a hodiny běžce Actions nejsou
    ničí autorita. return=minimal proto, že odpověď stejně nikdo nečte. */
async function vloz(cil, navrh) {
  await dotaz(cil, '/rest/v1/' + TABULKA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ snimek: navrh }),
  });
}

/** Druhá cesta celá. Vrací true, když řádek přibyl.

    Rozhoduje se podle TABULKY, ne podle souboru, a je to naměřená past,
    ne puntičkářství: v den, kdy se tajemství doplní, je tym.json v repozitáři
    shodný s návrhem, takže rozhodnutí opsané od souboru by první zápis
    přeskočilo a tabulka by zůstala prázdná napořád.

    Shodný obsah se přesto nevkládá znovu. Hodinový běh by za rok vyrobil
    8 760 řádků po zhruba 5 kB, tedy asi 45 MB, které se liší jedním datem.
    Obnova po OBNOVA_DNU dnech tam je ze stejného důvodu jako u souboru:
    ať appka snímek nezahodí jako prošlý. */
async function nahoru(navrh, cil) {
  const stary = await posledni(cil);
  if (stary && stejnyObsah(stary, navrh)) {
    const stari = typeof stary.vzniklo === 'string' ? stary.vzniklo : '';
    if (!prosly(stari)) {
      console.log('Tým: v Supabase leží týž snímek, nevkládám nový.');
      return false;
    }
    console.log('Tým: v Supabase leží týž snímek, ale je z ' + (stari || 'neznáma') +
      ', vkládám nový, ať ho appka nezahodí jako prošlý.');
  }
  await vloz(cil, navrh);
  console.log('Tým: snímek vložen do ' + TABULKA + ' v Supabase.');
  return true;
}

// ============================================================

async function main() {
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const cil = process.env.TYM_CIL ? path.resolve(process.env.TYM_CIL) : SOUBORY.cil;

  let navrh;
  try {
    navrh = nacti(zdroj);
  } catch (e) {
    konec('nejde přečíst návrh ' + zdroj + ': ' + e.message);
  }

  const chyby = over(navrh);
  if (chyby.length) {
    console.error('Tým: návrh neprošel ověřením, ' + chyby.length + ' chyb, nic se nezapisuje:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  // Soubor první, a to i tehdy, když je nastavená Supabase. Záloha se
  // pořizuje dřív než ostrý zápis, jinak to není záloha.
  doSouboru(navrh, cil);

  const supa = cilSupabase();
  if (!supa) return;

  /* Neúspěšný zápis do Supabase POLOŽÍ BĚH, a je to rozhodnutí. Az bude
     tabulka to jediné, co appka čte, je tichý varovný řádek v logu totéž
     co žádná zpráva: rozdělovník by týden ukazoval starý snímek a nikdo
     by nevěděl proč. Červený běh se ptá sám. Soubor je v tu chvíli už
     zapsaný, takže se pádem nic neztrácí. */
  await nahoru(navrh, supa);
}

if (require.main === module) {
  main().catch((e) => konec('zápis se nepovedl, ' +
    (e && e.message ? e.message : String(e))));
}

module.exports = {
  stejnyObsah, bezData, prosly, doSouboru,
  cilSupabase, posledni, vloz, nahoru,
  OBNOVA_DNU, TABULKA, POKUSU,
};
