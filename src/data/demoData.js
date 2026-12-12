/* Demo dataset pro prazdny workspace: jedno tlacitko naplni aplikaci
   realistickymi daty ceskeho freelancera, aby sly prozkoumat grafy, kanban,
   cash flow i fakturace. Bezpečnostni invarianty:

   1. Viditelne jen kdyz je workspace PRAZDNY (zadne riziko pro realna data).
   2. Kazdy zaznam nese data.demo === true - wipe odstrani PRESNE tyto zaznamy,
      cizí (realna) data se nikdy nedotkne.
   3. Data jsou vzdy relativni k "dnes" - demo nestárne.

   Vazby (zakazka/klient/faktura) se resi az pri vkladani, protoze store
   generuje vlastni id - builder proto vraci zaznamy se SYMBOLICKYMI klici
   (key) a loader je premapuje na realna id ve vlnach. */

export const DEMO_FLAG = "demo";

function isoOffset(today, offsetDays) {
  const dt = new Date(today + "T12:00:00");
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

export function isDemoRecord(rec) {
  return Boolean(rec && rec.data && rec.data[DEMO_FLAG] === true);
}

/* Vraci { clients, jobs, invoices, payments, tasks, subscriptions, contracts }
   kde kazdy radek ma navic polozku key pro symbolicke reference:
   job.clientKey, invoice.jobKey/clientKey, payment.invoiceKey.
   today = "YYYY-MM-DD". */
export function buildDemoDataset(today) {
  const d = (offset) => isoOffset(today, offset);

  const clients = [
    {
      key: "cli-ateso",
      jmeno: "Ateso Systems s.r.o.",
      kontakt: "Ing. Petr Ates",
      mesto: "Praha",
      web: "ateso.example",
      email: "invoices@ateso.example",
      telefon: "+420 777 111 222",
      data: { demo: true, poznamka: "Retainer klient - mesicni udrzba", web: "ateso.example", ico: "05277891", dic: "CZ05277891" },
    },
    {
      key: "cli-kavarna",
      jmeno: "Kavárna U Lišky",
      kontakt: "Jana Lišková",
      mesto: "Brno",
      web: "ulisky.example",
      email: "majitel@ulisky.example",
      telefon: "+420 605 333 444",
      data: { demo: true, web: "ulisky.example" },
    },
    {
      key: "cli-martin",
      jmeno: "Martin Dvořák",
      kontakt: "Martin Dvořák",
      mesto: "Ostrava",
      email: "martin.dvorak@example.com",
      telefon: "+420 731 555 666",
      data: { demo: true },
    },
  ];

  const jobs = [
    {
      key: "job-web-ateso",
      nazev: "Redesign webu Ateso",
      faze: 4,
      cena: 85000,
      clientKey: "cli-ateso",
      termin: d(14),
      zaloha: 25000,
      data: { demo: true, popis: "Kompletni redesign korporatniho webu" },
    },
    {
      key: "job-eshop-kavarna",
      nazev: "E-shop pro kavárnu",
      faze: 2,
      cena: 45000,
      clientKey: "cli-kavarna",
      termin: d(30),
      data: { demo: true, popis: "Nabidka na eshop s rozvozem" },
    },
    {
      key: "job-portfolio-martin",
      nazev: "Portfolio Martin Dvořák",
      faze: 6,
      cena: 28000,
      clientKey: "cli-martin",
      termin: d(-8),
      data: { demo: true, popis: "Osobni portfolio - dokonceno a zaplaceno" },
    },
    {
      key: "job-migrace-ateso",
      nazev: "Firebase migrace Ateso",
      faze: 5,
      cena: 35000,
      clientKey: "cli-ateso",
      termin: d(7),
      data: { demo: true, popis: "Migrace backendu na Firebase" },
    },
  ];

  const invoices = [
    {
      key: "inv-zaloha-ateso",
      cislo: "ZAL 2026/001",
      stav: "paid",
      mena: "CZK",
      castka: 25000,
      vystaveno: d(-24),
      splatnost: d(-10),
      zaplaceno: d(-10),
      clientKey: "cli-ateso",
      jobKey: "job-web-ateso",
      data: { demo: true, deposit: true, popis: "Záloha na redesign webu" },
    },
    {
      key: "inv-portfolio-final",
      cislo: "2026/014",
      stav: "paid",
      mena: "CZK",
      castka: 28000,
      vystaveno: d(-12),
      splatnost: d(2),
      zaplaceno: d(-5),
      clientKey: "cli-martin",
      jobKey: "job-portfolio-martin",
      data: { demo: true, popis: "Finální faktura - portfolio" },
    },
    {
      key: "inv-migrace-dilci",
      cislo: "2026/015",
      stav: "sent",
      mena: "CZK",
      castka: 20000,
      vystaveno: d(-3),
      splatnost: d(11),
      clientKey: "cli-ateso",
      jobKey: "job-migrace-ateso",
      data: { demo: true, popis: "Dílčí splátka - migrace" },
    },
    {
      key: "inv-konzultace-kavarna",
      cislo: "2026/011",
      stav: "sent",
      mena: "CZK",
      castka: 15000,
      vystaveno: d(-20),
      splatnost: d(-6),
      clientKey: "cli-kavarna",
      data: { demo: true, popis: "Konzultace a audit webu" },
    },
    {
      key: "inv-retainer-ateso",
      cislo: "2026/016",
      stav: "sent",
      mena: "CZK",
      castka: 8000,
      vystaveno: d(0),
      splatnost: d(14),
      clientKey: "cli-ateso",
      contractKey: "con-ateso-retainer",
      data: { demo: true, popis: "Měsíční retainer - údržba" },
    },
    /* Starsi zaplacene faktury: cash flow graf a trendove widgety potrebuji
       historii pres tydny/mesice, jinak demo vypada prazdne. Ke kazde parujici
       platba - osiroma platba by v integrity reportu vypadala jako problem. */
    {
      key: "inv-retainer-predchozi",
      cislo: "2026/009",
      stav: "paid",
      mena: "CZK",
      castka: 8000,
      vystaveno: d(-35),
      splatnost: d(-21),
      zaplaceno: d(-33),
      clientKey: "cli-ateso",
      data: { demo: true, popis: "Měsíční retainer - údržba" },
    },
    {
      key: "inv-web-milestone",
      cislo: "2026/007",
      stav: "paid",
      mena: "CZK",
      castka: 40000,
      vystaveno: d(-48),
      splatnost: d(-34),
      zaplaceno: d(-36),
      clientKey: "cli-ateso",
      jobKey: "job-web-ateso",
      data: { demo: true, popis: "Milestone 1 - analýza a wireframes" },
    },
  ];

  const payments = [
    {
      key: "pay-zaloha",
      castka: 25000,
      zaplaceno: d(-10),
      popis: "Záloha redesign webu Ateso",
      invoiceKey: "inv-zaloha-ateso",
      data: { demo: true },
    },
    {
      key: "pay-portfolio",
      castka: 28000,
      zaplaceno: d(-5),
      popis: "Portfolio Martin Dvořák - finální",
      invoiceKey: "inv-portfolio-final",
      data: { demo: true },
    },
    {
      key: "pay-retainer-predchozi",
      castka: 8000,
      zaplaceno: d(-33),
      popis: "Retainer Ateso - listopad",
      invoiceKey: "inv-retainer-predchozi",
      data: { demo: true },
    },
    {
      key: "pay-web-milestone",
      castka: 40000,
      zaplaceno: d(-36),
      popis: "Milestone 1 - redesign webu Ateso",
      invoiceKey: "inv-web-milestone",
      data: { demo: true },
    },
    /* Vydaje: bez nich je burn rate nulovy a Runway ring ukazuje "No data".
       Realisticky freelance mix - software, coworking, hardware. */
    {
      key: "pay-figma",
      castka: 450,
      zaplaceno: d(-1),
      popis: "Figma Professional - předplatné",
      type: "expense",
      data: { demo: true },
    },
    {
      key: "pay-vercel",
      castka: 600,
      zaplaceno: d(0),
      popis: "Vercel Pro - hosting",
      type: "expense",
      data: { demo: true },
    },
    {
      key: "pay-cowork",
      castka: 3500,
      zaplaceno: d(-2),
      popis: "Coworking - měsíční členství",
      type: "expense",
      data: { demo: true },
    },
    {
      key: "pay-macbook",
      castka: 2800,
      zaplaceno: d(-20),
      popis: "MacBook - splátka",
      type: "expense",
      data: { demo: true },
    },
  ];

  const deadlines = [
    {
      key: "task-homepage",
      text: "Odeslat návrh homepage Ateso",
      deadline: d(2),
      hotovo: false,
      data: { demo: true },
    },
    {
      key: "task-uctarni",
      text: "Připravit podklady pro účetní",
      deadline: d(5),
      hotovo: false,
      data: { demo: true },
    },
    {
      key: "task-dph",
      text: "Přiznání k DPH - kontrolní hlášení",
      deadline: d(-1),
      hotovo: true,
      data: { demo: true },
    },
    {
      key: "task-eshop-wireframe",
      text: "Wireframe e-shopu pro kavárnu",
      deadline: d(-4),
      hotovo: true,
      data: { demo: true },
    },
  ];

  const subscriptions = [
    {
      key: "sub-figma",
      nazev: "Figma Professional",
      castka: 450,
      interval: "monthly",
      dalsi: d(9),
      data: { demo: true },
    },
    {
      key: "sub-vercel",
      nazev: "Vercel Pro",
      castka: 600,
      interval: "monthly",
      dalsi: d(17),
      data: { demo: true },
    },
  ];

  const contracts = [
    {
      key: "con-ateso-retainer",
      nazev: "Ateso - měsíční údržba",
      clientKey: "cli-ateso",
      castka: 8000,
      cyklus: "monthly",
      aktivni: true,
      zacatek: d(-60),
      data: {
        demo: true,
        recurring: true,
        repeatCycle: "monthly",
        repeatDay: 1,
      },
    },
  ];

  const promises = [
    {
      key: "prom-ateso-report",
      co: "Poslat týdenní status report redesignu",
      termin: d(-2),
      splneno: true,
      clientKey: "cli-ateso",
      data: { demo: true },
    },
    {
      key: "prom-kavarna-nabidka",
      co: "Dodat cenovou nabídku na e-shop",
      termin: d(3),
      splneno: false,
      clientKey: "cli-kavarna",
      data: { demo: true },
    },
  ];

  const activities = [
    {
      key: "act-pay-zaloha",
      typ: "payment_received",
      text: "Záloha ZAL 2026/001 zaplacena - CZK 25,000",
      datum: d(-10),
      clientKey: "cli-ateso",
      data: { demo: true },
    },
    {
      key: "act-inv-final",
      typ: "invoice_created",
      text: "Faktura 2026/014 vystavena - CZK 28,000",
      datum: d(-12),
      clientKey: "cli-martin",
      data: { demo: true },
    },
    {
      key: "act-pay-portfolio",
      typ: "payment_received",
      text: "Faktura 2026/014 zaplacena - CZK 28,000",
      datum: d(-6),
      clientKey: "cli-martin",
      data: { demo: true },
    },
    {
      key: "act-inv-kavarna",
      typ: "invoice_created",
      text: "Faktura 2026/011 vystavena - CZK 15,000",
      datum: d(-20),
      clientKey: "cli-kavarna",
      data: { demo: true },
    },
  ];

  const leads = [
    {
      key: "lead-czechpost",
      jmeno: "Tereza Malá",
      firma: "Logistika Plus s.r.o.",
      stav: "meeting",
      hodnota: 120000,
      kontakt: "tereza.mala@logplus.example",
      data: { demo: true, nextContactAt: d(2), nextContactNote: "Představit referenční projekty" },
    },
    {
      key: "lead-hotel",
      jmeno: "Karel Hrubeš",
      firma: "Hotel U Jezera",
      stav: "replied",
      hodnota: 65000,
      kontakt: "karel@ujezere.example",
      data: { demo: true, nextContactAt: d(4), nextContactNote: "Poslat finální nabídku webu" },
    },
    {
      key: "lead-fitness",
      jmeno: "Marek Vrba",
      firma: "Fitness Centrum Vrba",
      stav: "new",
      hodnota: 30000,
      data: { demo: true },
    },
  ];

  const proposals = [
    {
      key: "prop-logistika",
      nazev: "Intranet pro Logistika Plus",
      stav: "sent",
      castka: 120000,
      klient: null,
      platnost: d(21),
      data: { demo: true, nazev: "Intranet pro Logistika Plus", castka: 120000, stav: "sent", platnost: d(21) },
    },
  ];

  /* Majetek pro showcase modulu Assets: notebook v polovine odpisu -
     registr rovnou ukaze progress bar, zustatkovou cenu a letosni odpoctat. */
  const assets = [
    {
      key: "asset-mbp",
      nazev: "MacBook Pro 14",
      cena: 64990,
      porizeno: d(-400),
      let: 3,
      data: { demo: true, skupina: 1, poznamka: "Hlavni pracovni stroj" },
    },
    {
      key: "asset-sony",
      nazev: "Fotak Sony A7 IV",
      cena: 62000,
      porizeno: d(-700),
      let: 3,
      data: { demo: true, skupina: 1, poznamka: "Produktove foceni pro klienty" },
    },
  ];
  return { clients, jobs, invoices, payments, deadlines, promises, subscriptions, contracts, activities, leads, proposals, assets };
}

/* Poradi vln vkladani: nezavisle kolekce napred, pak jobs (potrebuji client
   id), pak invoices (potrebuji job+client id), nakonec payments (potrebuji
   invoice id). Loader v kazde vlne premapuje symbolicke klice na realna id
   z vysledku addRecords (vraci vytvorene zaznamy ve stejnem poradi). */
export const DEMO_LOAD_WAVES = [
  { collection: "clients", key: "clients" },
  { collection: "assets", key: "assets" },
  { collection: "deadlines", key: "deadlines" },
  { collection: "promises", key: "promises", refs: { klient: "clientKey" } },
  { collection: "activities", key: "activities", refs: { klient: "clientKey" } },
  { collection: "leads", key: "leads" },
  { collection: "proposals", key: "proposals" },
  { collection: "subscriptions", key: "subscriptions" },
  { collection: "jobs", key: "jobs", refs: { klient: "clientKey" } },
  { collection: "contracts", key: "contracts", refs: { klient: "clientKey" } },
  { collection: "invoices", key: "invoices", refs: { klient: "clientKey", zakazka: "jobKey", smlouva: "contractKey" } },
  { collection: "payments", key: "payments", nestedRefs: { "data.faktura": "invoiceKey" } },
];

/* Premapuje symbolicke klice zaznamu na realna id a vrati ciste fields
   pro addRecords (bez key polozek). idMap: { symbolicKey: realId }. */
export function resolveRecordRefs(records, wave, idMap) {
  const refs = wave.refs || {};
  const nested = wave.nestedRefs || {};
  return records.map((rec) => {
    const { key, ...fields } = rec;
    const out = { ...fields };
    for (const [field, keyProp] of Object.entries(refs)) {
      const sym = rec[keyProp];
      if (sym && idMap[sym]) out[field] = idMap[sym];
    }
    for (const [path, keyProp] of Object.entries(nested)) {
      const sym = rec[keyProp];
      if (!sym || !idMap[sym]) continue;
      const [top, sub] = path.split(".");
      out[top] = { ...(out[top] || {}), [sub]: idMap[sym] };
    }
    /* key-props z fields odstranime - nepatri do ulozenych dat. */
    for (const keyProp of [...Object.values(refs), ...Object.values(nested)]) {
      delete out[keyProp];
    }
    delete out.clientKey;
    delete out.jobKey;
    delete out.invoiceKey;
    delete out.contractKey;
    return out;
  });
}

/* Ids vsech demo zaznamu napric kolekcemi - pro wipe. */
export function collectDemoIds(data, collections) {
  const out = {};
  for (const col of collections) {
    out[col] = (Array.isArray(data && data[col]) ? data[col] : [])
      .filter((rec) => isDemoRecord(rec) && rec.id)
      .map((rec) => rec.id);
  }
  return out;
}

/* Kolik demo zaznamu workspace obsahuje - pro banner. */
export function countDemoRecords(data) {
  let total = 0;
  for (const rows of Object.values(data || {})) {
    if (!Array.isArray(rows)) continue;
    total += rows.filter((rec) => isDemoRecord(rec) && !rec.smazano).length;
  }
  return total;
}
