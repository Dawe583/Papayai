/* NASTAVENÍ A DATA/ ZÁLOHA, PŘEVZATÉ Z 50-SYSTEM.JS DO REACT PLÁŠTĚ.

   Legacy modul 50-system.js kreslí obě obrazovky (Nastavení i Data) a do
   sestavení Vision UI se nedostane, protože build.py bere jen jádro
   (data, sklad, účet, cashflow, šablony, CRM slovník, GitHub) a sedm
   modulů, které React plášť opravdu čte. Tahle vrstva proto drží stejné
   chování jako legacy obrazovka, ale vrací data, ne HTML: rozvržení
   kreslí preview/ui/features/settings/SettingsWorkspace.jsx.

   MEZE ČÍSEL A SEZNAM CENÍKU jsou opsané z 50-system.js (POLE,
   CENIK, POPIS_SLOTU), protože je čte i legacy obrazovka a dvě různé
   meze pro totéž by se rozešly. Až legacy obrazovka zmizí, zůstanou
   tady jediné. */

const MEZE = Object.freeze({
  zustatek: { min: 0, max: 1000000000 },
  osobniOdber: { min: 0, max: 1000000 },
  pausalniDan: { min: 0, max: 200000 },
  rezerva: { min: 0, max: 90 },
  limitDPH: { min: 1, max: 100000000 }
});

const CENIK_MAX = 10000000;

/* Anglické názvy typů práce; klíč zůstává český, protože je to klíč
   v datech (nastaveni.cenik) a překladem by se ztratil. Pořadí je
   pořadí legacy obrazovky. */
const CENIK_TYPY = Object.freeze([
  Object.freeze({ type: "Web", label: "Web" }),
  Object.freeze({ type: "Automatizace", label: "Automation" }),
  Object.freeze({ type: "Agent", label: "Agent" }),
  Object.freeze({ type: "Reklamy", label: "Ads" }),
  Object.freeze({ type: "Školení", label: "Training" }),
  Object.freeze({ type: "Audit", label: "Audit" })
]);

/* Čtveřice z legacy 97-pravidla.js. Vypnuté klíče leží v
   nastaveni.vypnutaPravidla, prázdné pole znamená vše zapnuto. */
const PRAVIDLA = Object.freeze([
  Object.freeze({ key: "R5", label: "To invoice" }),
  Object.freeze({ key: "TICHO", label: "Silent proposal" }),
  Object.freeze({ key: "RUNWAY", label: "Runway under the line" }),
  Object.freeze({ key: "ZALOHA", label: "Backup is old" })
]);

const POPIS_SLOTU = Object.freeze(["First from the left", "Second", "Third", "Fourth"]);

/* Stejný seznam kolekcí jako strom v boku legacy obrazovky: tři otázky,
   ne tři tabulky. Pořadí je pořadí legacy, aby se dvě obrazovky
   nerozešly o jednu kolekci. */
const KOLEKCE = Object.freeze([
  Object.freeze({ group: "Work", items: Object.freeze([
    Object.freeze({ key: "zakazky", label: "Jobs" }),
    Object.freeze({ key: "nabidky", label: "Proposals" }),
    Object.freeze({ key: "zapisy", label: "Inbox" }),
    Object.freeze({ key: "sliby", label: "Promises" }),
    Object.freeze({ key: "ukoly", label: "Tasks" }),
    Object.freeze({ key: "checklisty", label: "Checklists" })
  ]) }),
  Object.freeze({ group: "Money", items: Object.freeze([
    Object.freeze({ key: "platby", label: "Payments" }),
    Object.freeze({ key: "naklady", label: "Costs" }),
    Object.freeze({ key: "predplatne", label: "Subscriptions" }),
    Object.freeze({ key: "objednavky", label: "Orders" }),
    Object.freeze({ key: "cesty", label: "Trips" })
  ]) }),
  Object.freeze({ group: "Records", items: Object.freeze([
    Object.freeze({ key: "klienti", label: "Clients" }),
    Object.freeze({ key: "kontakty", label: "Contacts" }),
    Object.freeze({ key: "smlouvy", label: "Contracts" }),
    Object.freeze({ key: "majetek", label: "Assets" }),
    Object.freeze({ key: "rozhodnuti", label: "Decisions" })
  ]) })
]);

