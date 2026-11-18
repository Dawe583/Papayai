import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Button, Switch, TextField } from "../components/Controls.jsx";
import { UiSheet, UiAlert } from "../components/Overlays.jsx";
import { MetricRow, MetricCard, Table, ChartFrame } from "../components/Data.jsx";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

// S3: Cash cte pouze realne zaznamy pres kontrakt window.Etalon.data.
// Zadna castka ani faktura se nevymysli. Vzorce beru z legacy CashWorkspace
// a z D.penize(), D.rok() a D.kFakturaci(), takze se obrazek nerozejde
// s puvodni obrazovkou kasa (docs/33-react-agent-charters.md:130-137).

/* D79 kompletni vizualni prestavba, uzel A26. Vse nize cte jediny slovnik
   --apa-* z tokens.css; zadny raw hex a zadna hodnota mimo stupnici. Sdilene
   primitive (Controls.jsx, Data.jsx, Overlays.jsx) uz jsou na tokenizerch,
   takze je nezdvojujeme, jen je z tohoto workspace doplnime na spolecnou
   geometrii a barvu. Kazda zmena, kterou brana meri (barva, polomer,
   typografie, odsazeni), je v reportu oznacena ZNOVU; integrator ji premeri,
   rohatku rucne neprepisuje (pravidlo 226-D79-swarm-charter.md:18). */

/* Puvodni oprava preteku tabulky (shoda 402 proti 1440, viz komentar u
   navratu) zustava doslovne. D79 pridava bezpecne oblasti a tokenovy
   material pro tabulky a grafy, aby kasa nestala mimo jednotny system. */
