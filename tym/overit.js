/* Tým, krok 2: ověření.

   Zkontroluje navržený soubor proti tym/schema.json a proti pravidlům,
   která se do schématu zapsat nedají. Když neprojde cokoli, nezapisuje se
   nic a skript končí nenulovým kódem.

   Použití:  node tym/overit.js [soubor]
             (bez argumentu bere tym/data/navrh.json)

   Proč vlastní ověřovač místo knihovny: schéma používá jedenáct klíčových
   slov a jejich obsluha je sedmdesát řádků. Knihovna by do řetězu, který
   zpracoval cizí data, přinesla cizí kód a tranzitivní závislosti. Tady
   je zámek celého řetězu, ať je vidět celý na jedné obrazovce. Ověřovač
   je schválně opsaný od Lovce a ne sdílený: dva řetězy, dva zámky, jeden
   nemá padat na tom, co si druhý přepíše.

   Neznámé klíčové slovo se mlčky přeskočí, takže kdo do schématu přidá
   pravidlo, které tady není, ať ho sem přidá taky.

   PRAVIDLA POD SCHÉMATEM nejsou kosmetika. Nejdůležitější z nich je
   soulad: u pull requestu a issue musí jít id, nadpis i odkaz složit
   z jednoho čísla a z jednoho repozitáře. Kdyby se do souboru někdy
   dostal nadpis opsaný z GitHubu nebo odkaz z API, tohle pravidlo ho
   zastaví, i kdyby vzor ve schématu někdo povolil.

   Druhá skupina pravidel hlídá SOUČTY. Co je v souboru napsané jako
   součet, se z něj musí dát i sečíst: součet týdnů se rovná součtu za
   okno, součet repozitářů taky a součet přes lidi není větší než číslo
   za repozitář. Není to puntičkářství, je to jediná obrana proti tomu,
   aby obrazovka ukazovala dvě různé pravdy podle toho, který řádek
   zrovna čte. Chyba ve výpočtu se jinak nepozná: soubor projde schématem
   a čísla vypadají věrohodně. */

'use strict';

const path = require('path');
const { SOUBORY, nacti, zDne, denZUtc, rozdilDnu } = require('./spolecne');

const SCHEMA = require('./schema.json');

/* ----------------------------------------------------------------
   Ověřovač podmnožiny JSON Schema. Umí to, co schema.json používá,
   a nic víc.
   ---------------------------------------------------------------- */

function typSedi(hodnota, typ) {
  if (typ === 'object') return hodnota !== null && typeof hodnota === 'object' && !Array.isArray(hodnota);
  if (typ === 'array') return Array.isArray(hodnota);
  if (typ === 'integer') return Number.isInteger(hodnota);
  if (typ === 'number') return typeof hodnota === 'number' && Number.isFinite(hodnota);
  if (typ === 'string') return typeof hodnota === 'string';
  if (typ === 'boolean') return typeof hodnota === 'boolean';
  if (typ === 'null') return hodnota === null;
  return false;
}

