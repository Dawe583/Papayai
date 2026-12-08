/* Definice korpusu ceskych uctenek. Kazdy receipt je datova struktura -
   z tehoz zdroje se generuje PNG (render) i ground truth JSON, takze se
   nikdy nemuzou rozejít. Polozky se zadavaji s cenou vcetne DPH a sazbou;
   DPH rozpis na uctence se pocita (lib/vat.js) stejne jako na realne
   uctence a ground truth vatRate/vatAmount z nej vychazi. */
import { fmtCzk } from './lib/render.js';
import { vatBreakdown, extractionTruth, round2 } from './lib/vat.js';

/* Radek polozky: nazev vlevo, cena vpravo. */
function itemLine(name, price) {
  return { type: 'cols', left: name, right: fmtCzk(price) };
}

/* Detail mnozstvi odsazeny - jako na skutecnych uctenkach. */
function qtyLine(text) {
  return { type: 'left', text: '  ' + text };
}

/* DPH rozpis jako monospace tabulka na pevnych pozicich. widthChars
   musi byt dost siroky - jinak se sloupce prekryji, coz je validni
   vizualni stav (realne uctenky byvaji stlacene). */
function vatTable(rows, widthChars) {
  const ops = [];
  ops.push({ type: 'rule' });
  // hlavicka: sazba vlevo, zaklad/dph/celkem napravo v pevnych sloupcich
  const w = widthChars;
  const colW = Math.floor(w / 4);
  const pad = (s, width) => {
    s = String(s);
    return s.length >= width ? s.slice(0, width) : ' '.repeat(width - s.length) + s;
  };
  ops.push({
    type: 'left',
    text: 'DPH' + pad('ZAKLAD', colW) + pad('DPH', colW) + pad('CELKEM', colW).slice(0, Math.max(0, w - 3 - colW * 2)),
  });
  for (const r of rows) {
    ops.push({
      type: 'left',
      text:
        String(r.rate) + '%' +
        pad(fmtCzk(r.base), colW - 1) +
        pad(fmtCzk(r.vat), colW) +
        pad(fmtCzk(r.total), colW),
    });
  }
  return ops;
}

function buildReceipt(def) {
  const items = def.items;
  const amount = round2(items.reduce((s, it) => s + it.total, 0));
  const vatRows = def.noVat ? [] : vatBreakdown(items);
  const truth = extractionTruth(vatRows);
  return { def, items, amount, vatRows, truth };
}

/* Kazdy receipt: meta (soubor, layout volby), ops builder dostava
   spoctene hodnoty, takze cisla na uctence jsou vzdy konzistentni. */
