/* Tým, jediné místo, které sahá na síť.

   Tenký klient nad GitHub REST API. Nic neinterpretuje, jen se zeptá,
   pohlídá odpověď a vrátí ji jako JSON. Co se z odpovědi vezme, rozhoduje
   sber.js, a bere z ní jen vyjmenovaná pole.

   Proč vlastní soubor: proces, který mluví s cizím serverem, drží token,
   a chci mít na jedné obrazovce všechno, co s tím tokenem může udělat.
   Je to totéž rozdělení jako u Lovce, kde čtení webu bydlí v hunter/zdroje.

   ZÁMKY, každý je tu z konkrétního důvodu:

     cesta se skládá z předpřipravených kousků, nikdy z cizího řetězce:
       jméno repozitáře i jméno větve projdou dřív vzorem, ve kterém
       není nic, co by se v adrese muselo kódovat (viz tym/sber.js),
     přesměrování je chyba, ne cesta dál: token se nesmí vypravit
       na server, který jsem si nevybral,
     token jde v hlavičce, nikdy v adrese, protože adresy končí v logu,
     odpověď má strop na velikost, dotazy mají strop na počet,
     na 429 a na pětistovku se čeká a zkouší znovu, na čtyřstovku ne,
     na 202 se čeká taky (statistika se teprve počítá) a 204 je prázdno.

   Dá se celý podstrčit, viz tym/nasucho.js: klient bere stahni() jako
   volbu, takže zkouška nasucho projede stejný kód bez sítě a bez tokenu. */

'use strict';

const { spi } = require('./spolecne');

const ADRESA = 'https://api.github.com';

/* Práce se představuje jménem a doménou, aby šlo z logu poznat, kdo čte.
   GitHub User-Agent vyžaduje a bez něj odpovídá čtyřstovkou. */
const UZIVATEL = 'Etalon Tym (dsak.tech)';

/* Verze API se připíná schválně. Bez ní by se tvar odpovědi jednou změnil
   pod rukama a řetěz by se rozsypal v den, kdy se nic nezměnilo. */
const VERZE_API = '2022-11-28';

const CEKANI_MS = 20000;
const POKUSU = 3;
const PAUZA_MS = 2000;

/* Odpověď je seznam commitů nebo pull requestů, tedy stovky kilobajtů.
   Když je takhle velká, pokazilo se něco venku a parsovat to je horší
   než skončit. */
const BAJTU_STROP = 8 * 1024 * 1024;

/** Stažení. Vrací celou odpověď, ne text: co s ní bude, rozhoduje klient
    níž. Dá se podstrčit, viz nasucho.js. */
async function stahni(adresa, hlavicky) {
  return fetch(adresa, {
    method: 'GET',
    headers: hlavicky,
    // Přesměrování je chyba. Přejmenovaný repozitář je změna nastavení,
    // o které chci vědět, a hlavně: token se nesmí vydat za odpovědí
    // na adresu, kterou určil někdo jiný.
    redirect: 'error',
    signal: AbortSignal.timeout(CEKANI_MS),
  });
}

/** Repozitář ve tvaru vlastník/jméno. Stejný tvar hlídá i appka
    (tymRepo v preview/app.js) a schéma, takže co projde tady, projde
    i tam. Vrací prázdno, když to repozitář není. */