function podleSchematu(hodnota, schema, kde, chyby) {
  if (schema.type !== undefined) {
    const typy = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!typy.some((t) => typSedi(hodnota, t))) {
      chyby.push(kde + ': očekává se ' + typy.join(' nebo ') + ', přišlo ' +
        (hodnota === null ? 'null' : typeof hodnota));
      return;
    }
  }

  if (schema.const !== undefined && hodnota !== schema.const) {
    chyby.push(kde + ': očekává se ' + JSON.stringify(schema.const) +
      ', přišlo ' + JSON.stringify(hodnota));
  }

  if (Array.isArray(schema.enum) && schema.enum.indexOf(hodnota) < 0) {
    chyby.push(kde + ': hodnota ' + JSON.stringify(hodnota) + ' není v povoleném seznamu');
  }

  if (typeof hodnota === 'string') {
    if (schema.minLength !== undefined && hodnota.length < schema.minLength) {
      chyby.push(kde + ': je kratší než ' + schema.minLength + ' znaků');
    }
    if (schema.maxLength !== undefined && hodnota.length > schema.maxLength) {
      chyby.push(kde + ': je delší než ' + schema.maxLength + ' znaků');
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(hodnota)) {
      chyby.push(kde + ': tvar nesedí, čekalo se ' + schema.pattern +
        ', přišlo ' + JSON.stringify(hodnota.slice(0, 60)));
    }
  }

  if (typeof hodnota === 'number') {
    if (schema.minimum !== undefined && hodnota < schema.minimum) {
      chyby.push(kde + ': ' + hodnota + ' je míň než ' + schema.minimum);
    }
    if (schema.maximum !== undefined && hodnota > schema.maximum) {
      chyby.push(kde + ': ' + hodnota + ' je víc než ' + schema.maximum);
    }
  }

  if (Array.isArray(hodnota)) {
    if (schema.maxItems !== undefined && hodnota.length > schema.maxItems) {
      chyby.push(kde + ': ' + hodnota.length + ' položek, strop je ' + schema.maxItems);
    }
    if (schema.items) {
      hodnota.forEach((x, i) => podleSchematu(x, schema.items, kde + '[' + i + ']', chyby));
    }
  }

  if (typSedi(hodnota, 'object')) {
    for (const klic of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        chyby.push(kde + ': chybí ' + klic);
      }
    }
    const znam = schema.properties || {};
    if (schema.additionalProperties === false) {
      for (const klic of Object.keys(hodnota)) {
        if (!Object.prototype.hasOwnProperty.call(znam, klic)) {
          chyby.push(kde + ': pole ' + klic + ' navíc, do souboru nepatří');
        }
      }
    }
    for (const klic of Object.keys(znam)) {
      if (Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        podleSchematu(hodnota[klic], znam[klic], kde + '.' + klic, chyby);
      }
    }
  }
}

/* ----------------------------------------------------------------
   Pravidla, která se do schématu zapsat nedají.
   ---------------------------------------------------------------- */

/* Zásada zadavatele: dlouhá ani střední pomlčka nikde, a to ani v souboru,
   který appka jen čte. Znaky jsou zapsané kódem, ať je tenhle soubor sám
   neobsahuje. Seznam je stejný jako v preview/build.py. */
const POMLCKY = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;
const RIDICI = /[\u0000-\u001f\u007f]/;

/* Strop na velikost souboru. Appka větší soubor zahodí podle hlavičky
   content-length (ZVENKU_BAJTU v preview/app.js), takže zapsat ho by
   znamenalo zapsat něco, co nikdo nikdy nepřečte. */
const BAJTU_STROP = 262144;

/* Stropy na čísla se schválně neopisují, berou se ze schématu. Kdyby se
   psaly i sem, rozešly by se v den, kdy někdo zvedne jen jeden z nich,
   a pravidlo o součtech by pak zastavovalo běhy bez příčiny. */
const STROP_CISLA = SCHEMA.properties.lide.items.properties.commitu.maximum;
const STROP_RADKU = SCHEMA.properties.lide.items.properties.pridano.maximum;

/** Součet, který musí sedět, ledaže se číslo useklo o strop. Useknuté
    číslo se rovná přesně stropu, takže se to pozná, a trvat na součtu
    i tam by zastavilo běh kvůli repozitáři, kde někdo commitnul milion
    vygenerovaných řádků. */
function sedi(soucet, celkem, strop) {
  return soucet === celkem || celkem === strop;
}

/** Součet čísla přes pole. */
function suma(pole, klic) {
  return (Array.isArray(pole) ? pole : []).reduce(function (a, x) {
    const h = x && x[klic];
    return a + (Number.isInteger(h) ? h : 0);
  }, 0);
}

/** Den o tolik dní dál. Počítá se v UTC, viz denZUtc v spolecne.js. */
function oDnu(denStr, dnu) {
  const ms = zDne(denStr);
  return ms === null ? '' : denZUtc(ms + dnu * 86400000);
}