const KOL_NA_STRANU = 6;

/* Strop jednoho přenosu, opsaný z legacy obrazovky
   (preview/moduly/50-system.js:2470). Není to mez prohlížeče: od vlny 13
   databáze na disku neleží a pruh měří něco jiného a pravdivého, jak
   velké je jedno celé stažení dolů. Pět megabajtů je volená mez, aby
   srovnání zůstalo okamžité. */
const STROP_PRENOSU = 5 * 1024 * 1024;

function zamraz(radky) {
  return Object.freeze(radky.map(radek => Object.freeze(radek)));
}

/** Tři kolekce, které legacy obrazovka ukazuje jako velká čísla.
    Chybějící kolekce je nula, ne pád: starší záloha ji nemá. */
function pocetKolekce(db, klic) {
  const x = db ? db[klic] : null;
  return Array.isArray(x) ? x.length : 0;
}

/** Datum posledního záznamu, stejně jako odkdy() v 50-system.js. */
function odkdy(db) {
  let nej = db && typeof db.zalozeno === "string" ? db.zalozeno : "";
  const zkus = hodnota => {
    if (typeof hodnota === "string" && hodnota && (!nej || hodnota < nej)) nej = hodnota;
  };
  for (const platba of Array.isArray(db?.platby) ? db.platby : []) zkus(platba && platba.vystaveno);
  for (const zakazka of Array.isArray(db?.zakazky) ? db.zakazky : []) {
    for (const krok of Array.isArray(zakazka?.historie) ? zakazka.historie : []) zkus(krok && krok.kdy);
  }
  return nej;
}

function kilobajty(bajtu) {
  if (bajtu < 1024) return bajtu + " B";
  if (bajtu < 1024 * 1024) return Math.round(bajtu / 1024) + " kB";
  return (Math.round(bajtu / 1024 / 102.4) / 10) + " MB";
}

function jeCislo(hodnota) {
  return typeof hodnota === "number" && Number.isFinite(hodnota);
}

/** Hodnota z pole, které React předá jako text. Prázdno znamená
    "nevím", ne nulu: u zůstatku to legacy řeší stejně (0 se kreslí
    jako prázdno), u ceny znamená "tenhle typ práce cenu od nemá". */
function cisloZTextu(text) {
  const cisty = String(text == null ? "" : text).replace(/[^0-9.-]/g, "");
  if (!cisty) return null;
  const cislo = Number(cisty);
  return Number.isFinite(cislo) ? cislo : null;
}

