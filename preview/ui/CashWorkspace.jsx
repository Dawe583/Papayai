import { useEffect, useRef, useState } from "react";
import {
  Button,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./cash.css";
import "./components.css";

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Cash data is unavailable");
  return D;
}

function formatMoney(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function formatDate(value) {
  if (!value) return "No date";
  const D = data();
  return D.datum(D.zDne(value));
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
      overdue,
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
  const maxHistory = Math.max(0, ...history.map((month) => Number(month.castka) || 0));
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
    maxHistory,
  };
}

function parseAmount(value) {
  return Number(String(value || "").replace(/\s/g, "").replace(",", "."));
}

function navigate(route) {
  window.Etalon?.app?.jdi(route);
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
      const result = create(number);
      if (!result) onError("The invoice was not issued.");
      else onSuccess();
    });
    return;
  }
  if (D.prihlasen?.()) {
    onError("This build cannot issue an invoice number while signed in.");
    return;
  }
  const result = create("");
  if (!result) onError("The invoice was not issued.");
  else onSuccess();
}

function MetricLine({ label, value, detail, emphasis }) {
  return (
    <div className={`cash-metric-line${emphasis ? " cash-metric-emphasis" : ""}`}>
      <div>
        <span>{label}</span>
        {detail && <small>{detail}</small>}
      </div>
      <strong>{value}</strong>
    </div>
  );
}

function InvoiceRow({ item, onMarkPaid }) {
  return (
    <li className={`cash-record cash-record-${item.status.toLowerCase().replace(/\s/g, "-")}`} data-cash-payment={item.id}>
      <div className="cash-record-main">
        <span className="cash-record-state">{item.status}</span>
        <strong>{item.invoice} · {item.client}</strong>
        <span>{item.description}</span>
        <small>{item.issued ? `Issued ${formatDate(item.issued)}` : "Not issued"}{item.due ? ` · Due ${formatDate(item.due)}` : ""}</small>
      </div>
      <div className="cash-record-action">
        <strong>{formatMoney(item.amount)}</strong>
        {!item.paid && item.issued && (
          <Button
            variant="text"
            color="info"
            data-cash-mark-paid={item.id}
            onClick={() => onMarkPaid(item.id)}
            sx={{ minHeight: 44, whiteSpace: "nowrap" }}
          >
            Mark paid
          </Button>
        )}
      </div>
    </li>
  );
}