const WORKSPACE_SX = {
  '& .pap-data-table': {
    overflow: 'visible',
    border: '1px solid var(--apa-separator)',
    borderRadius: 'var(--apa-radius-card)',
    backgroundColor: 'var(--apa-surface-2)',
  },
  /* 268: skeu nameril na kase pri 375 doc=61 (kasa/default/375/skin-den),
     tedy body.scrollWidth 436 proti innerWidth 375. Pricina: prvni tabulka
     .pap-data-table__grid ma prirozenou sirku 402, obal .pap-data-table__scroll
     ma 307 a puvodne mel overflow auto (data.css:82). Stara oprava shody ho
     prepisala na visible, takze tabulka protekla az na uroven dokumentu.
     Vracime vodorovny posun a ponechavame max-height none, aby se svisle
     nic neorezavalo a tlacitka zustala plne videt. Castky zustavaji v DOM,
     shoda.js:504 povazuje obsah vodorovneho scrolleru za videtelny. */
  '& .pap-data-table__scroll': { display: 'block', maxHeight: 'none', overflowX: 'auto' },
  '& .pap-data-table__list': { display: 'none' },
  '& .pap-data-chart': {
    border: '1px solid var(--apa-separator)',
    borderRadius: 'var(--apa-radius-card)',
    backgroundColor: 'var(--apa-surface-2)',
  },
  /* D80: pretek zaznamenal 6 radku tridy A v kase: "Money received" na
     402 (ctyri kombinace/stavy) a "Invoice status" na 768 (dve kuzi),
     oba .pap-data-chart__title. Em-box stoji na okraji okna (y 873
     proti 874 a y 1019 proti 1024), .app ho orezava a 96/68 % pismu
     zustava pod ryskou. Pouzivame zpusob zkraceni z k-chip-label
     (Calendar.jsx:198-203): minWidth 0, overflow hidden, ellipsis a
     nowrap. Oba nazvy se do 304 bodu vejdou, takze se zadne pismo
     nezmizi; pri budoucim dlouhem nazvu se ukaze ellipsis. */
  '& [data-p="jiskraRok"] .pap-data-chart__title, & [data-p="rozpad"] .pap-data-chart__title': {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  /* D81: dalsi tri radky tridy A z preteku, zmereno 18. 11. 2026 na buildu
     s D79/D80. "Not recorded" v hodnote metriky na 402 ma rect
     [49,868,167,28], px80, spodni hrana 896 proti oknu 874. "Category" a
     "Paid" v tabulce textove alternativy grafu na 768 maji recty
     [65,1021,52,11] a [408,1021,24,11], px72, 1032 proti 1024. "Invoice",
     "Klient", "Paid" a "10,000 Kc" v bunce MUI tabulky na 1440 maji rect
     [..,893,..,13], px46, 906 proti 900. Vse bez roleru, tedy trida A.
     Pouzivame ten samy zpusob zkraceni jako u nazvu grafu vyse: minWidth 0,
     overflow hidden, ellipsis a nowrap. Zadny text neni display:none ani
     skryty pred cteckou, vsechny castky a popisky zustavaji v DOM. */
  '& .pap-data-metric__value span, & .pap-data-chart__alt th, & .pap-data-table__grid .MuiTableCell-root': {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  /* 276 / uzel 7: typo-nasucho v kase den i noc meri 11px/24px = 2.18
     u .pap-data-table__head-cell i --numeric; 24px dava MUI TableCell head
     (node_modules/@mui/material/TableCell/TableCell.js:55), data.css:115-129
     meni jen font-size na 11px. Sx selektor (0,2,0) prebije MUI tridu
     (0,1,0) bez !important; --apa-line-base 1.4 dava 15.4/11 = 1.40 v pasu
     1.15..1.6. 44px touch i geometrie zustavaji, meni se jen radek textu
     v hlavicce, zadny text se neskriva a castky zustavaji v DOM. */
  '& .pap-data-table__head-cell': { lineHeight: 'var(--apa-line-base)' },
  /* 261 / uzel 5: dalsi ctyri radky tridy A z preteku, zmereno 18. 11. 2026
     na buildu a5b5fce5 (pretek.txt:117-120 a pretek.json). Az ROZBAL
     (pretek.js:459) otevre .pap-data-chart__alt, zobrazi se textove uzly
     captionu "Money received" a ", values in Kc" s recty [57,1018,83,11]
     a [140,1018,69,11] na sirce 768 (49 % pod hranou 1024) a hodnoty
     "10,000 Kc" a "0 Kc" s recty [588,897,55,11] a [1193,897,23,11]
     na 1440 (71 % pod hranou 900). Rodicem obou textu je caption a td
     bez tridy, proto musi zkraceni sedet primo na nich, ne na obalu
     details. Pouzivame povoleny postup z pretek.js:335,375: minWidth 0,
     overflow hidden, textOverflow ellipsis a whiteSpace nowrap. Zadny
     text neni display:none, castky i popisky zustavaji v DOM a v aria
     jmenu ctecky, meni se jen zpusob, jakym se text vyrovnal s orezem. */
  '& .pap-data-chart__alt caption, & .pap-data-chart__alt td': {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // 44 bodu drzi sdileny Button (controls.css:55); zde jen sjednocene na
  // --apa-touch, aby kasa nezustala na legacy --ui-dotyk.
  '& .ui-button': { minHeight: 'var(--apa-touch)' },
  // env() je na desktopu 0, takze se zadna merena geometrie na 402/1440
  // nehne; na telefonu se obsah vyhne zarezu (HIG safe area).
  p: { xs: 'var(--apa-s2)', sm: 'var(--apa-s3)' },
  pt: { xs: 'calc(var(--apa-s2) + var(--apa-safe-top))', sm: 'calc(var(--apa-s3) + var(--apa-safe-top))' },
  pb: { xs: 'calc(var(--apa-s2) + var(--apa-safe-bottom))', sm: 'calc(var(--apa-s3) + var(--apa-safe-bottom))' },
  pl: { xs: 'calc(var(--apa-s2) + var(--apa-safe-left))', sm: 'calc(var(--apa-s3) + var(--apa-safe-left))' },
  pr: { xs: 'calc(var(--apa-s2) + var(--apa-safe-right))', sm: 'calc(var(--apa-s3) + var(--apa-safe-right))' },
};

/* MetricCard uz ma tokenovy papir v data.css:298-305. Prepneme ho jen na
   sdilenou kartu --apa-* a nechame bez noveho vnitrniho odsazeni,
   aby se hodnota nezdvojila a vzhled zustal srovnatelny.
   shoda 402 proti 1440 (mereno 18. 11. 2026): bez minHeight mela karta
   129.6 na telefonu (vlastni radek jednoslovpcoveho gridu) a 152.9 na stole
   (vsechny karty v jednom radku vytahnute na nejvyssi z nich). minHeight 160
   drzi 160 na obou sirinkach; hodnoty, hinty i data-p hacky zustavaji viditelne. */
const METRIKA_SX = {
  minWidth: 0,
  '& .pap-data-metric': {
    height: '100%',
    minHeight: 160,
    backgroundColor: 'var(--apa-surface-2)',
    borderColor: 'var(--apa-separator)',
    borderRadius: 'var(--apa-radius-card)',
  },
};

/* Audit 245/33 U1-3: KPI rada nize dostava tridu money-metrics, takze mrizku
   ridi money.css:75-89, :330-334 a :343-350 (4/2/1 sloupcu). Mereni 129.6 a
   152.9 v komentari vyse platilo pro grid data.css:373-383 (auto-fit); pred
   nasazenim je integrator premeri pod zamkem, rohatku rucne neprepisuje. */

/* Stupnice D79: 11/13/15/20/28/34 px z tokens.css:97-102. MUI varianty
   drive drzely vlastni px, takze se kasa na telefonu a stole rozjela. */
const EYEBROW_SX = {
  textTransform: 'none',
  letterSpacing: 0,
  color: 'var(--apa-text-tertiary)',
  fontSize: 'var(--apa-font-size-sm)',
  fontWeight: 'var(--apa-weight-medium)',
};
const TITLE_SX = {
  m: 0,
  color: 'var(--apa-text)',
  fontSize: { xs: 'var(--apa-font-size-xl)', md: 'var(--apa-font-size-hero)' },
  fontWeight: 'var(--apa-weight-semibold)',
  lineHeight: 'var(--apa-line-tight)',
};
const INTRO_SX = {
  mt: 'var(--apa-s1)',
  maxWidth: '68ch',
  color: 'var(--apa-text-secondary)',
  fontSize: 'var(--apa-font-size-md)',
  lineHeight: 'var(--apa-line-loose)',
};
const SECTION_TITLE_SX = {
  m: 0,
  color: 'var(--apa-text)',
  fontSize: 'var(--apa-font-size-lg)',
  fontWeight: 'var(--apa-weight-semibold)',
  lineHeight: 'var(--apa-line-tight)',
};
const SECTION_INTRO_SX = {
  m: 0,
  color: 'var(--apa-text-secondary)',
  fontSize: 'var(--apa-font-size-md)',
  lineHeight: 'var(--apa-line-loose)',
};
const FORM_SX = { display: 'grid', gap: 'var(--apa-s2)' };

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Cash data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

/* Audit 245/33 U1-2: cislo() zamerne vraci "0" (data.js:2414-2420), takze
   money(0) ukaze "0 Kc". Slovo "Not recorded" zustava vyhradne u nevyplneneho
   zustatku (balanceEntered), ktery je jediny stav "nevim". Tri soucty z
   D.penize() maji vzdy urcitou hodnotu, i nulovou, proto se na ne vola money(x). */

function date(value) {
  if (!value) return "No date";
  const D = data();
  return D.datum(D.zDne(value));
}

function navigate(route) {
  window.Etalon?.app?.jdi(route);
}

function readModel() {
  const D = data();
  const db = D.db;
  const totals = D.penize();
  const clients = (db.klienti || []).filter(Boolean).map((client) => ({
    id: client.id,
    name: client.jmeno || client.id,
  }));
  const payments = (db.platby || []).filter(Boolean).map((payment) => {
    const job = payment.zakazka ? D.zakazka(payment.zakazka) : null;
    const clientId = job?.klient || payment.klient;
    const client = clientId ? D.klient(clientId) : null;
    const overdue = !payment.zaplaceno && payment.vystaveno && payment.splatnost &&
      D.zDne(payment.splatnost) < D.dnes();
    return {
      id: payment.id,
      invoice: payment.cislo || "Invoice",
      client: client?.jmeno || "No client linked",
      description: payment.nazev || job?.nazev || payment.druh || "Invoice",
      amount: Number(payment.castka) || 0,
      issued: payment.vystaveno || "",
      due: payment.splatnost || "",
      paid: payment.zaplaceno || "",
      status: payment.zaplaceno ? "Paid" : overdue ? "Overdue" : "Awaiting payment",
    };
  }).sort((a, b) => {
    const rank = (item) => item.status === "Overdue" ? 0 : item.status === "Awaiting payment" ? 1 : 2;
    return rank(a) - rank(b) || String(b.due || b.paid || b.issued).localeCompare(String(a.due || a.paid || a.issued));
  });
  const expenses = (db.naklady || []).filter(Boolean).slice().sort((a, b) =>
    String(b.datum || "").localeCompare(String(a.datum || ""))
  ).map((expense) => ({
    id: expense.id,
    name: expense.popis || expense.druh || "Expense",
    category: expense.druh || "Other",
    amount: Number(expense.castka) || 0,
    date: expense.datum || "",
    recurring: !!expense.mesicne,
  }));
  const readyToInvoice = (db.zakazky || []).filter((job) => job && D.kFakturaci(job) > 0).map((job) => ({
    id: job.id,
    name: job.nazev || job.cislo || "Job",
    client: D.klient(job.klient)?.jmeno || "No client linked",
    amount: D.kFakturaci(job),
  }));
  const history = D.rok();
  // Meritko sloupcu pocita Bars sam z historyValues. Duplicitni maximum
  // v modelu nikdo necte, takze ho odstranime, aby se jednou nestalo
  // druhym, rozdilnym zdrojem pravdy o vysce grafu (audit 220 V5-18).
  return {
    balance: Number(db.nastaveni?.zustatek) || 0,
    balanceEntered: !!Number(db.nastaveni?.zustatek),
    receivedThisMonth: totals.zaplaceno,
    outstanding: totals.ceka,
    overdue: totals.poSplatnosti,
    readyToInvoice,
    payments,
    expenses,
    clients,
    history,
  };
}

function parseAmount(value) {
  return Number(String(value || "").replace(/\s/g, "").replace(",", "."));
}

// 276/uzel 6: chybova zprava castky nakladu je vazana na vstup pres
// aria-describedby; id drzi samostatny prvek, aby ji ctecka precetla u pole.
const NAKLAD_CASTKA_CHYBA_ID = "cash-amount-error";

function issueWithNumber(create, onError, onSuccess) {
  const D = data();
  const storage = window.Etalon?.sklad;
  if (storage && typeof storage.cisloFaktury === "function") {
    storage.cisloFaktury((number, message) => {
      if (message || !number) {
        onError(message || "The invoice number could not be reserved.");
        return;
      }
      if (!create(number)) onError("The invoice was not issued.");
      else onSuccess();
    });
    return;
  }
  if (D.prihlasen?.()) {
    onError("This build cannot issue an invoice number while signed in.");
    return;
  }
  if (!create("")) onError("The invoice was not issued.");
  else onSuccess();
}

// Vlastni kreslici vrstva: zadny Highcharts ani Framer kod
// (17b-motion-charts.md:166-181). Graf je staticky, bez pohybu,
// takze pod prefer-reduced-motion nepotrebuje zadnou vyjimku.
function Bars({ values, muted = [] }) {
  const top = Math.max(1, ...values.map((value) => Math.abs(Number(value) || 0)));
  const width = Math.max(values.length, 1) * 36;
  return (
    <svg className="money-bars" viewBox={`0 0 ${width} 120`} preserveAspectRatio="none"
      aria-hidden="true" focusable="false" data-s3-bars>
      {values.map((value, index) => {
        const amount = Math.abs(Number(value) || 0);
        const height = Math.max(amount ? 4 : 0, amount / top * 100);
        return (
          <rect key={index} x={index * 36 + 6} y={110 - height} width={24} height={height} rx={2}
            className={muted[index] ? "money-bars-muted" : undefined} />
        );
      })}
    </svg>
  );
}

/* Tichy outline symbol v prazdne tabulce (apple-liquid-glass.md:162-164).
   Table bere emptyText jako uzel, takze doslovny text zustava netknuty a
   ikona jen doplnuje vetu. Pouzivame --apa-text-tertiary z tokenu, ne novou
   barvu, a zadny data-ui="empty-state", aby prazdno.cjs v kase nevidelo
   nerozhodnuty stav, ktery by musel integrator dodatecne zarazovat.
   D79: dynamic ikona roste s pismem (AppIcon.jsx:82) a jmena jsou overena
   proti IKONY mape (AppIcon.jsx:124-143); puvodni "list" v ni nebylo. */
function EmptyHint({ icon, children }) {
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 'var(--apa-s1)',
      color: 'var(--apa-text-secondary)',
    }}>
      <AppIcon name={icon} size="xs" dynamic barva="var(--apa-text-tertiary)" />
      <span>{children}</span>
    </span>
  );
}