export function vytvorSettingsRuntime(Etalon, kontext = {}) {
  const D = Etalon.data;
  const S = Etalon.sklad;
  const oznam = typeof kontext.oznam === "function" ? kontext.oznam : () => {};
  const synchronizace = typeof kontext.synchronizace === "function" ? kontext.synchronizace : () => null;
  const githubStav = typeof kontext.github === "function" ? kontext.github : () => null;

  let razeni = { key: "name", direction: "ascending" };
  /* Poslední věta o záloze. Legacy obrazovka hlásila výsledek uložení,
     obnovy i smazání nahlas (rekni v 50-system.js); ve Vision plášti
     není hlas, takže se výsledek píše do stavového řádku panelu. Bez
     toho by neúspěšná obnova souboru nebyla vidět vůbec a člověk by
     čekal, že se data načetla. */
  let zalohaVeta = "";
  let strana = 1;
  let automatizace = { status: "", result: "" };

  const nastaveni = () => (D.db && D.db.nastaveni) || {};

  function lide() {
    if (typeof D.lide !== "function") return [];
    return D.lide().filter(clovek => clovek && typeof clovek.id === "string").map(clovek => Object.freeze({
      id: clovek.id,
      name: String(clovek.jm || clovek.id),
      githubName: String(clovek.gh || "")
    }));
  }

  function sloty() {
    const zapnute = Array.isArray(D.MODULY) ? D.MODULY : [];
    if (!zapnute.length) return [];
    const ulozene = Array.isArray(nastaveni().sloty) ? nastaveni().sloty.slice(0, 4) : [];
    const modulPodle = kam => zapnute.find(modul => modul.kam === kam) || null;
    const prvni = zapnute[0].kam;
    const vybrane = ulozene.map(kam => (modulPodle(kam) ? kam : prvni));
    while (vybrane.length < 4) vybrane.push(zapnute[vybrane.length % zapnute.length].kam);
    return vybrane.map((kam, index) => {
      const modul = modulPodle(kam);
      return Object.freeze({ label: POPIS_SLOTU[index], module: modul ? modul.jm : kam });
    });
  }

  function finance() {
    const n = nastaveni();
    const cenik = n.cenik && typeof n.cenik === "object" ? n.cenik : {};
    const odtok = typeof D.odtok === "function" ? D.odtok() : null;
    const vyhled = typeof D.vyhled === "function" ? D.vyhled() : null;
    const zustatek = Number(n.zustatek) || 0;
    const kdy = typeof n.zustatekKdy === "string" ? n.zustatekKdy : "";

    const burnRows = odtok ? [
      { label: "Running costs", valueText: D.cislo(odtok.provoz) + " CZK" },
      { label: "Personal draw", valueText: D.cislo(odtok.odber) + " CZK" },
      { label: "Tax", valueText: D.cislo(odtok.dan) + " CZK" },
      { label: "Total", valueText: D.cislo(odtok.celkem) + " CZK" }
    ] : [];

    /* Runway se nepočítá jako hotovost dělená odtokem, protože příjem
       není nula; data.js simuluje měsíc po měsíci. Když simulace do roka
       nulu neprotne, je odpověď "over a year", ne vymyšlené číslo za
       horizontem (stejná věta jako kodVyhledu v 50-system.js). */
    const runwayRows = [];
    if (vyhled) {
      runwayRows.push({ label: "Balance", valueText: D.cislo(zustatek) + " CZK" });
      if (!vyhled.maZustatek) runwayRows.push({ label: "Runway", valueText: "no balance" });
      else if (vyhled.runwayTydnu === null) runwayRows.push({ label: "Runway", valueText: "over a year" });
      else {
        runwayRows.push({ label: "Runway", valueText: D.kusy(vyhled.runwayTydnu, "week") });
        if (vyhled.doKdy) {
          runwayRows.push({ label: "Money runs out", valueText: D.datum(D.den(vyhled.doKdy)) });
        }
      }
    }

    return Object.freeze({
      balance: Object.freeze({
        value: zustatek || "",
        asOf: kdy,
        note: !zustatek
          ? "No balance, no runway."
          : (kdy ? "Entered " + D.zbyva(kdy) + "." : "")
      }),
      personalDraw: Number(n.osobniOdber) || 0,
      taxMode: n.danovyRezim === "zalohy" ? "zalohy" : "pausalni",
      flatTax: Number(n.pausalniDan) || 0,
      reservePercent: Number(n.rezerva) || 0,
      priceList: Object.freeze(CENIK_TYPY.map(typ => Object.freeze({
        type: typ.type,
        label: typ.label,
        value: Number(cenik[typ.type]) || ""
      }))),
      vatLimit: Number(n.limitDPH) || 0,
      burnRows: zamraz(burnRows),
      runwayRows: zamraz(runwayRows)
    });
  }

  function vzhled() {
    const n = nastaveni();
    return Object.freeze({
      skin: n.skin === "skin-den" || n.skin === "skin-noc" ? n.skin : "auto",
      /* Pohyb světla (náklon přístroje) a Liquid Glass nemají ve Vision
         plášti implementaci: build.py do něj nesestavuje pohyb.js ani
         vrstvu liquid a vision.css žádnou takovou třídu nemá. Ovladač
         se proto neposílá a SettingsWorkspace ho kreslí jako vypnutý
         stav s větou Unavailable, což je pravda; poslat true by byla
         lež o funkci, která tu není. */
      movingLight: undefined,
      liquidGlass: undefined
    });
  }

  function pristroj() {
    const n = nastaveni();
    return Object.freeze({
      interfaceSounds: n.zvuk === true,
      hapticsAvailable: Boolean(typeof window !== "undefined" && window.navigator && typeof window.navigator.vibrate === "function"),
      haptics: n.haptika !== false,
      coverAtOpen: n.zamek === true,
      microphone: n.mikrofon === true
    });
  }

  function ucet() {
    const kdo = typeof Etalon.ucet.kdo === "function" ? Etalon.ucet.kdo() : null;
    const jmeno = typeof D.jmenoCloveka === "function" && typeof D.ja === "function" ? D.jmenoCloveka(D.ja()) : "";
    const prihlasen = Boolean(Etalon.ucet.mam());
    return Object.freeze({
      signedIn: prihlasen,
      name: jmeno || (kdo ? "Signed in" : "Not signed in"),
      email: kdo && kdo.mail ? String(kdo.mail) : ""
    });
  }

  function synchronizaceModel() {
    const stav = synchronizace();
    if (!stav) return Object.freeze({ available: false });
    const fronta = Number(stav.fronta) || 0;
    return Object.freeze({
      available: true,
      status: !stav.vazany
        ? "Sync is not connected."
        : stav.bezi
          ? "Data sync is in progress."
          : fronta
            ? fronta + " changes are waiting to sync."
            : "No changes are waiting to sync.",
      rows: zamraz([
        { label: "State", valueText: stav.vazany ? "Connected" : "Not connected" },
        { label: "Queue", valueText: String(fronta) }
      ]),
      canSync: Boolean(stav.vazany)
    });
  }

  function githubModel() {
    const stav = githubStav();
    if (!stav) return Object.freeze({ rows: Object.freeze([]), status: "GitHub connection status is unavailable." });
    const pripojeni = stav.connection || {};
    return Object.freeze({
      rows: zamraz([
        { label: "State", valueText: String(pripojeni.state || "unknown") },
        { label: "Account", valueText: String(pripojeni.login || "not connected") }
      ]),
      status: pripojeni.state === "connected" ? "Connected" : "Not connected"
    });
  }

  function pravidla() {
    const vypnuta = Array.isArray(nastaveni().vypnutaPravidla) ? nastaveni().vypnutaPravidla : [];
    return Object.freeze(PRAVIDLA.map(rule => Object.freeze({
      key: rule.key,
      label: rule.label,
      enabled: vypnuta.indexOf(rule.key) < 0
    })));
  }

  function zaloha() {
    let bajtu = 0;
    try {
      const text = typeof D.export === "function" ? D.export() : "";
      bajtu = typeof Blob === "function" ? new Blob([text]).size : text.length;
    } catch {
      bajtu = 0;
    }
    const z = typeof S.zaloha === "function" ? S.zaloha() : null;
    const mam = Boolean(z && z.text);
    const db = D.db || {};
    const celkem = KOLEKCE.reduce((soucet, skupina) => soucet + skupina.items.reduce((pod, polozka) => pod + pocetKolekce(db, polozka.key), 0), 0);

    const groups = KOLEKCE.map(skupina => Object.freeze({
      name: skupina.group,
      countText: String(skupina.items.reduce((pod, polozka) => pod + pocetKolekce(db, polozka.key), 0)),
      collections: zamraz(skupina.items.map(polozka => Object.freeze({
        name: polozka.label,
        countText: String(pocetKolekce(db, polozka.key))
      })))
    }));

    const vsechny = [];
    for (const skupina of KOLEKCE) {
      for (const polozka of skupina.items) {
        vsechny.push(Object.freeze({ name: polozka.label, countText: String(pocetKolekce(db, polozka.key)), group: skupina.group }));
      }
    }
    const serazene = vsechny.slice().sort((a, b) => {
      if (razeni.key === "count") {
        const rozdil = Number(a.countText) - Number(b.countText) || a.name.localeCompare(b.name);
        return razeni.direction === "descending" ? -rozdil : rozdil;
      }
      const rozdil = a.name.localeCompare(b.name);
      return razeni.direction === "descending" ? -rozdil : rozdil;
    });
    const stran = Math.max(1, Math.ceil(serazene.length / KOL_NA_STRANU));
    const ted = Math.min(Math.max(1, strana), stran);
    const od = (ted - 1) * KOL_NA_STRANU;
    const videt = serazene.slice(od, od + KOL_NA_STRANU);

    const odkdyText = odkdy(db);
    return Object.freeze({
      sinceText: celkem
        ? "Since " + (odkdyText ? D.datum(odkdyText.slice(0, 10)) : "an unknown date")
        : "Fresh install",
      counts: zamraz([
        { label: "Jobs", valueText: D.cislo(pocetKolekce(db, "zakazky")) },
        { label: "Payments", valueText: D.cislo(pocetKolekce(db, "platby")) },
        { label: "Clients", valueText: D.cislo(pocetKolekce(db, "klienti")) }
      ]),
      /* Strop se neopisuje do obrazovky: legacy píše "of 5 MB" vedle
         velikosti a pruh plní podle téhož stropu
         (velikostDo, 50-system.js:2489). Prázdná záloha má nula
         procent, jinak aspoň jedno procento, protože nulový pruh
         vypadá jako rozbitý ukazatel, ne jako malá data. */
      sizeText: kilobajty(bajtu) + " of 5 MB",
      sizePercent: bajtu ? Math.max(1, Math.min(100, Math.round(bajtu / STROP_PRENOSU * 100))) : 0,
      statusText: zalohaVeta || (mam
        ? "This tab holds a copy from " + (z.kdy ? D.datum(String(z.kdy).slice(0, 10)) : "earlier") + ", until you close it. Only a file keeps it."
        : "The database holds your work. A file is the copy you can take away."),
      invoiceImportAvailable: Boolean(Etalon.penize && typeof Etalon.penize.importFakturoid === "function"),
      sessionBackupAvailable: mam,
      groups: Object.freeze(groups),
      collections: zamraz(videt),
      sort: Object.freeze({ key: razeni.key, direction: razeni.direction }),
      collectionSummary: "Showing " + (od + 1) + " to " + (od + videt.length) + " of " + serazene.length,
      page: ted,
      pageCount: stran
    });
  }

  /* Formátování čísel a dat vlastní datová vrstva (D.cislo, D.datum,
     D.kusy, D.zbyva). Když chybí, obrazovka nemá co ukázat, a vymýšlet
     si vlastní oddělovač tisíců by znamenalo druhé pravidlo pro totéž.
     Model se proto vrátí jako nedostupný, stejně jako u ostatních
     runtime modulů, které se ptají na tvar vlastníkova API. */
  function maFormatovani() {
    return typeof D.cislo === "function" && typeof D.datum === "function" &&
      typeof D.kusy === "function" && typeof D.zbyva === "function" &&
      typeof D.dnes === "function" && typeof D.den === "function";
  }

  /** První spuštění, tedy trasa `uvod`. Legacy app.js pouští tuhle
      obrazovku na přístroji, který ji ještě neviděl
      (`preview/app.js:3350`, `prvniPohled`), a do té doby se berou dvě
      čísla: zůstatek a osobní odběr. Příznak `uvidel` je klíč přístroje
      (`preview/data.js:630`), ne obsahu, takže se do zálohy neposílá. */
  function ctiUvod() {
    if (!maFormatovani()) return Object.freeze({ available: false });
    const n = nastaveni();
    const kdo = typeof D.jmenoCloveka === "function" && typeof D.ja === "function" ? D.jmenoCloveka(D.ja()) : "";
    return Object.freeze({
      available: true,
      started: n.uvidel === true,
      balance: Number(n.zustatek) || 0,
      personalDraw: Number(n.osobniOdber) || 0,
      name: kdo || ""
    });
  }

  /** Spuštění přístroje. Dvě čísla a jméno, pak se přístroj označí za
      viděný; teprve pak platí, že se úvod neukáže znovu. Prázdné pole
      zůstává prázdné: "nevím, kolik mám" je odpověď, ne chyba. */
  function zacniUvod(vstupy = {}) {
    if (!Etalon.ucet.mam()) return false;
    const zustatek = vstupy.balance === "" || vstupy.balance == null ? 0 : cisloZTextu(vstupy.balance);
    const odber = vstupy.personalDraw === "" || vstupy.personalDraw == null ? 0 : cisloZTextu(vstupy.personalDraw);
    if (zustatek === null || odber === null) return false;
    if (zustatek < MEZE.zustatek.min || zustatek > MEZE.zustatek.max) return false;
    if (odber < MEZE.osobniOdber.min || odber > MEZE.osobniOdber.max) return false;
    D.nastav("zustatek", Math.round(zustatek));
    D.nastav("zustatekKdy", zustatek > 0 ? D.den(D.dnes()) : "");
    D.nastav("osobniOdber", Math.round(odber));
    const jmeno = String(vstupy.name == null ? "" : vstupy.name).trim().slice(0, 20);
    if (jmeno && typeof D.ja === "function") premenujCloveka(D.ja(), jmeno);
    D.nastav("uvidel", true);
    return true;
  }

  function cti() {
    if (!maFormatovani()) {
      return Object.freeze({
        settings: Object.freeze({ account: ucet() }),
        backup: Object.freeze({ sinceText: "", counts: Object.freeze([]), statusText: "Backup status is unavailable." })
      });
    }
    if (!Etalon.ucet.mam()) {
      /* Odhlášený dostane model jen s účtem a prázdnou zálohou: čísla
         z cizího účtu nemají co dělat na obrazovce, a legacy obrazovka
         je v tomhle stavu taky neukazovala (app.js pustí do appky jen
         přihlášeného). */
      return Object.freeze({
        settings: Object.freeze({ account: ucet() }),
        backup: Object.freeze({ sinceText: "", counts: Object.freeze([]), statusText: "Sign in to see the backup." })
      });
    }
    return Object.freeze({
      settings: Object.freeze({
        finance: finance(),
        appearance: vzhled(),
        device: pristroj(),
        account: ucet(),
        people: zamraz(lide()),
        dock: zamraz(sloty()),
        sync: synchronizaceModel(),
        github: githubModel(),
        automation: Object.freeze({ status: automatizace.status, result: automatizace.result }),
        rules: pravidla()
      }),
      backup: zaloha()
    });
  }

  /* ---------- AKCE ---------- */

  /** Uložení pole na blur. Meze hlídá stejně legacy obrazovka; odmítnutá
      hodnota se nevrací tiše, jen se neuloží a pole se po překreslení
      vrátí na uloženou hodnotu. */
  function ulozNastaveni(klic, hodnota) {
    if (!Etalon.ucet.mam() || typeof klic !== "string") return false;
    const n = nastaveni();

    if (klic.indexOf("cenik:") === 0) {
      const typ = klic.slice("cenik:".length);
      if (!CENIK_TYPY.some(polozka => polozka.type === typ)) return false;
      const cislo = cisloZTextu(hodnota);
      if (cislo !== null && !(cislo >= 0 && cislo <= CENIK_MAX)) return false;
      const cenik = {};
      for (const stary of Object.keys(n.cenik || {})) cenik[stary] = n.cenik[stary];
      cenik[typ] = cislo === null ? 0 : Math.round(cislo);
      D.nastav("cenik", cenik);
      return true;
    }

    if (klic.indexOf("gh:") === 0) {
      const id = klic.slice("gh:".length);
      return Boolean(D.nastavGh(id, String(hodnota == null ? "" : hodnota)));
    }

    if (klic === "zustatekKdy") {
      const den = String(hodnota == null ? "" : hodnota).slice(0, 10);
      if (den && !/^\d{4}-\d{2}-\d{2}$/.test(den)) return false;
      D.nastav("zustatekKdy", den);
      return true;
    }

    const mez = MEZE[klic];
    if (!mez) return false;
    if (klic === "zustatek" && !String(hodnota == null ? "" : hodnota).trim()) {
      /* Vymazaný zůstatek je odpověď "nevím", ne chyba: nula se kreslí
         jako prázdno a datum k ní nepatří. */
      D.nastav("zustatek", 0);
      D.nastav("zustatekKdy", "");
      return true;
    }
    const cislo = cisloZTextu(hodnota);
    if (cislo === null || !(cislo >= mez.min && cislo <= mez.max)) return false;
    D.nastav(klic, Math.round(cislo));
    /* Přepsaný zůstatek je čerstvé odečtení z účtu, tak se datum posune
       na dnešek; platí li k jinému dni, přepíše se pod tím. */
    if (klic === "zustatek") D.nastav("zustatekKdy", D.den(D.dnes()));
    return true;
  }

  function nastavPrepinac(klic, hodnota) {
    if (!Etalon.ucet.mam() || typeof klic !== "string") return false;
    const zapnuto = hodnota === true;
    if (klic === "skin") {
      if (!["auto", "skin-den", "skin-noc"].includes(hodnota)) return false;
      D.nastav("skin", hodnota);
      return true;
    }
    if (klic === "danovyRezim") {
      if (!["pausalni", "zalohy"].includes(hodnota)) return false;
      D.nastav("danovyRezim", hodnota);
      return true;
    }
    if (!["zvuk", "haptika", "zamek", "mikrofon"].includes(klic)) return false;
    D.nastav(klic, zapnuto);
    return true;
  }

  function nastavPravidlo(klic, zapnuto) {
    if (!Etalon.ucet.mam() || !PRAVIDLA.some(rule => rule.key === klic)) return false;
    const vypnuta = (Array.isArray(nastaveni().vypnutaPravidla) ? nastaveni().vypnutaPravidla : []).slice();
    const kde = vypnuta.indexOf(klic);
    if (zapnuto === true && kde >= 0) vypnuta.splice(kde, 1);
    else if (zapnuto !== true && kde < 0) vypnuta.push(klic);
    D.nastav("vypnutaPravidla", vypnuta);
    return true;
  }

  function vyberSlot(index) {
    if (!Etalon.ucet.mam() || !Number.isInteger(index) || index < 0 || index > 3) return false;
    const zapnute = Array.isArray(D.MODULY) ? D.MODULY : [];
    if (!zapnute.length) return false;
    const ted = sloty().map(slot => {
      const modul = zapnute.find(polozka => polozka.jm === slot.module);
      return modul ? modul.kam : zapnute[0].kam;
    });
    /* Legacy obrazovka nabízí výběr plachtou; tady se posune na další
       modul v pořadí nabídky a obsazený slot se prohodí s cílovým, takže
       se čtyři sloty nikdy nescvrnknou na jeden modul. */
    const cil = zapnute[(zapnute.findIndex(modul => modul.kam === ted[index]) + 1) % zapnute.length].kam;
    const kde = ted.indexOf(cil);
    const nove = ted.slice();
    if (kde >= 0 && kde !== index) nove[kde] = ted[index];
    nove[index] = cil;
    D.zmen(data => { data.nastaveni.sloty = nove; });
    return true;
  }

  /** Přejmenování člena pracovního prostoru. Jméno se píše do
      nastaveni.lide, identitu drží přihlášený účet; legacy obrazovka
      to dělala stejně (zapisKdo, otevriCloveka v 50-system.js). */
  function premenujCloveka(id, jmeno) {
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id) return false;
    const ciste = String(jmeno == null ? "" : jmeno).trim().slice(0, 20);
    if (!ciste) return false;
    const jsemToJa = typeof D.ja === "function" && D.ja() === id;
    /* Čerstvý přístroj ještě žádný seznam lidí nemá: data.js ho doplňuje
       až při zápisu (lideProZapis, preview/data.js). Kdo sedí u
       přístroje, se zapsat smí i tak, cizí id ne. */
    if (!jsemToJa && (typeof D.clovek !== "function" || !D.clovek(id))) return false;
    D.zmen(data => {
      data.nastaveni = data.nastaveni || {};
      if (!Array.isArray(data.nastaveni.lide)) data.nastaveni.lide = [];
      const lide = data.nastaveni.lide;
      const on = lide.find(clovek => clovek && clovek.id === id);
      if (on) on.jm = ciste;
      else lide.push({ id, jm: ciste, gh: "" });
    });
    return true;
  }

  function ulozZalohu() {
    if (!Etalon.ucet.mam() || typeof D.export !== "function") return false;
    const text = D.export();
    const jmeno = (String(Etalon.jmeno || "Papayai")).toLowerCase() + "-" + D.den(D.dnes()) + ".json";
    const blob = new window.Blob([text], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const odkaz = document.createElement("a");
    odkaz.href = url;
    odkaz.download = jmeno;
    document.body.appendChild(odkaz);
    odkaz.click();
    document.body.removeChild(odkaz);
    window.setTimeout(() => window.URL.revokeObjectURL(url), 4000);
    return true;
  }

  function obnovZalohu(text) {
    if (!Etalon.ucet.mam() || typeof D.import !== "function") return false;
    try {
      D.import(String(text));
    } catch {
      /* Věta je opsaná z legacy obrazovky (nactiZalohu, 50-system.js):
         soubor, který není z Papayai, se pozná a řekne se to. */
      zalohaVeta = "That file is not from Papayai, so nothing was loaded.";
      oznam();
      return false;
    }
    zalohaVeta = "Loaded " + D.kusy((D.db && D.db.zakazky ? D.db.zakazky.length : 0), "job") + ".";
    return true;
  }

  function obnovZalohuSession() {
    const z = typeof S.zaloha === "function" ? S.zaloha() : null;
    if (!z || !z.text) {
      zalohaVeta = "This tab holds no copy from before the download.";
      oznam();
      return false;
    }
    return obnovZalohu(z.text);
  }

  async function nactiFaktury(soubor) {
    const penize = Etalon.penize;
    if (!soubor || !penize || typeof penize.importFakturoid !== "function") return false;
    let text = "";
    try {
      text = await soubor.text();
    } catch {
      zalohaVeta = "The file would not read.";
      oznam();
      return false;
    }
    try {
      const vysledek = penize.importFakturoid(text);
      zalohaVeta = vysledek && vysledek.zprava ? String(vysledek.zprava) : "The invoice file was read.";
      return Boolean(vysledek);
    } catch {
      zalohaVeta = "The file would not read.";
      oznam();
      return false;
    }
  }

  function vymazVse() {
    if (!Etalon.ucet.mam() || typeof D.vycisti !== "function") return false;
    D.vycisti();
    zalohaVeta = "The device is empty.";
    return true;
  }

  function seradKolekce(klic, smer) {
    if (!["name", "count"].includes(klic)) return false;
    if (!["ascending", "descending"].includes(smer)) return false;
    razeni = { key: klic, direction: smer };
    strana = 1;
    oznam();
    return true;
  }

  function strankaKolekci(cislo) {
    if (!Number.isInteger(cislo) || cislo < 1) return false;
    strana = cislo;
    oznam();
    return true;
  }

  /** Test spojení s projektem. Legacy obrazovka volala liAccess.check a
      pak tabulku li_leads; ve Vision sestavení liAccess není, takže se
      ptáme přímo REST rozhraní, které je stejné. Odpověď se zapisuje do
      modelu, aby ji obrazovka ukázala, a neslibuje nic, co nezměřila. */
  async function otestujAutomatizaci() {
    if (!Etalon.ucet.mam()) {
      automatizace = { status: "Sign in to Papayai first.", result: "" };
      oznam();
      return automatizace.status;
    }
    const adresa = typeof Etalon.ucet.adresa === "function" ? Etalon.ucet.adresa() : "";
    const klic = typeof Etalon.ucet.klic === "function" ? Etalon.ucet.klic() : "";
    const token = typeof Etalon.ucet.token === "function" ? Etalon.ucet.token() : "";
    if (!adresa || !klic || !token) {
      automatizace = { status: "Sign in to Papayai first.", result: "" };
      oznam();
      return automatizace.status;
    }
    automatizace = { status: "Testing the connection...", result: "" };
    oznam();
    try {
      const odpoved = await window.fetch(adresa + "/rest/v1/li_leads?select=id&limit=1", {
        headers: { apikey: klic, Authorization: "Bearer " + token }
      });
      automatizace = odpoved.ok
        ? { status: "Connection works. The leads table answered.", result: "" }
        : odpoved.status === 401 || odpoved.status === 403
          ? { status: "Your session was rejected. Sign in again.", result: "" }
          : odpoved.status === 404
            ? { status: "Table li_leads not found. Apply the LinkedIn migrations to the Papayai project.", result: "" }
            : { status: "The project answered " + odpoved.status + ".", result: "" };
    } catch (chyba) {
      automatizace = { status: "Could not reach the project. Check the network.", result: chyba && chyba.message ? String(chyba.message) : "" };
    }
    oznam();
    return automatizace.status;
  }

  return Object.freeze({
    cti,
    ulozNastaveni,
    nastavPrepinac,
    nastavPravidlo,
    vyberSlot,
    premenujCloveka,
    ulozZalohu,
    obnovZalohu,
    obnovZalohuSession,
    nactiFaktury,
    vymazVse,
    seradKolekce,
    strankaKolekci,
    otestujAutomatizaci,
    ctiUvod,
    zacniUvod
  });
}