export default function CashWorkspace({ invoiceDraftRequest, onInvoiceDraftClose }) {
  const [model, setModel] = useState(readModel);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [jobInvoiceId, setJobInvoiceId] = useState(null);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [invoice, setInvoice] = useState({ clientId: "", amount: "", description: "", due: "" });
  const [expense, setExpense] = useState({ amount: "", description: "", category: "Other", date: "", recurring: false });
  const requestSeen = useRef(null);

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);
  useEffect(() => {
    if (!invoiceDraftRequest || requestSeen.current === invoiceDraftRequest.id) return;
    requestSeen.current = invoiceDraftRequest.id;
    setError("");
    setJobInvoiceId(invoiceDraftRequest.jobId || null);
  }, [invoiceDraftRequest]);

  const closeManualInvoice = () => {
    setInvoiceOpen(false);
    setError("");
  };
  const closeJobInvoice = () => {
    setJobInvoiceId(null);
    setError("");
    onInvoiceDraftClose?.();
  };
  const completeInvoice = () => {
    setSaving(false);
    setInvoiceOpen(false);
    setJobInvoiceId(null);
    setError("");
    onInvoiceDraftClose?.();
    setModel(readModel());
  };

  const openManualInvoice = () => {
    const D = data();
    setInvoice({
      clientId: "",
      amount: "",
      description: "",
      due: D.den(D.posun(D.dnes(), 14)),
    });
    setError("");
    setInvoiceOpen(true);
  };

  const submitManualInvoice = () => {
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
      completeInvoice
    );
  };

  const submitJobInvoice = () => {
    if (!jobInvoiceId) return;
    setSaving(true);
    issueWithNumber(
      (number) => data().fakturuj(jobInvoiceId, number),
      (message) => { setError(message); setSaving(false); },
      completeInvoice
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
    setModel(readModel());
  };

  const markPaid = (id) => {
    data().zaplat(id);
    setModel(readModel());
  };

  const selectedJob = model.readyToInvoice.find((job) => job.id === jobInvoiceId);
  const categoryOptions = window.Etalon?.penize?.kategorie || ["Other"];

  return (
    <VuiBox className="vision-react-surface cash-workspace" data-ui="cash-workspace" minWidth={0}>
      <header className="cash-header">
        <div>
          <p className="cash-eyebrow">Money · actual records</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Cash</VuiTypography>
          <p className="cash-intro">Collected invoices, money still owed, and costs already recorded. Forecast belongs in Runway.</p>
        </div>
        <div className="cash-header-actions">
          <VuiButton data-cash-new-invoice onClick={openManualInvoice} variant="gradient" color="info" sx={{ minHeight: 44 }}>
            New invoice
          </VuiButton>
          <VuiButton data-cash-add-expense onClick={() => {
            const D = data();
            setExpense({ amount: "", description: "", category: "Other", date: D.den(D.dnes()), recurring: false });
            setError("");
            setExpenseOpen(true);
          }} variant="outlined" color="white" sx={{ minHeight: 44 }}>
            Record expense
          </VuiButton>
        </div>
      </header>

      <section className="cash-position" aria-label="Actual cash position">
        <div className="cash-balance" data-cash-balance>
          <span>Actual cash</span>
          <strong>{model.balanceEntered ? formatMoney(model.balance) : "Balance not recorded"}</strong>
          {!model.balanceEntered && (
            <button type="button" className="cash-inline-action" onClick={() => navigate("nastaveni")}>
              Enter balance in Settings
            </button>
          )}
        </div>
        <div className="cash-metrics" aria-label="Recorded cash totals">
          <MetricLine label="Received this month" value={formatMoney(model.receivedThisMonth)} />
          <MetricLine label="Open invoices" value={formatMoney(model.outstanding)} detail="Issued, not paid" />
          <MetricLine label="Past due" value={formatMoney(model.overdue)} emphasis={model.overdue > 0} />
        </div>
      </section>

      <div className="cash-links" aria-label="Other money views">
        <button type="button" onClick={() => navigate("vyhled")}>Open Runway forecast <span aria-hidden="true">↗</span></button>
        <button type="button" onClick={() => navigate("cashflow")}>Review recurring cashflow <span aria-hidden="true">↗</span></button>
      </div>

      <section className="cash-history" data-cash-history>
        <div className="cash-section-heading">
          <div>
            <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">Money received</VuiTypography>
            <p>Paid invoices by month. This is history, not a projection.</p>
          </div>
          <strong>{formatMoney(model.history.reduce((sum, item) => sum + (Number(item.castka) || 0), 0))}</strong>
        </div>
        {model.maxHistory > 0 ? (
          <ol className="cash-history-bars">
            {model.history.map((item) => {
              const value = Number(item.castka) || 0;
              const height = model.maxHistory ? Math.max(value ? 8 : 0, value / model.maxHistory * 100) : 0;
              return (
                <li key={`${item.mesic.getFullYear()}-${item.mesic.getMonth()}`} data-cash-history-month>
                  <span className="cash-history-value">{value ? formatMoney(value) : ""}</span>
                  <span className="cash-history-track" aria-label={`${item.nazev}: ${formatMoney(value)}`}>
                    <i style={{ height: `${height}%` }} />
                  </span>
                  <span className="cash-history-label">{item.popisek}</span>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="cash-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
            <AppIcon name="wallet" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No paid invoices in the last 12 months.</VuiTypography>
          </div>
        )}
      </section>

      <div className="cash-registers">
        <section className="cash-register" data-cash-invoices>
          <div className="cash-section-heading">
            <div>
              <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">Invoices</VuiTypography>
              <p>Resolve overdue items before reviewing the rest.</p>
            </div>
            <Button data-cash-new-invoice-short onClick={openManualInvoice} sx={{ minHeight: 44 }}>Issue manual invoice</Button>
          </div>
          {model.payments.length ? (
            <ol className="cash-record-list">
              {model.payments.map((item) => <InvoiceRow key={item.id} item={item} onMarkPaid={markPaid} />)}
            </ol>
          ) : (
            <div className="cash-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
              <AppIcon name="file-text" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <VuiTypography variant="button" color="text" fontWeight="medium">No invoices recorded.</VuiTypography>
            </div>
          )}
        </section>

        <section className="cash-register" data-cash-expenses>
          <div className="cash-section-heading">
            <div>
              <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">Recorded costs</VuiTypography>
              <p>Actual expense entries, separate from recurring forecasts.</p>
            </div>
            <Button onClick={() => {
              const D = data();
              setExpense({ amount: "", description: "", category: "Other", date: D.den(D.dnes()), recurring: false });
              setError("");
              setExpenseOpen(true);
            }} sx={{ minHeight: 44 }}>Add cost</Button>
          </div>
          {model.expenses.length ? (
            <ol className="cash-record-list">
              {model.expenses.map((item) => (
                <li className="cash-record cash-expense-row" data-cash-expense={item.id} key={item.id}>
                  <div className="cash-record-main">
                    <span className="cash-record-state">{item.category}{item.recurring ? " · Monthly" : ""}</span>
                    <strong>{item.name}</strong>
                    <small>{formatDate(item.date)}</small>
                  </div>
                  <strong>{formatMoney(item.amount)}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <div className="cash-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
              <AppIcon name="wallet" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <VuiTypography variant="button" color="text" fontWeight="medium">No costs recorded.</VuiTypography>
            </div>
          )}
        </section>
      </div>

      <section className="cash-ready" data-cash-ready-to-invoice>
        <div className="cash-section-heading">
          <div>
            <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">Ready to invoice</VuiTypography>
            <p>Only delivered job value not already invoiced.</p>
          </div>
          <button type="button" className="cash-inline-action" onClick={() => navigate("zakazky")}>Open jobs</button>
        </div>
        {model.readyToInvoice.length ? (
          <ol className="cash-ready-list">
            {model.readyToInvoice.map((job) => (
              <li key={job.id} data-cash-ready-job={job.id}>
                <div><strong>{job.name}</strong><span>{job.client}</span></div>
                <strong>{formatMoney(job.amount)}</strong>
                <Button data-cash-invoice-job={job.id} onClick={() => { setError(""); setJobInvoiceId(job.id); }} sx={{ minHeight: 44 }}>Issue invoice</Button>
              </li>
            ))}
          </ol>
        ) : (
            <div className="cash-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
              <AppIcon name="file-text" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <VuiTypography variant="button" color="text" fontWeight="medium">Nothing is ready to invoice.</VuiTypography>
            </div>
          )}
      </section>

      {invoiceOpen && (
        <Sheet
          otevreny={invoiceOpen}
          nadpis="Issue a manual invoice"
          naZavrit={closeManualInvoice}
        >
          <TextField select label="Client" value={invoice.clientId} onChange={(event) => setInvoice({ ...invoice, clientId: event.target.value })} fullWidth>
            {model.clients.map((client) => <MenuItem key={client.id} value={client.id}>{client.name}</MenuItem>)}
          </TextField>
          <TextField label="Amount, Kč" inputMode="decimal" value={invoice.amount} onChange={(event) => setInvoice({ ...invoice, amount: event.target.value })} fullWidth />
          <TextField label="What for" value={invoice.description} onChange={(event) => setInvoice({ ...invoice, description: event.target.value })} fullWidth />
          <TextField label="Due date" type="date" value={invoice.due} onChange={(event) => setInvoice({ ...invoice, due: event.target.value })} fullWidth InputLabelProps={{ shrink: true }} />
          {error && <p className="cash-form-error" role="alert">{error}</p>}
          <div className="app-sheet-akce">
            <Button onClick={closeManualInvoice} disabled={saving} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button onClick={submitManualInvoice} disabled={saving || !model.clients.length} variant="contained" sx={{ minHeight: 44 }}>Issue invoice</Button>
          </div>
        </Sheet>
      )}

      {Boolean(jobInvoiceId) && (
        <Sheet
          otevreny={Boolean(jobInvoiceId)}
          nadpis="Invoice delivered work"
          naZavrit={closeJobInvoice}
        >
          {selectedJob ? (
            <div className="cash-job-invoice" data-cash-job-invoice={selectedJob.id}>
              <strong>{selectedJob.name}</strong>
              <span>{selectedJob.client}</span>
              <span>Remaining invoice value: {formatMoney(selectedJob.amount)}</span>
            </div>
          ) : (
            <p className="cash-form-error" role="alert">This job has no remaining value ready to invoice.</p>
          )}
          {error && <p className="cash-form-error" role="alert">{error}</p>}
          <div className="app-sheet-akce">
            <Button onClick={closeJobInvoice} disabled={saving} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button onClick={submitJobInvoice} disabled={saving || !selectedJob} variant="contained" sx={{ minHeight: 44 }}>Issue invoice</Button>
          </div>
        </Sheet>
      )}

      {expenseOpen && (
        <Sheet
          otevreny={expenseOpen}
          nadpis="Record a cost"
          naZavrit={() => setExpenseOpen(false)}
        >
          <TextField label="Amount, Kč" inputMode="decimal" value={expense.amount} onChange={(event) => setExpense({ ...expense, amount: event.target.value })} fullWidth />
          <TextField label="What" value={expense.description} onChange={(event) => setExpense({ ...expense, description: event.target.value })} fullWidth />
          <TextField select label="Category" value={expense.category} onChange={(event) => setExpense({ ...expense, category: event.target.value })} fullWidth>
            {categoryOptions.map((category) => <MenuItem key={category} value={category}>{category}</MenuItem>)}
          </TextField>
          <TextField label="Date" type="date" value={expense.date} onChange={(event) => setExpense({ ...expense, date: event.target.value })} fullWidth InputLabelProps={{ shrink: true }} />
          <FormControlLabel control={<Switch checked={expense.recurring} onChange={(event) => setExpense({ ...expense, recurring: event.target.checked })} />} label="Repeats monthly" />
          {error && <p className="cash-form-error" role="alert">{error}</p>}
          <div className="app-sheet-akce">
            <Button onClick={() => setExpenseOpen(false)} disabled={saving} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button onClick={submitExpense} disabled={saving} variant="contained" sx={{ minHeight: 44 }}>Save cost</Button>
          </div>
        </Sheet>
      )}
    </VuiBox>
  );
}