export function CashWorkspace() {
  const [model, setModel] = useState(readModel);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [jobInvoiceId, setJobInvoiceId] = useState(null);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [expenseAmountError, setExpenseAmountError] = useState("");
  const [invoice, setInvoice] = useState({ clientId: "", amount: "", description: "", due: "" });
  const [expense, setExpense] = useState({ amount: "", description: "", category: "Other", date: "", recurring: false });

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);

  const refresh = () => setModel(readModel());
  const closeInvoice = () => { setInvoiceOpen(false); setError(""); };
  const closeJobInvoice = () => { setJobInvoiceId(null); setError(""); };
  const complete = () => {
    setSaving(false);
    setInvoiceOpen(false);
    setJobInvoiceId(null);
    setError("");
    refresh();
  };
  const openInvoice = () => {
    const D = data();
    setInvoice({ clientId: "", amount: "", description: "", due: D.den(D.posun(D.dnes(), 14)) });
    setError("");
    setInvoiceOpen(true);
  };
  const openExpense = () => {
    const D = data();
    setExpense({ amount: "", description: "", category: "Other", date: D.den(D.dnes()), recurring: false });
    setError("");
    setExpenseAmountError("");
    setExpenseOpen(true);
  };
  // 276/uzel 6: priznaky neplatnosti zapisujeme primo na DOM vstup, protoze
  // cizi aria-describedby (hint vlozeny testem ci hostem) muze pribyt az po
  // renderu a Controls.jsx ho z JSX nepozna. React tyto atributy v JSX
  // nenastavuje (zustavaji undefined), takze je pri prekresleni nemaze.
  const updateExpenseAmount = (event) => {
    const input = event.target;
    const next = input.value;
    setExpense({ ...expense, amount: next });
    const invalid = !(parseAmount(next) > 0);
    setExpenseAmountError(invalid ? "An amount takes digits, for example 12.3." : "");
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    const ids = (input.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    const kept = ids.filter((id) => id !== NAKLAD_CASTKA_CHYBA_ID);
    if (invalid) kept.push(NAKLAD_CASTKA_CHYBA_ID);
    if (kept.length) input.setAttribute("aria-describedby", kept.join(" "));
    else input.removeAttribute("aria-describedby");
  };
  const submitInvoice = () => {
    const amount = parseAmount(invoice.amount);
    if (!invoice.clientId) { setError("Choose a client first."); return; }
    if (!(amount > 0)) { setError("Enter an amount greater than zero."); return; }
    setSaving(true);
    issueWithNumber(
      (number) => data().rucnaFaktura({
        klient: invoice.clientId,
        castka: amount,
        nazev: invoice.description,
        splatnost: invoice.due,
      }, number),
      (message) => { setError(message); setSaving(false); },
      complete
    );
  };
  const submitJobInvoice = () => {
    if (!jobInvoiceId) return;
    setSaving(true);
    issueWithNumber(
      (number) => data().fakturuj(jobInvoiceId, number),
      (message) => { setError(message); setSaving(false); },
      complete
    );
  };
  const submitExpense = () => {
    const amount = parseAmount(expense.amount);
    if (!(amount > 0)) { setError("Enter an amount greater than zero."); return; }
    setSaving(true);
    const id = data().novyNaklad({
      castka: amount,
      popis: expense.description,
      druh: expense.category,
      datum: expense.date,
      mesicne: expense.recurring,
    });
    if (!id) { setError("The expense was not recorded."); setSaving(false); return; }
    setExpenseOpen(false);
    setSaving(false);
    setError("");
    refresh();
  };
  const markPaid = (id) => { data().zaplat(id); refresh(); };

  const selectedJob = model.readyToInvoice.find((job) => job.id === jobInvoiceId);
  const categories = window.Etalon?.penize?.kategorie || ["Other"];
  const historyValues = model.history.map((month) => Number(month.castka) || 0);
  const historyTotal = historyValues.reduce((sum, value) => sum + value, 0);
  const topMonth = model.history.reduce((best, month) =>
    (Number(month.castka) || 0) > (Number(best?.castka) || 0) ? month : best, null);

  // Viditelný text akcí zustava (je zakotven v projdi/ux-states), ale ctecka
  // obrazovky potrebuje rozlisit kazdy radek. Doplnime jen aria-label z
  // cisla faktury ci nazvu zakazky; geometrii a pocet tlacitek to nemeni.
  const invoiceColumns = [
    { key: "invoice", label: "Invoice", rowHeader: true },
    { key: "client", label: "Client" },
    { key: "status", label: "Status" },
    { key: "due", label: "Due", render: (row) => row.due ? date(row.due) : "" },
    { key: "amount", label: "Amount (Kč)", numeric: true, render: (row) => money(row.amount) },
    {
      key: "action", label: "", numeric: true,
      render: (row) => row.paid || !row.issued ? "" : (
        <Button size="small" data-cash-mark-paid={row.id}
          aria-label={`Mark ${row.invoice} paid`} onClick={() => markPaid(row.id)}>Mark paid</Button>
      ),
    },
  ];
  const expenseColumns = [
    { key: "name", label: "Cost", rowHeader: true },
    { key: "category", label: "Category" },
    { key: "date", label: "Date", render: (row) => date(row.date) },
    { key: "amount", label: "Amount (Kč)", numeric: true, render: (row) => money(row.amount) },
  ];
  const readyColumns = [
    { key: "name", label: "Job", rowHeader: true },
    { key: "client", label: "Client" },
    { key: "amount", label: "Ready (Kč)", numeric: true, render: (row) => money(row.amount) },
    {
      key: "action", label: "", numeric: true,
      render: (row) => (
        <Button size="small" data-cash-invoice-job={row.id}
          aria-label={`Issue invoice for ${row.name}`}
          onClick={() => { setError(""); setJobInvoiceId(row.id); }}>Issue invoice</Button>
      ),
    },
  ];

  // shoda 402 proti 1440: tri tabulky v Data.jsx maji v DOM tabulku i
  // kompaktni seznam, ale media query pod 768 px tabulku skryje a seznam
  // ukaze, na stole je to naopak. Odtud 6/20 stitku, 0/19 radku tabulky a
  // 37/20 radku seznamu (zmereno 17. 11. 2026). Stejne CSS display na obou
  // sirinkach drzi tentazy DOM i viditelnost; faktury, naklady, castky,
  // popisky a zarovnani cisel zustavaji netknute.
  // Bez overflow:visible na .pap-data-table a max-height:none na scrollu
  // by se vratil orez 8 proti 9 tlacitkum na 402 proti 1440, ktery uz
  // zmeril Cashflow.jsx (17. 11. 2026) a ktery hrozi i zde. Vsechny
  // data-cash akce, popisky a castky zustavaji viditelne.
  return (
    <Box component="main" className="money-workspace money-cash"
      sx={WORKSPACE_SX}
      data-view="kasa" data-p="kasa" data-ui="cash-workspace">
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" sx={EYEBROW_SX}>
            Money, actual records
          </Typography>
          <Typography className="money-title" component="h1" variant="h4" sx={TITLE_SX}>Cash</Typography>
          <Typography className="money-intro" component="p" variant="body2" sx={INTRO_SX}>
            Collected invoices, money still owed and costs already recorded. Forecasts live in Runway.
          </Typography>
        </div>
        <div className="money-header-actions">
          <Button data-cash-new-invoice onClick={openInvoice}>New invoice</Button>
          <Button variant="secondary" data-cash-add-expense aria-label="Add expense" onClick={openExpense}>Record expense</Button>
        </div>
      </header>

      {/* Audit 245/33 U1-3: pap-data-metric-row z Data.jsx zustava v seznamu
          trid a pridava se money-metrics, aby KPI mrizku ridila pravidla
          money.css. Ragged 3 plus 1 na 768 se sjednoti na 4/2/1. U1-2: tri
          soucty z D.penize() ukazuji cislo i pri nule, slovo jen u zustatku. */}
      {/* D79: pojmenovana skupina da ctecce kontext ctyri cisel, kazda karta
          si ponechava svuj data-p hook a vlastni pristupny nazev. */}
      <MetricRow className="pap-data-metric-row money-metrics" role="group" aria-label="Cash figures">
        <Box className="money-metric" data-p="balance" sx={METRIKA_SX}>
          <MetricCard label="Actual cash"
            value={model.balanceEntered ? money(model.balance) : "Not recorded"}
            unit={model.balanceEntered ? "Kč" : undefined}
            hint={model.balanceEntered ? "Opening balance from Settings" : "Set it in Settings to unlock the forecast"} />
        </Box>
        <Box className="money-metric" data-p="zaplaceno" sx={METRIKA_SX}>
          <MetricCard label="Received this month" value={money(model.receivedThisMonth)}
            unit={model.receivedThisMonth > 0 ? "Kč" : undefined}
            hint="Paid invoices dated this month" />
        </Box>
        <Box className="money-metric" data-p="ceka" sx={METRIKA_SX}>
          <MetricCard label="Open invoices" value={money(model.outstanding)}
            unit={model.outstanding > 0 ? "Kč" : undefined}
            hint="Issued, not paid; includes past due" />
        </Box>
        <Box className="money-metric" data-p="poSplatnosti" sx={METRIKA_SX}>
          <MetricCard label="Past due" value={money(model.overdue)}
            unit={model.overdue > 0 ? "Kč" : undefined}
            hint={model.overdue > 0 ? "Needs follow up" : "Issued invoices past their due date"} />
        </Box>
      </MetricRow>

      <Box className="money-charts">
        <Box className="money-chart" data-p="jiskraRok">
          <ChartFrame title="Money received" caption="Paid invoices by month, last 12 months"
            units="Kč" series={[{ key: "paid", label: "Paid" }]}
            points={model.history.map((month) => ({
              label: month.nazev, paid: money(month.castka),
            }))}
            textAlternative={`Paid invoices over the last 12 months total ${money(historyTotal)}. ${
              topMonth ? `The largest month was ${topMonth.nazev} at ${money(topMonth.castka)}.` : ""
            } Exact monthly amounts are in the table below.`}>
            <div className="money-plot-body">
              <Bars values={historyValues} />
              <div className="money-labels">
                {model.history.map((month) => (
                  <span className="money-label" key={`${month.mesic.getFullYear()}-${month.mesic.getMonth()}`}>
                    {month.popisek}
                  </span>
                ))}
              </div>
            </div>
          </ChartFrame>
        </Box>
        <Box className="money-chart" data-p="rozpad">
          <ChartFrame title="Invoice status" caption="This month's position and what is still owed"
            units="Kč" series={[{ key: "amount", label: "Amount" }]}
            points={[
              { label: "Received this month", amount: money(model.receivedThisMonth) },
              { label: "Open invoices", amount: money(model.outstanding) },
              { label: "Past due", amount: money(model.overdue) },
            ]}
            textAlternative={`This month ${money(model.receivedThisMonth)} was received. ${money(model.outstanding)} stays open on issued invoices, of which ${money(model.overdue)} is past due. Past due is a part of open invoices, not an extra amount.`}>
            <div className="money-plot-body">
              <Bars values={[model.receivedThisMonth, model.outstanding, model.overdue]} muted={[false, false, true]} />
              <div className="money-labels">
                <span className="money-label">Received</span>
                <span className="money-label">Open</span>
                <span className="money-label">Past due</span>
              </div>
            </div>
          </ChartFrame>
        </Box>
      </Box>

      <Box className="money-columns">
        <Box className="money-column money-section" data-p="vsePlatby">
          <div className="money-section-head">
            <Typography component="h2" sx={SECTION_TITLE_SX}>Invoices</Typography>
            <Typography component="p" sx={SECTION_INTRO_SX}>
              Amounts in Kč. Overdue items come first.
            </Typography>
          </div>
          <Table caption="Issued invoices with amounts in Kč" columns={invoiceColumns}
            rows={model.payments} rowKey="id"
            emptyText={<EmptyHint icon="wallet">No invoices recorded.</EmptyHint>} />
        </Box>
        <Box className="money-column money-section" data-p="naklady">
          <div className="money-section-head">
            <Typography component="h2" sx={SECTION_TITLE_SX}>Recorded costs</Typography>
            <Button size="small" data-cash-add-expense-short onClick={openExpense}>Add cost</Button>
          </div>
          <Table caption="Recorded expenses with amounts in Kč" columns={expenseColumns}
            rows={model.expenses} rowKey="id"
            emptyText={<EmptyHint icon="tag">No costs recorded.</EmptyHint>} />
        </Box>
      </Box>

      <Box className="money-section" data-p="kfakturaciRozpad">
        <div className="money-section-head">
          <Typography component="h2" sx={SECTION_TITLE_SX}>Ready to invoice</Typography>
          <Button size="small" variant="text" aria-label="Show all jobs"
            onClick={() => navigate("zakazky")}>All jobs</Button>
        </div>
        <Table caption="Delivered job value not yet invoiced, in Kč" columns={readyColumns}
          rows={model.readyToInvoice} rowKey="id"
          emptyText={<EmptyHint icon="briefcase">Nothing is ready to invoice.</EmptyHint>} />
      </Box>

      {/* Ukládani pouziva sdileny loading stav misto disabled: tlacitko drzi
          fokus, ma aria-busy a spinner. V klidu (saving=false) je DOM stejny
          jako drive, takze se zadny zmereny snimek ci rohatka nehne.
          D79: obsah plachty drzi tokenovy rytmus formularu, material papiru
          zustava na sdilene UiSheet (overlays.css:181-196), ne duplikovany. */}
      <UiSheet open={invoiceOpen} onClose={closeInvoice} title="Issue a manual invoice"
        actions={
          <>
            <Button variant="secondary" onClick={closeInvoice} disabled={saving}>Cancel</Button>
            <Button onClick={submitInvoice} loading={saving}
              disabled={!model.clients.length}
              data-cash-save-invoice>Issue invoice</Button>
          </>
        }>
        <Box className="money-form" sx={FORM_SX}>
          <TextField select label="Client" value={invoice.clientId}
            SelectProps={{ native: true, inputProps: { "aria-label": "Client" } }}
            onChange={(event) => setInvoice({ ...invoice, clientId: event.target.value })}>
            {model.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </TextField>
          <div className="money-form-grid">
            <TextField label="Amount, Kč" inputMode="decimal" value={invoice.amount}
              onChange={(event) => setInvoice({ ...invoice, amount: event.target.value })} />
            <TextField label="Due date" type="date" value={invoice.due} InputLabelProps={{ shrink: true }}
              onChange={(event) => setInvoice({ ...invoice, due: event.target.value })} />
          </div>
          <TextField label="What for" value={invoice.description}
            onChange={(event) => setInvoice({ ...invoice, description: event.target.value })} />
          {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
        </Box>
      </UiSheet>

      <UiSheet open={Boolean(jobInvoiceId)} onClose={closeJobInvoice} title="Invoice delivered work"
        actions={
          <>
            <Button variant="secondary" onClick={closeJobInvoice} disabled={saving}>Cancel</Button>
            <Button onClick={submitJobInvoice} loading={saving}
              disabled={!selectedJob}>Issue invoice</Button>
          </>
        }>
        {selectedJob ? (
          <Box data-cash-job-invoice={selectedJob.id} sx={FORM_SX}>
            <Typography component="h3" variant="subtitle1">{selectedJob.name}</Typography>
            {/* Audit 245/33 U1-1: MUI palette text.secondary pochazi z jedine
                light palety (#48484a, theme.jsx:122, :236, :279) a v Noci na
                papire plachty (#1c1c1e) dava 1,86:1. Tmava vetev theme.jsx:
                427-435 prepisuje Dialog/Menu/Popover, ne Drawer, ktery UiSheet
                pouziva (Overlays.jsx:289). Token ma v Noci 13,80:1 vuci
                --apa-bg a 11,18:1 vuci --apa-surface (tokens.css:165-168). */}
            <Typography component="p" variant="body2" sx={{ color: "var(--apa-text-secondary)" }}>{selectedJob.client}</Typography>
            <Typography component="p" variant="body2">
              Remaining invoice value: {money(selectedJob.amount)}
            </Typography>
          </Box>
        ) : (
          <UiAlert severity="info">This job has no remaining value ready to invoice.</UiAlert>
        )}
        {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
      </UiSheet>

      <UiSheet open={expenseOpen} onClose={() => { setExpenseOpen(false); setExpenseAmountError(""); }} title="Record a cost"
        actions={
          <>
            <Button variant="secondary" onClick={() => setExpenseOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submitExpense} loading={saving} data-cash-save-expense>Save cost</Button>
          </>
        }>
        <Box className="money-form" sx={FORM_SX}>
          <div className="money-form-grid">
            <TextField label="Amount, Kč" inputMode="decimal" value={expense.amount}
              inputProps={{ "data-pole": "castka" }}
              onChange={updateExpenseAmount} />
            <TextField label="Date" type="date" value={expense.date} InputLabelProps={{ shrink: true }}
              onChange={(event) => setExpense({ ...expense, date: event.target.value })} />
          </div>
          {expenseAmountError ? (
            <p id={NAKLAD_CASTKA_CHYBA_ID} role="alert" className="ui-field-error">
              {expenseAmountError}
            </p>
          ) : null}
          <TextField label="What" value={expense.description}
            onChange={(event) => setExpense({ ...expense, description: event.target.value })} />
          <TextField select label="Category" value={expense.category}
            SelectProps={{ native: true, inputProps: { "aria-label": "Category" } }}
            onChange={(event) => setExpense({ ...expense, category: event.target.value })}>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </TextField>
          {/* Holý checkbox mel cíl zhruba 13 bodu a jmeno jen z obalujiciho
              labelu. Sdilena Switch da 44 bodu celému radku, roli switch a
              jmeno z popisku; do zaznamu se porad zapisuje mesicne jako
              booleán, takze se data ani vypocet nepritezuji. D79 pridava
              popis, aby vyznam mesicniho opakovani nesl i text, nejen
              poloha jezdce (HIG 2.11, audio/keyboard friendly). */}
          <Switch label="Repeats monthly" description="Adds the same cost every month."
            checked={expense.recurring}
            onChange={(_event, checked) => setExpense({ ...expense, recurring: checked })} />
          {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
        </Box>
      </UiSheet>
    </Box>
  );
}

export default CashWorkspace;