/** Číslo z nadpisu. Nadpis se skládá ze slova a čísla, viz sber.js. */
function cisloZNadpisu(nadpis) {
  const m = String(nadpis).match(/#(\d{1,7})$/);
  return m ? m[1] : '';
}

/** Soulad položky: id, nadpis a odkaz musí jít složit z jednoho čísla
    a z jednoho repozitáře. Tohle je hlavní zámek proti cizímu textu. */
function soulad(polozka, druh, kde, chyby) {
  const cislo = cisloZNadpisu(polozka.nadpis);
  if (!cislo) {
    chyby.push(kde + ': z nadpisu nejde přečíst číslo, nadpis se skládá, neopisuje');
    return;
  }
  const cekaneId = polozka.repo + '#' + cislo;
  if (polozka.id !== cekaneId) {
    chyby.push(kde + ': id ' + JSON.stringify(polozka.id) + ' neodpovídá ' + cekaneId);
  }
  const cekanyOdkaz = 'https://github.com/' + polozka.repo + '/' + druh + '/' + cislo;
  if (polozka.url !== cekanyOdkaz) {
    chyby.push(kde + ': odkaz nevede na ' + cekanyOdkaz + ', odkaz se skládá, neopisuje');
  }
}

/** Všechny řetězce v dokumentu, i s cestou, kde leží. Chodí se po
    hodnotách schválně, viz pravidla() níž. */
function retezce(uzel, kde, ven) {
  const out = ven || [];
  if (typeof uzel === 'string') {
    out.push([kde, uzel]);
  } else if (Array.isArray(uzel)) {
    uzel.forEach((x, i) => retezce(x, kde + '[' + i + ']', out));
  } else if (uzel && typeof uzel === 'object') {
    for (const klic of Object.keys(uzel)) retezce(uzel[klic], kde + '.' + klic, out);
  }
  return out;
}

function jedinecne(pole, klic, kde, chyby) {
  const videne = new Set();
  pole.forEach((x, i) => {
    const h = x && x[klic];
    if (typeof h !== 'string') return;
    // U jména účtu nezáleží na velikosti písmen, takže se i duplicita
    // hledá malými. Appka to dělá stejně, viz tymZpracuj v app.js.
    const k = h.toLowerCase();
    if (videne.has(k)) chyby.push(kde + '[' + i + ']: ' + klic + ' ' + h + ' je v souboru dvakrát');
    videne.add(k);
  });
}

/** Součty a rozpady. Viz hlavička souboru: co je v souboru napsané jako
    součet, se z něj musí dát i sečíst. Chyba ve výpočtu se jinak nepozná,
    protože soubor projde schématem a čísla vypadají věrohodně. */
function soucty(data, od, doDne, chyby) {
  const lide = Array.isArray(data.lide) ? data.lide : [];
  const tydny = Array.isArray(data.tydny) ? data.tydny : [];
  const repa = Array.isArray(data.repa) ? data.repa : [];

  // Týdny jdou po sobě po sedmi dnech a začínají prvním dnem okna.
  // Díra v řadě by na obrazovce vypadala jako týden, kdy se nedělalo.
  tydny.forEach(function (t, i) {
    if (!t || typeof t.od !== 'string') return;
    const cekano = i === 0 ? od : oDnu(tydny[i - 1] && tydny[i - 1].od, 7);
    if (cekano && t.od !== cekano) {
      chyby.push('tydny[' + i + ']: začíná ' + t.od + ', čekalo se ' + cekano);
    }
  });
  if (tydny.length && doDne) {
    const posledni = tydny[tydny.length - 1];
    const konec = oDnu(posledni && posledni.od, 6);
    if (konec && (posledni.od > doDne || konec < doDne)) {
      chyby.push('tydny: poslední týden od ' + posledni.od + ' neobsahuje den běhu ' + doDne);
    }
  }

  lide.forEach(function (c, i) {
    if (!c || typeof c !== 'object') return;
    const kde = 'lide[' + i + ']';
    const ct = Array.isArray(c.tydny) ? c.tydny : [];

    // Stejné týdny jako v kořeni a ve stejném pořadí. Obrazovka je kreslí
    // vedle sebe a nemá je podle čeho párovat, když se rozejdou.
    if (ct.length !== tydny.length) {
      chyby.push(kde + ': má ' + ct.length + ' týdnů, v souboru je jich ' + tydny.length);
    } else {
      ct.forEach(function (t, j) {
        if (t && tydny[j] && t.od !== tydny[j].od) {
          chyby.push(kde + '.tydny[' + j + ']: začíná ' + t.od + ', v souboru je ' + tydny[j].od);
        }
      });
    }

    if (!sedi(suma(ct, 'commitu'), c.commitu, STROP_CISLA)) {
      chyby.push(kde + ': commitu ' + c.commitu + ', ale týdny dávají ' + suma(ct, 'commitu'));
    }
    if (!sedi(suma(ct, 'dnu'), c.dnuPrace, data.dnu)) {
      chyby.push(kde + ': dnuPrace ' + c.dnuPrace + ', ale týdny dávají ' + suma(ct, 'dnu'));
    }
    if (!sedi(suma(ct, 'pridano'), c.pridano, STROP_RADKU)) {
      chyby.push(kde + ': pridano ' + c.pridano + ', ale týdny dávají ' + suma(ct, 'pridano'));
    }
    if (!sedi(suma(ct, 'ubrano'), c.ubrano, STROP_RADKU)) {
      chyby.push(kde + ': ubrano ' + c.ubrano + ', ale týdny dávají ' + suma(ct, 'ubrano'));
    }
    if (Number.isInteger(c.dnuPrace) && Number.isInteger(data.dnu) && c.dnuPrace > data.dnu) {
      chyby.push(kde + ': dnuPrace ' + c.dnuPrace + ' je víc dní, než má celé okno');
    }

    const cr = Array.isArray(c.repa) ? c.repa : [];
    jedinecne(cr, 'repo', kde + '.repa', chyby);
    cr.forEach(function (r, j) {
      if (!r || typeof r.repo !== 'string') return;
      if (!repa.some((x) => x && x.repo === r.repo)) {
        chyby.push(kde + '.repa[' + j + ']: repozitář ' + r.repo + ' není v seznamu repozitářů');
      }
    });
    if (!sedi(suma(cr, 'commitu'), c.commitu, STROP_CISLA)) {
      chyby.push(kde + ': commitu ' + c.commitu + ', ale repozitáře dávají ' + suma(cr, 'commitu'));
    }
    if (!sedi(suma(cr, 'pridano'), c.pridano, STROP_RADKU)) {
      chyby.push(kde + ': pridano ' + c.pridano + ', ale repozitáře dávají ' + suma(cr, 'pridano'));
    }
    if (!sedi(suma(cr, 'ubrano'), c.ubrano, STROP_RADKU)) {
      chyby.push(kde + ': ubrano ' + c.ubrano + ', ale repozitáře dávají ' + suma(cr, 'ubrano'));
    }
    if (typeof c.kdy === 'string' && c.kdy && od && doDne && (c.kdy < od || c.kdy > doDne)) {
      chyby.push(kde + ': den poslední práce ' + c.kdy + ' je mimo okno ' + od + ' až ' + doDne);
    }
  });

  // Kořenové týdny se počítají z lidí, kteří v souboru zůstali, takže se
  // musí rovnat přesně. Kdyby se počítaly z toho, co se přečetlo, ukázala
  // by obrazovka součet, který se z jejích vlastních řádků nedá složit.
  tydny.forEach(function (t, i) {
    if (!t || typeof t !== 'object') return;
    let commitu = 0;
    let pridano = 0;
    let ubrano = 0;
    let lidi = 0;
    lide.forEach(function (c) {
      const x = (c && Array.isArray(c.tydny)) ? c.tydny[i] : null;
      if (!x || typeof x !== 'object') return;
      commitu += Number.isInteger(x.commitu) ? x.commitu : 0;
      pridano += Number.isInteger(x.pridano) ? x.pridano : 0;
      ubrano += Number.isInteger(x.ubrano) ? x.ubrano : 0;
      if (x.commitu > 0) lidi++;
    });
    const kde = 'tydny[' + i + ']';
    if (!sedi(commitu, t.commitu, STROP_CISLA)) {
      chyby.push(kde + ': commitu ' + t.commitu + ', ale lidé dávají ' + commitu);
    }
    if (!sedi(pridano, t.pridano, STROP_RADKU)) {
      chyby.push(kde + ': pridano ' + t.pridano + ', ale lidé dávají ' + pridano);
    }
    if (!sedi(ubrano, t.ubrano, STROP_RADKU)) {
      chyby.push(kde + ': ubrano ' + t.ubrano + ', ale lidé dávají ' + ubrano);
    }
    if (t.lidi !== lidi) {
      chyby.push(kde + ': lidi ' + t.lidi + ', ale commit má ten týden ' + lidi + ' lidí');
    }
  });

  repa.forEach(function (r, i) {
    if (!r || typeof r !== 'object') return;
    const kde = 'repa[' + i + ']';
    let commitu = 0;
    let pridano = 0;
    let ubrano = 0;
    lide.forEach(function (c) {
      for (const x of (c && Array.isArray(c.repa)) ? c.repa : []) {
        if (!x || x.repo !== r.repo) continue;
        commitu += Number.isInteger(x.commitu) ? x.commitu : 0;
        pridano += Number.isInteger(x.pridano) ? x.pridano : 0;
        ubrano += Number.isInteger(x.ubrano) ? x.ubrano : 0;
      }
    });
    // Tady se rovnat nemusí: za repozitář se počítají i lidé, kteří se do
    // tabulky nevešli. Vyšší součet přes lidi než za repozitář je ale
    // vždycky chyba ve výpočtu, protože každý commit patří do jednoho
    // repozitáře.
    if (commitu > r.commitu && r.commitu !== STROP_CISLA) {
      chyby.push(kde + ': lidé mají dohromady ' + commitu + ' commitů, za repozitář je jich ' + r.commitu);
    }
    if (pridano > r.pridano && r.pridano !== STROP_RADKU) {
      chyby.push(kde + ': lidé mají dohromady ' + pridano + ' přidaných řádků, za repozitář ' + r.pridano);
    }
    if (ubrano > r.ubrano && r.ubrano !== STROP_RADKU) {
      chyby.push(kde + ': lidé mají dohromady ' + ubrano + ' ubraných řádků, za repozitář ' + r.ubrano);
    }
    // Repozitář, na který se nedosáhlo, musí být celý na nule. Kdyby v něm
    // stálo číslo, tvrdil by soubor něco o práci, o které nic neví.
    if (r.stav === 'chybi') {
      for (const klic of ['commitu', 'pridano', 'ubrano', 'pr', 'prSloucenych',
        'prZavrenych', 'revizi', 'issues', 'issuesZavrenych', 'lidi']) {
        if (r[klic]) chyby.push(kde + ': stav chybi, ale ' + klic + ' není nula');
      }
      if (r.kdy) chyby.push(kde + ': stav chybi, ale kdy není prázdné');
    }
  });

  // Každá položka musí patřit do repozitáře, který je v seznamu. Jinak by
  // se na obrazovce objevil odkaz do repozitáře, o kterém soubor mlčí.
  for (const klic of ['pr', 'sloucene', 'issues']) {
    for (const [j, x] of (Array.isArray(data[klic]) ? data[klic] : []).entries()) {
      if (!x || typeof x.repo !== 'string') continue;
      if (!repa.some((r) => r && r.repo === x.repo)) {
        chyby.push(klic + '[' + j + ']: repozitář ' + x.repo + ' není v seznamu repozitářů');
      }
    }
  }
}

function pravidla(data, chyby) {
  if (!data || typeof data !== 'object') return;

  if (typeof data.vzniklo === 'string') {
    // Zítřek se povoluje kvůli pásmu: práce běží v UTC, já se dívám
    // v našem čase, a rozdíl o den by jinak zastavil běh po půlnoci.
    const zitra = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    if (data.vzniklo > zitra) {
      chyby.push('vzniklo: datum ' + data.vzniklo + ' je z budoucnosti');
    }
  }

  // Okno. Musí se dát přečíst z obou konců stejně, protože obrazovka
  // píše jednou "od 6. 7." a jednou "za 37 dní" a nesmí si odporovat.
  const od = typeof data.od === 'string' ? data.od : '';
  const doDne = typeof data.vzniklo === 'string' ? data.vzniklo : '';
  if (od && doDne) {
    const ms = zDne(od);
    if (ms === null || new Date(ms).getUTCDay() !== 0) {
      chyby.push('od: ' + od + ' není neděle, a týden v souboru začíná nedělí');
    }
    if (od > doDne) chyby.push('od: ' + od + ' je až za dnem běhu ' + doDne);
    else if (data.dnu !== rozdilDnu(od, doDne) + 1) {
      chyby.push('dnu: ' + data.dnu + ' neodpovídá oknu od ' + od + ' do ' + doDne +
        ', tedy ' + (rozdilDnu(od, doDne) + 1) + ' dnům');
    }
  }

  if (Array.isArray(data.lide)) jedinecne(data.lide, 'gh', 'lide', chyby);
  if (Array.isArray(data.pr)) jedinecne(data.pr, 'id', 'pr', chyby);
  if (Array.isArray(data.sloucene)) jedinecne(data.sloucene, 'id', 'sloucene', chyby);
  if (Array.isArray(data.issues)) jedinecne(data.issues, 'id', 'issues', chyby);
  if (Array.isArray(data.repa)) jedinecne(data.repa, 'repo', 'repa', chyby);
  if (Array.isArray(data.tydny)) jedinecne(data.tydny, 'od', 'tydny', chyby);

  if (Array.isArray(data.pr)) {
    data.pr.forEach((p, i) => {
      if (p && typeof p === 'object') soulad(p, 'pull', 'pr[' + i + ']', chyby);
    });
  }
  if (Array.isArray(data.sloucene)) {
    data.sloucene.forEach((p, i) => {
      if (!p || typeof p !== 'object') return;
      soulad(p, 'pull', 'sloucene[' + i + ']', chyby);
      // Sloučený pull request nemůže být zároveň otevřený. Kdyby se to
      // stalo, počítal by se objem dvakrát a report by lhal nahoru.
      if (Array.isArray(data.pr) && data.pr.some((x) => x && x.id === p.id)) {
        chyby.push('sloucene[' + i + ']: ' + p.id + ' je zároveň v otevřených');
      }
      if (typeof p.kdy === 'string' && od && doDne) {
        if (p.kdy < od || p.kdy > doDne) {
          chyby.push('sloucene[' + i + ']: sloučeno ' + p.kdy + ', to je mimo okno ' +
            od + ' až ' + doDne);
        } else if (p.dnu !== rozdilDnu(p.kdy, doDne)) {
          chyby.push('sloucene[' + i + ']: dnu ' + p.dnu + ' neodpovídá dni sloučení ' + p.kdy);
        }
      }
    });
  }
  if (Array.isArray(data.issues)) {
    data.issues.forEach((x, i) => {
      if (x && typeof x === 'object') soulad(x, 'issues', 'issues[' + i + ']', chyby);
    });
  }

  soucty(data, od, doDne, chyby);

  // Poslední síto přes celý soubor. Vzory u jednotlivých polí jsou
  // přísnější, tohle je pojistka pro den, kdy někdo některý z nich
  // povolí a nedomyslí, co tím pouští dovnitř.
  //
  // Chodí se po hodnotách, ne po složeném textu, a je to podstatné:
  // JSON.stringify zapíše řídicí znak jako zápis se zpětným lomítkem,
  // tedy jako šest obyčejných znaků, a hledat ho v tom výsledku by
  // nenašlo nikdy nic.
  for (const [kde, hodnota] of retezce(data, 'tym.json')) {
    if (POMLCKY.test(hodnota)) chyby.push(kde + ': je v tom pomlčka, viz zásada v CLAUDE.md');
    if (RIDICI.test(hodnota)) chyby.push(kde + ': je v tom řídicí znak');
  }

  const text = JSON.stringify(data);
  const bajtu = Buffer.byteLength(text, 'utf8');
  if (bajtu > BAJTU_STROP) {
    chyby.push('soubor má ' + bajtu + ' bajtů, appka nad ' + BAJTU_STROP + ' nečte');
  }
}

/** Vrací pole chyb. Prázdné pole znamená, že se smí zapisovat. */
function over(data) {
  const chyby = [];
  podleSchematu(data, SCHEMA, 'tym.json', chyby);
  pravidla(data, chyby);
  return chyby;
}

function overSoubor(soubor) {
  let data;
  try {
    data = nacti(soubor);
  } catch (e) {
    return ['soubor ' + soubor + ' nejde přečíst jako JSON: ' + e.message];
  }
  return over(data);
}

function main() {
  const soubor = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const chyby = overSoubor(soubor);

  if (chyby.length) {
    console.error('Tým: ' + soubor + ' neprošel, ' + chyby.length + ' chyb:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  const data = nacti(soubor);
  console.log('Tým: ' + soubor + ' je v pořádku, ' + data.repa.length + ' repozitářů, ' +
    data.lide.length + ' lidí, ' + data.tydny.length + ' týdnů, ' + data.pr.length +
    ' otevřených PR, ' + data.sloucene.length + ' sloučených, ' +
    data.issues.length + ' issues.');
}

if (require.main === module) main();

module.exports = {
  over, overSoubor, podleSchematu, soulad, soucty, sedi, suma,
  BAJTU_STROP, STROP_CISLA, STROP_RADKU,
};