function repoJmeno(x) {
  if (typeof x !== 'string') return '';
  return /^[A-Za-z0-9._-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(x) ? x : '';
}

/** Klient. Drží token, počítá dotazy a pamatuje si cesty, na které se
    ptal. Ten seznam není ozdoba: zkouška nasucho podle něj ověřuje, že
    se řetěz neptá na nic, co nemá sbírat, tedy třeba na text issue. */
function klient(volby) {
  const v = volby || {};
  const stahniFn = v.stahni || stahni;
  const token = v.token || '';
  const prodleva = v.prodlevaMs === undefined ? 200 : v.prodlevaMs;
  // Čekání před dalším pokusem. Dá se srazit na nulu, aby zkouška
  // nasucho neproseděla šest vteřin na něčem, co se nezkouší.
  const pauza = v.pauzaMs === undefined ? PAUZA_MS : v.pauzaMs;
  const strop = v.dotazuStrop || 200;
  const cesty = [];
  let dotazu = 0;

  const hlavicky = {
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': VERZE_API,
    'User-Agent': UZIVATEL,
  };
  // Bez tokenu to funguje taky, jen na veřejný repozitář a s nižším
  // stropem dotazů. Zkouška nasucho běží přesně takhle.
  if (token) hlavicky.Authorization = 'Bearer ' + token;

  async function dotaz(cesta) {
    if (typeof cesta !== 'string' || cesta[0] !== '/' || cesta.indexOf('..') >= 0) {
      throw new Error('podezřelá cesta do API: ' + String(cesta).slice(0, 80));
    }
    if (dotazu >= strop) {
      throw new Error('strop ' + strop + ' dotazů vyčerpán, dál se neptám');
    }

    let posledni = '';
    for (let pokus = 1; pokus <= POKUSU; pokus++) {
      if (dotazu > 0 && prodleva) await spi(prodleva);
      dotazu++;
      cesty.push(cesta);

      let odpoved;
      try {
        odpoved = await stahniFn(ADRESA + cesta, hlavicky);
      } catch (e) {
        posledni = e.message;
        if (pokus === POKUSU) break;
        await spi(pauza * pokus);
        continue;
      }

      if (odpoved.status === 429 || odpoved.status >= 500) {
        // Sazba a pětistovka jsou stavy, které přejdou. Čeká se déle
        // s každým pokusem, protože spěchat proti limitu nemá smysl.
        posledni = 'HTTP ' + odpoved.status;
        if (pokus === POKUSU) break;
        await spi(pauza * pokus);
        continue;
      }
      if (odpoved.status === 202) {
        // Statistiku přispěvatelů si GitHub počítá až na první zeptání
        // a do té doby odpovídá dvěstědvojkou s prázdným tělem. Není to
        // chyba, je to "zeptej se za chvíli", takže se čeká jako u sazby.
        // Když ani na poslední pokus nic, je to chyba pro volajícího:
        // statistika je doplněk, ne povinný zdroj, a sber.js z toho
        // udělá stav repozitáře, ne konec běhu.
        posledni = 'HTTP 202, statistika se teprve počítá';
        if (pokus === POKUSU) break;
        await spi(pauza * pokus);
        continue;
      }
      if (odpoved.status === 204) {
        // Prázdný repozitář. Tělo žádné, takže parsovat není co, a null
        // je poctivější odpověď než výjimka: prázdno je stav.
        return null;
      }
      if (!odpoved.ok) {
        // Čtyřstovka je chyba na mé straně: špatné jméno repozitáře,
        // token bez práva, zakázaný přístup. Opakovat ji je jen provoz.
        throw new Error('HTTP ' + odpoved.status + ' na ' + cesta);
      }

      const bajtu = Number(odpoved.headers.get('content-length') || 0);
      if (bajtu > BAJTU_STROP) {
        throw new Error('odpověď na ' + cesta + ' má ' + bajtu + ' bajtů, to už není seznam');
      }
      return odpoved.json();
    }

    throw new Error('nepovedlo se ' + cesta + ' ani na ' + POKUSU + ' pokusy: ' + posledni);
  }

  /** Stránkování. Bere, dokud stránka přijde plná, nejvýš tolik stránek,
      kolik si volající řekl. Strop stránek je schválně nízko: hodinový
      běh má číst čerstvou práci, ne celou historii repozitáře. */
  async function strankuj(cesta, kolik) {
    const naStranu = (kolik && kolik.naStranu) || 100;
    const stran = (kolik && kolik.stran) || 1;
    const out = [];
    for (let strana = 1; strana <= stran; strana++) {
      const spojka = cesta.indexOf('?') >= 0 ? '&' : '?';
      const kus = await dotaz(cesta + spojka + 'per_page=' + naStranu + '&page=' + strana);
      if (!Array.isArray(kus)) break;
      for (const x of kus) out.push(x);
      if (kus.length < naStranu) break;
    }
    return out;
  }

  return {
    dotaz,
    strankuj,
    dotazu: () => dotazu,
    cesty,
  };
}

module.exports = { klient, stahni, repoJmeno, ADRESA, UZIVATEL, VERZE_API };