const RECEIPTS = [
  {
    file: 'albert-supermarket',
    layout: { widthChars: 42, scale: 3, noise: 0.5, seed: 11 },
    merchant: 'Albert Ceska republika, s.r.o.',
    dateIso: '2026-11-28',
    items: [
      { name: 'CHLEB CONSUMO 500G', total: 39.9, rate: 12 },
      { name: 'MLÉKO PLNOTUČNÉ 1L', total: 55.8, rate: 12, qty: '2 X 27,90' },
      { name: 'VEJCE ČERSTVÁ M 10KS', total: 54.9, rate: 12 },
      { name: 'BANANY 1KG', total: 39.9, rate: 12 },
      { name: 'JOGURT BÍLÝ 145G', total: 44.7, rate: 12, qty: '3 X 14,90' },
      { name: 'JAR NA NÁDOBÍ 750ML', total: 89.9, rate: 21 },
      { name: 'TOALETNÍ PAPÍR 8KS', total: 129.9, rate: 21 },
    ],
    ops(v) {
      const ops = [
        { type: 'inverted', text: 'ALBERT' },
        { type: 'gap' },
        { type: 'center', text: 'ALBERT ČESKÁ REPUBLIKA, S.R.O.' },
        { type: 'center', text: 'VÁCLAVSKÉ NÁMĚSTÍ 12, PRAHA 1' },
        { type: 'center', text: 'IČO: 25167783  DIČ: CZ25167783' },
        { type: 'rule' },
        { type: 'cols', left: 'DATUM: 28.11.2026 14:32', right: '' },
        { type: 'cols', left: 'C. UCT.: 004512', right: 'KASA: 7' },
        { type: 'rule' },
      ];
      for (const it of this.items) {
        ops.push(itemLine(it.name, it.total));
        if (it.qty) ops.push(qtyLine(it.qty));
      }
      ops.push(
        { type: 'rule' },
        { type: 'cols', left: 'CELKEM', right: fmtCzk(v.amount) + ' Kc' },
        { type: 'cols', left: 'PLATBA KARTOU', right: fmtCzk(v.amount) + ' Kc' },
        ...vatTable(v.vatRows, this.layout.widthChars),
        { type: 'rule' },
        { type: 'center', text: 'DĚKUJEME ZA NÁKUP' },
        { type: 'gap' },
        { type: 'barcode', seed: 101 },
      );
      return ops;
    },
    note: 'Supermarket, sazby 12/21 - vitekem je 21% (vyssi castka DPH)',
  },
  {
    file: 'hostinec-restaurace',
    layout: { widthChars: 40, scale: 3, noise: 0.7, seed: 23, dotMatrix: true },
    merchant: 'Hostinec U Zlate Husy',
    dateIso: '2026-12-03',
    items: [
      { name: 'SVÍČKOVÁ NA SMETANĚ', total: 185.0, rate: 12 },
      { name: 'HOVĚZÍ GULÁŠ, KNEDLÍK', total: 175.0, rate: 12 },
      { name: 'KÁVA ESPRESSO', total: 130.0, rate: 12, qty: '2 X 65,00' },
      { name: 'PIVO PLZEŇ 0,5L', total: 110.0, rate: 21, qty: '2 X 55,00' },
      { name: 'VÍNO BÍLÉ 0,2L', total: 75.0, rate: 21 },
    ],
    ops(v) {
      const ops = [
        { type: 'center', text: 'HOSTINEC U ZLATÉ HUSY' },
        { type: 'center', text: 'KARLOVA 8, PRAHA 1' },
        { type: 'center', text: 'IČO: 48125603 DIČ: CZ48125603' },
        { type: 'gap' },
        { type: 'cols', left: 'STUL: 7', right: 'ČÍŠNÍK: 2' },
        { type: 'cols', left: 'Č. ÚČTENKY: 2026/8841', right: '' },
        { type: 'left', text: 'DATUM: 3. 12. 2026  19:47' },
        { type: 'rule' },
      ];
      for (const it of this.items) {
        ops.push(itemLine(it.name, it.total));
        if (it.qty) ops.push(qtyLine(it.qty));
      }
      ops.push(
        { type: 'rule' },
        { type: 'cols', left: 'CELKEM K ZAPLACENÍ', right: fmtCzk(v.amount) + ' Kc' },
        ...vatTable(v.vatRows, this.layout.widthChars),
        { type: 'rule' },
        { type: 'left', text: 'PLATBA: HOTOVE' },
        { type: 'center', text: 'DĚKUJEME ZA VAŠI NÁVŠTĚVU' },
      );
      return ops;
    },
    note: 'Restaurace s rozkladem 12% jidlo / 21% alkohol - vitekem 12%. Datum s mezerami.',
  },
  {
    file: 'orlen-benzina',
    layout: { widthChars: 32, scale: 4, noise: 0.4, seed: 37 },
    merchant: 'ORLEN',
    dateIso: '2026-12-05',
    items: [
      { name: 'NATURAL 95', total: 1647.42, rate: 21, qty: '42,350 L X 38,90' },
      { name: 'OSTŘIKOVAČ ZIMNÍ 5L', total: 149.0, rate: 21 },
    ],
    ops(v) {
      const ops = [
        { type: 'center', text: 'ORLEN' },
        { type: 'center', text: 'ORLEN ČESKÁ REPUBLIKA SRO' },
        { type: 'center', text: 'CST 4012 BRNO-JIH' },
        { type: 'center', text: 'IČO: 27763391' },
        { type: 'rule' },
      ];
      for (const it of this.items) {
        ops.push(itemLine(it.name, it.total));
        if (it.qty) ops.push(qtyLine(it.qty));
      }
      ops.push(
        { type: 'rule' },
        { type: 'cols', left: 'CELKEM', right: fmtCzk(v.amount) + ' Kc' },
        { type: 'cols', left: 'KARTA VISA', right: fmtCzk(v.amount) + ' Kc' },
        { type: 'gap' },
      );
      // u benzinek byva kompaktni DPH radek misto tabulky
      const r21 = v.vatRows[0];
      ops.push(
        { type: 'left', text: 'DPH 21%: ZAKLAD ' + fmtCzk(r21.base) },
        { type: 'left', text: 'DAŇ ' + fmtCzk(r21.vat) + ', CELKEM ' + fmtCzk(r21.total) },
        { type: 'rule' },
        { type: 'left', text: '05.12.2026 07:18  TRN: 88213' },
        { type: 'center', text: 'DĚKUJEME, ORLEN' },
        { type: 'barcode', seed: 202 },
      );
      return ops;
    },
    note: 'Benzinka, uzká uctenka velkym fontem, jedna sazba 21%, castka pres 1000 s mezerou.',
  },
  {
    file: 'alza-eshop',
    layout: { widthChars: 48, scale: 2, noise: 0.3, seed: 51, tint: [250, 250, 250] },
    merchant: 'Alza.cz',
    dateIso: '2026-12-06',
    items: [
      { name: 'LOGITECH MX MASTER 3S', total: 2490.0, rate: 21 },
      { name: 'USB-C HUB 7V1', total: 749.0, rate: 21 },
      { name: 'DOPRAVA - ALZABOX', total: 0.0, rate: 21 },
    ],
    ops(v) {
      const ops = [
        { type: 'inverted', text: 'ALZA.CZ' },
        { type: 'gap' },
        { type: 'center', text: 'POTVRZENÍ OBJEDNÁVKY Č. 7245189' },
        { type: 'center', text: 'ALZA.CZ A.S., JANKOVCOVA 1522/53' },
        { type: 'center', text: 'IČO: 27082440 DIČ: CZ27082440' },
        { type: 'rule' },
        { type: 'cols', left: 'DATUM: 2026-12-06', right: 'PLATBA: KARTOU ONLINE' },
        { type: 'rule' },
      ];
      for (const it of this.items) {
        ops.push(itemLine(it.name, it.total));
      }
      const r21 = v.vatRows[0];
      ops.push(
        { type: 'rule' },
        { type: 'cols', left: 'CELKEM KC', right: fmtCzk(v.amount) },
        { type: 'cols', left: 'ZAPLACENO', right: fmtCzk(v.amount) },
        { type: 'gap' },
        { type: 'left', text: 'ROZPIS DPH:' },
        { type: 'cols', left: '  SAZBA 21%, ZAKLAD ' + fmtCzk(r21.base), right: 'DPH ' + fmtCzk(r21.vat) },
        { type: 'rule' },
        { type: 'center', text: 'DĚKUJEME ZA OBJEDNÁVKU' },
        { type: 'center', text: 'REKLAMACE: WWW.ALZA.CZ/PODPORA' },
      );
      return ops;
    },
    note: 'E-shop potvrzeni - ISO datum, castka s mezerou "3 239,00", tisicove rozdelovace.',
  },
  {
    file: 'vecerka-bez-dph',
    layout: { widthChars: 36, scale: 3, noise: 0.8, seed: 67, bold: true, tint: [251, 247, 238] },
    merchant: 'Vecerka Nonstop',
    dateIso: '2026-12-07',
    noVat: true,
    items: [
      { name: 'ROHLÍKY 4KS', total: 15.6, rate: 0 },
      { name: 'PARÍŽSKÝ SALÁM 100G', total: 45.9, rate: 0 },
      { name: 'CHIPSY PAPRIKA 130G', total: 38.5, rate: 0 },
      { name: 'ENERGY DRINK 500ML', total: 42.9, rate: 0 },
      { name: 'ZVYKACKY', total: 46.6, rate: 0 },
    ],
    ops(v) {
      const ops = [
        { type: 'center', text: 'VEČERKA NONSTOP' },
        { type: 'center', text: 'LIDICKA 22, PRAHA 5' },
        { type: 'gap' },
        { type: 'left', text: '7.12.2026 22:14' },
        { type: 'rule', ch: '=' },
      ];
      for (const it of this.items) {
        ops.push(itemLine(it.name, it.total));
      }
      ops.push(
        { type: 'rule', ch: '=' },
        { type: 'cols', left: 'CELKEM', right: fmtCzk(v.amount) },
        { type: 'cols', left: 'HOTOVE', right: fmtCzk(200.0) },
        { type: 'cols', left: 'VRACENO', right: fmtCzk(round2(200.0 - v.amount)) },
        { type: 'rule', ch: '-' },
        { type: 'center', text: 'DĚKUJEME A ZVEME ZNOVU' },
      );
      return ops;
    },
    note: 'Maly obchod bez rozpisu DPH - vatRate i vatAmount maji vyjit null.',
  },
  {
    file: 'kavarna-stepana',
    layout: { widthChars: 34, scale: 3, noise: 0.6, seed: 83, dotMatrix: true },
    merchant: 'Kavarna U Stepana',
    dateIso: '2026-12-06',
    items: [
      { name: 'ESPRESSO', total: 65.0, rate: 12 },
      { name: 'CAPPUCCINO', total: 85.0, rate: 12 },
      { name: 'FLAT WHITE', total: 95.0, rate: 12 },
      { name: 'CHEESECAKE', total: 120.0, rate: 12 },
    ],
    ops(v) {
      const ops = [
        { type: 'center', text: 'KAVÁRNA U ŠTĚPÁNA' },
        { type: 'center', text: 'ŠÁŠANKOVA 4, PRAHA 7' },
        { type: 'center', text: 'IČO: 09241877' },
        { type: 'rule', ch: '-' },
        { type: 'left', text: '6. 12. 2026 09:41' },
        { type: 'left', text: 'OBJEDNÁVKA: 118' },
        { type: 'rule', ch: '-' },
      ];
      for (const it of this.items) {
        ops.push(itemLine(it.name, it.total));
      }
      const r12 = v.vatRows[0];
      ops.push(
        { type: 'rule', ch: '-' },
        { type: 'cols', left: 'CELKEM', right: fmtCzk(v.amount) + ' Kc' },
        { type: 'cols', left: 'KARTA', right: fmtCzk(v.amount) + ' Kc' },
        { type: 'left', text: 'DPH 12% Z ' + fmtCzk(r12.base) + ' = ' + fmtCzk(r12.vat) },
        { type: 'rule', ch: '-' },
        { type: 'center', text: 'PŘÍJEMNÝ DEN' },
        { type: 'barcode', seed: 303 },
      );
      return ops;
    },
    note: 'Kavarna, jehlickovy font, jedna sazba 12%, datum s mezerami.',
  },
];

export function corpus() {
  return RECEIPTS.map((def) => {
    const v = buildReceipt(def);
    const ops = def.ops(v);
    return {
      file: def.file,
      layout: def.layout,
      merchant: def.merchant,
      dateIso: def.dateIso,
      amount: v.amount,
      vatRows: v.vatRows,
      truth: v.truth,
      ops,
      note: def.note,
    };
  });
}
