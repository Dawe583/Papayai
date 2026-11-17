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

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Cash data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

/* cislo() zamerne vraci "0" (data.js:2414-2420), takze money(0) ukaze
   "0 Kc". Actual cash uz pri chybejicim zustatku rika "Not recorded".
   Dalsi tri metriky musi rici slovo take, jinak jedna karta rika cislo a
   hint zaroven slovo. Unit se u slova nesmi renderovat, aby nevzniklo
   "Not recorded Kc". */
function moneyNeboSlovo(hodnota) {
  return Number(hodnota) > 0 ? money(hodnota) : "Not recorded";
}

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
   nerozhodnuty stav, ktery by musel integrator dodatecne zarazovat. */
function EmptyHint({ icon, children }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--apa-s1)" }}>
      <AppIcon name={icon} size="xs" barva="var(--apa-text-tertiary)" />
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
    setExpenseOpen(true);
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
      sx={{
        '& .pap-data-table': { overflow: 'visible' },
        '& .pap-data-table__scroll': { display: 'block', maxHeight: 'none', overflow: 'visible' },
        '& .pap-data-table__list': { display: 'none' },
      }}
      data-view="kasa" data-p="kasa" data-ui="cash-workspace">
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, actual records
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Cash</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            Collected invoices, money still owed and costs already recorded. Forecasts live in Runway.
          </Typography>
        </div>
        <div className="money-header-actions">
          <Button data-cash-new-invoice onClick={openInvoice}>New invoice</Button>
          <Button variant="secondary" data-cash-add-expense onClick={openExpense}>Record expense</Button>
        </div>
      </header>

      <MetricRow>
        <Box data-p="balance">
          <MetricCard label="Actual cash"
            value={model.balanceEntered ? money(model.balance) : "Not recorded"}
            unit={model.balanceEntered ? "Kč" : undefined}
            hint={model.balanceEntered ? "Opening balance from Settings" : "Set it in Settings to unlock the forecast"} />
        </Box>
        <Box data-p="zaplaceno">
          <MetricCard label="Received this month" value={moneyNeboSlovo(model.receivedThisMonth)}
            unit={model.receivedThisMonth > 0 ? "Kč" : undefined}
            hint="Paid invoices dated this month" />
        </Box>
        <Box data-p="ceka">
          <MetricCard label="Open invoices" value={moneyNeboSlovo(model.outstanding)}
            unit={model.outstanding > 0 ? "Kč" : undefined}
            hint="Issued, not paid; includes past due" />
        </Box>
        <Box data-p="poSplatnosti">
          <MetricCard label="Past due" value={moneyNeboSlovo(model.overdue)}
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
            <Typography component="h2" variant="h5">Invoices</Typography>
            <Typography component="p" variant="body2" color="text.secondary">
              Amounts in Kč. Overdue items come first.
            </Typography>
          </div>
          <Table caption="Issued invoices with amounts in Kč" columns={invoiceColumns}
            rows={model.payments} rowKey="id"
            emptyText={<EmptyHint icon="wallet">No invoices recorded.</EmptyHint>} />
        </Box>
        <Box className="money-column money-section" data-p="naklady">
          <div className="money-section-head">
            <Typography component="h2" variant="h5">Recorded costs</Typography>
            <Button size="small" data-cash-add-expense-short onClick={openExpense}>Add cost</Button>
          </div>
          <Table caption="Recorded expenses with amounts in Kč" columns={expenseColumns}
            rows={model.expenses} rowKey="id"
            emptyText={<EmptyHint icon="list">No costs recorded.</EmptyHint>} />
        </Box>
      </Box>

      <Box className="money-section" data-p="kfakturaciRozpad">
        <div className="money-section-head">
          <Typography component="h2" variant="h5">Ready to invoice</Typography>
          <Button size="small" variant="text" onClick={() => navigate("zakazky")}>All jobs</Button>
        </div>
        <Table caption="Delivered job value not yet invoiced, in Kč" columns={readyColumns}
          rows={model.readyToInvoice} rowKey="id"
          emptyText={<EmptyHint icon="briefcase">Nothing is ready to invoice.</EmptyHint>} />
      </Box>

      {/* Ukládani pouziva sdileny loading stav misto disabled: tlacitko drzi
          fokus, ma aria-busy a spinner. V klidu (saving=false) je DOM stejny
          jako drive, takze se zadny zmereny snimek ci rohatka nehne. */}
      <UiSheet open={invoiceOpen} onClose={closeInvoice} title="Issue a manual invoice"
        actions={
          <>
            <Button variant="secondary" onClick={closeInvoice} disabled={saving}>Cancel</Button>
            <Button onClick={submitInvoice} loading={saving}
              disabled={!model.clients.length}
              data-cash-save-invoice>Issue invoice</Button>
          </>
        }>
        <div className="money-form">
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
        </div>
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
          <div data-cash-job-invoice={selectedJob.id}>
            <Typography component="h3" variant="subtitle1">{selectedJob.name}</Typography>
            <Typography component="p" variant="body2" color="text.secondary">{selectedJob.client}</Typography>
            <Typography component="p" variant="body2">
              Remaining invoice value: {money(selectedJob.amount)}
            </Typography>
          </div>
        ) : (
          <UiAlert severity="info">This job has no remaining value ready to invoice.</UiAlert>
        )}
        {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
      </UiSheet>

      <UiSheet open={expenseOpen} onClose={() => setExpenseOpen(false)} title="Record a cost"
        actions={
          <>
            <Button variant="secondary" onClick={() => setExpenseOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submitExpense} loading={saving} data-cash-save-expense>Save cost</Button>
          </>
        }>
        <div className="money-form">
          <div className="money-form-grid">
            <TextField label="Amount, Kč" inputMode="decimal" value={expense.amount}
              onChange={(event) => setExpense({ ...expense, amount: event.target.value })} />
            <TextField label="Date" type="date" value={expense.date} InputLabelProps={{ shrink: true }}
              onChange={(event) => setExpense({ ...expense, date: event.target.value })} />
          </div>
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
              booleán, takze se data ani vypocet nepritezuji. */}
          <Switch label="Repeats monthly" checked={expense.recurring}
            onChange={(_event, checked) => setExpense({ ...expense, recurring: checked })} />
          {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
        </div>
      </UiSheet>
    </Box>
  );
}

export default CashWorkspace;
