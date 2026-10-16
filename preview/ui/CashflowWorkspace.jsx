import { useEffect, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import "./cashflow.css";

function source() {
  const D = window.Etalon?.data;
  const flow = window.Etalon?.cashflow;
  if (!D || !flow) throw new Error("Papayai Cashflow data is unavailable");
  return { D, flow };
}

function readModel() {
  const { D, flow } = source();
  const recurring = flow.opakujici();
  const overdue = flow.overdue().map((item) => {
    const payment = item.platba;
    const job = payment.zakazka ? D.zakazka(payment.zakazka) : null;
    const clientId = job?.klient || payment.klient;
    return {
      id: payment.id,
      number: payment.cislo || "Invoice",
      name: payment.nazev || job?.nazev || payment.druh || "Invoice",
      client: clientId ? D.klient(clientId)?.jmeno || "Client" : "No client linked",
      amount: Number(payment.castka) || 0,
      daysLate: item.dnu,
      level: item.stupen,
      reminder: flow.textUpominky(item),
    };
  });
  const contracts = (D.db.zakazky || []).filter((job) => job && job.faze === 7 && Number(job.pausal) > 0).map((job) => ({
    id: job.id,
    name: job.nazev || job.cislo || "Contract",
    client: D.klient(job.klient)?.jmeno || "No client linked",
    amount: Number(job.pausal) || 0,
  }));
  const expenses = (D.db.naklady || []).filter((item) => item && item.mesicne).map((item) => ({
    id: item.id,
    name: item.popis || item.nazev || item.druh || "Monthly cost",
    category: item.druh || "Other",
    amount: Number(item.castka) || 0,
  }));
  return {
    recurring,
    subscriptions: flow.predplatne(),
    overdue,
    contracts,
    expenses,
    vat: flow.dphDopad(),
    advances: flow.zalohy(),
  };
}

function formatMoney(value) {
  return `${source().D.cislo(Number(value) || 0)} Kč`;
}

function formatDate(value) {
  if (!value) return "Date not set";
  const { D } = source();
  return D.datum(D.zDne(value));
}

function SubscriptionRow({ item, onPaid, onRemove }) {
  return (
    <li className="cashflow-subscription" data-cashflow-subscription-id={item.id}>
      <div className="cashflow-line-main">
        <strong>{item.nazev || "Subscription"}</strong>
        <span>Next payment · {formatDate(item.dalsi)}</span>
        {item.poznamka && <small>{item.poznamka}</small>}
      </div>
      <strong className="cashflow-amount">{formatMoney(item.castka)}</strong>
      <div className="cashflow-line-actions">
        <Button data-cashflow-pay-subscription={item.id} onClick={() => onPaid(item.id)} sx={{ minHeight: 44, color: "#b9f1d8" }}>
          Mark paid
        </Button>
        <Button data-cashflow-remove-subscription={item.id} onClick={() => onRemove(item.id)} sx={{ minHeight: 44, color: "#ffaaa5" }}>
          Remove
        </Button>
      </div>
    </li>
  );
}

export default function CashflowWorkspace() {
  const [model, setModel] = useState(readModel);
  const [addOpen, setAddOpen] = useState(false);
  const [removeId, setRemoveId] = useState(null);
  const [subscription, setSubscription] = useState({ name: "", amount: "", date: "", note: "" });
  const [error, setError] = useState("");

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);

  const refresh = () => setModel(readModel());
  const openAdd = () => {
    const { D } = source();
    setSubscription({ name: "", amount: "", date: D.den(D.dnes()), note: "" });
    setError("");
    setAddOpen(true);
  };
  const addSubscription = () => {
    const { flow } = source();
    const amount = Number(String(subscription.amount).replace(/\s/g, "").replace(",", "."));
    if (!subscription.name.trim()) { setError("Name this recurring payment."); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setError("Enter an amount greater than zero."); return; }
    const id = flow.pridejPredplatne({
      nazev: subscription.name,
      castka: amount,
      dalsi: subscription.date,
      poznamka: subscription.note,
    });
    if (!id) { setError("The recurring payment was not saved."); return; }
    setAddOpen(false);
    setError("");
    refresh();
  };
  const markPaid = (id) => {
    source().flow.zaplatPredplatne(id);
    refresh();
  };
  const removeSubscription = () => {
    if (!removeId) return;
    source().flow.smazPredplatne(removeId);
    setRemoveId(null);
    refresh();
  };
  const advanceReminder = (id) => {
    source().flow.zvedniUpominku(id);
    refresh();
  };
  const toggleVat = () => {
    source().flow.prepnoutDph();
    refresh();
  };

  return (
    <VuiBox
      className="vision-react-surface cashflow-workspace"
      data-ui="cashflow-workspace"
      data-cashflow-advance-total={model.advances.zalohy}
      minWidth={0}
    >
      <header className="cashflow-header">
        <div>
          <p className="cashflow-eyebrow">Money · recurring obligations</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Cashflow</VuiTypography>
          <p>Manage monthly commitments, subscription dates, overdue follow-up, and VAT assumptions. Actual invoices are in Cash; forecasts are in Runway.</p>
        </div>
        <Button data-cashflow-add-subscription onClick={openAdd} variant="contained" color="info" sx={{ minHeight: 44 }}>
          Add subscription
        </Button>
      </header>

      <section className="cashflow-position" aria-label="Monthly recurring position">
        <div className="cashflow-equation-item">
          <span>Retainer income</span>
          <strong>{formatMoney(model.recurring.prijmy)}</strong>
          <small>Active care jobs</small>
        </div>
        <div className="cashflow-equation-sign" aria-hidden="true">-</div>
        <div className="cashflow-equation-item">
          <span>Monthly costs</span>
          <strong>{formatMoney(model.recurring.vydaje)}</strong>
          <small>Recurring expenses and subscriptions</small>
        </div>
        <div className="cashflow-equation-result">
          <span>Recurring monthly balance</span>
          <strong>{formatMoney(model.recurring.saldo)}</strong>
          <small>Not the current account balance</small>
        </div>
      </section>

      <section className="cashflow-subscriptions" aria-labelledby="cashflow-subscriptions-title">
        <div className="cashflow-section-heading">
          <div>
            <p className="cashflow-eyebrow">Known payment dates</p>
            <VuiTypography id="cashflow-subscriptions-title" component="h2" variant="h5" color="white" fontWeight="bold">Subscriptions</VuiTypography>
          </div>
          <span>{model.subscriptions.length} records</span>
        </div>
        {model.subscriptions.length ? (
          <ol className="cashflow-subscription-list">
            {model.subscriptions.map((item) => (
              <SubscriptionRow key={item.id} item={item} onPaid={markPaid} onRemove={setRemoveId} />
            ))}
          </ol>
        ) : (
          <p className="cashflow-empty">No subscription dates recorded.</p>
        )}
      </section>

      <div className="cashflow-registers">
        <section className="cashflow-register" aria-labelledby="cashflow-commitments-title">
          <p className="cashflow-eyebrow">Recurring income and costs</p>
          <VuiTypography id="cashflow-commitments-title" component="h2" variant="h5" color="white" fontWeight="bold">Monthly commitments</VuiTypography>
          <div className="cashflow-commitment-group">
            <h3>Care contracts</h3>
            {model.contracts.length ? model.contracts.map((item) => (
              <div className="cashflow-commitment" key={item.id}>
                <span><strong>{item.name}</strong><small>{item.client}</small></span>
                <strong>{formatMoney(item.amount)}</strong>
              </div>
            )) : <p className="cashflow-empty">No active monthly care contracts.</p>}
          </div>
          <div className="cashflow-commitment-group">
            <h3>Recurring costs</h3>
            {model.expenses.length ? model.expenses.map((item) => (
              <div className="cashflow-commitment" key={item.id}>
                <span><strong>{item.name}</strong><small>{item.category}</small></span>
                <strong>{formatMoney(item.amount)}</strong>
              </div>
            )) : <p className="cashflow-empty">No monthly costs recorded.</p>}
          </div>
        </section>

        <section className="cashflow-register" aria-labelledby="cashflow-reminders-title">
          <p className="cashflow-eyebrow">Collection follow-up</p>
          <VuiTypography id="cashflow-reminders-title" component="h2" variant="h5" color="white" fontWeight="bold">Overdue invoices</VuiTypography>
          {model.overdue.length ? (
            <ol className="cashflow-reminder-list">
              {model.overdue.map((item) => (
                <li key={item.id} className="cashflow-reminder" data-cashflow-overdue-id={item.id}>
                  <div className="cashflow-reminder-heading">
                    <strong>{item.number} · {item.client}</strong>
                    <span>{item.daysLate} days late · reminder {item.level + 1} of 3</span>
                  </div>
                  <p>{item.name} · {formatMoney(item.amount)}</p>
                  <blockquote>{item.reminder}</blockquote>
                  <Button
                    data-cashflow-advance-reminder={item.id}
                    disabled={item.level >= 2}
                    onClick={() => advanceReminder(item.id)}
                    sx={{ minHeight: 44, color: "#ffaaa5" }}
                  >
                    {item.level >= 2 ? "Final reminder reached" : "Advance reminder"}
                  </Button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="cashflow-empty">No overdue issued invoices.</p>
          )}
        </section>
      </div>

      <section className="cashflow-tax" aria-labelledby="cashflow-tax-title">
        <div>
          <p className="cashflow-eyebrow">Tax assumption</p>
          <VuiTypography id="cashflow-tax-title" component="h2" variant="h5" color="white" fontWeight="bold">VAT impact</VuiTypography>
          <p>Estimated monthly VAT outflow uses paid invoice history. The same VAT model feeds Runway.</p>
        </div>
        <div className="cashflow-tax-estimate">
          <span>Estimated monthly outflow if registered</span>
          <strong>{formatMoney(model.vat.odvod)}</strong>
          <small>{model.vat.sazba}% rate · {model.vat.obdobi === "mesic" ? "monthly" : "quarterly"} filing setting</small>
        </div>
        <button
          type="button"
          className="cashflow-vat-toggle"
          role="switch"
          aria-checked={model.vat.platce}
          data-cashflow-vat-toggle
          onClick={toggleVat}
        >
          <span aria-hidden="true" className={model.vat.platce ? "is-on" : ""} />
          {model.vat.platce ? "VAT registered" : "Not VAT registered"}
        </button>
        <p className="cashflow-vat-effect">
          {model.vat.rozdilTydnu === null
            ? "Add a positive opening balance in Runway to compare VAT's runway effect."
            : `Runway change if registered: ${model.vat.rozdilTydnu} weeks.`}
        </p>
      </section>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} fullWidth maxWidth="sm" PaperProps={{ className: "cashflow-dialog" }}>
        <DialogTitle>Add a subscription</DialogTitle>
        <DialogContent className="cashflow-dialog-fields">
          <label>Subscription name
            <input type="text" maxLength="80" value={subscription.name} onChange={(event) => setSubscription({ ...subscription, name: event.target.value })} data-cashflow-subscription-name />
          </label>
          <label>Amount, Kč
            <input type="number" min="1" step="1" inputMode="decimal" value={subscription.amount} onChange={(event) => setSubscription({ ...subscription, amount: event.target.value })} data-cashflow-subscription-amount />
          </label>
          <label>Next payment
            <input type="date" value={subscription.date} onChange={(event) => setSubscription({ ...subscription, date: event.target.value })} />
          </label>
          <label>Note, optional
            <input type="text" maxLength="240" value={subscription.note} onChange={(event) => setSubscription({ ...subscription, note: event.target.value })} />
          </label>
          {error && <p className="cashflow-error" role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)} sx={{ minHeight: 44 }}>Cancel</Button>
          <Button onClick={addSubscription} variant="contained" color="info" data-cashflow-save-subscription sx={{ minHeight: 44 }}>Save subscription</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(removeId)} onClose={() => setRemoveId(null)} fullWidth maxWidth="xs" PaperProps={{ className: "cashflow-dialog" }}>
        <DialogTitle>Remove this subscription?</DialogTitle>
        <DialogContent>This removes the recurring payment record. Past expenses and invoices are unchanged.</DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoveId(null)} sx={{ minHeight: 44 }}>Keep it</Button>
          <Button onClick={removeSubscription} color="error" variant="contained" sx={{ minHeight: 44 }}>Remove subscription</Button>
        </DialogActions>
      </Dialog>

      <section className="cashflow-advances" aria-label="Project advance position">
        <span>Project advances invoiced</span>
        <strong>{formatMoney(model.advances.zalohy)}</strong>
        <span>Follow-up: {model.advances.stare.length} advance invoices over 14 days old without a second invoice.</span>
      </section>
    </VuiBox>
  );
}
