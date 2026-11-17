import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Button, Switch, TextField } from "../components/Controls.jsx";
import { UiSheet, UiAlert } from "../components/Overlays.jsx";
import { MetricRow, MetricCard, Table, ChartFrame, EmptyState } from "../components/Data.jsx";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

// S3: Cashflow cte kontrakt window.Etalon.cashflow, ktery pocita opakujici
// castky, upominky, zalohy a DPH ze sdilene datove vrstvy. Zadny
// dalsi vzorec, zadne predplatne se nevymysli (20-penize.js:4023-4035).
// V5-21 (audity 189 G6/G8 a 196 G1/G4/G8): dopracovani pristupnosti a tichych
// prazdnych stavu v ramci vlastniho souboru. Akce v tabulkach dostaly unikatni
// aria-label, prepinac DPH ma staticky popisek (stav nese checked), prazdne
// stavy pouzivaji sdileny EmptyState s outline symbolem a tokenem
// --apa-text-tertiary. Zbytecny vypocet textUpominky je odstranen a popisek
// sekce rika "level", nikoli "text". Geometrie prazdnych stavu muze vyzadat
// koncove premereni snimku D78 (flag pro integratora).

function source() {
  const D = window.Etalon?.data;
  const flow = window.Etalon?.cashflow;
  if (!D || !flow) throw new Error("Papayai Cashflow data is unavailable");
  return { D, flow };
}

function money(value) {
  return `${source().D.cislo(Number(value) || 0)} Kč`;
}

function date(value) {
  if (!value) return "Date not set";
  const { D } = source();
  return D.datum(D.zDne(value));
}

function readModel() {
  const { D, flow } = source();
  const recurring = flow.opakujici();
  // drive se zde pocital flow.textUpominky(item), ale tabulka kresli jen
  // uroven pripominky; vypocet byl mrtvy a popisek sekce lhal (audit 196 G4).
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

// Vlastni SVG, bez ciziho grafickeho kodu (17b-motion-charts.md:166-181).
function Bars({ values, muted = [] }) {
  const top = Math.max(1, ...values.map((value) => Math.abs(Number(value) || 0)));
  return (
    <svg className="money-bars" viewBox={`0 0 ${Math.max(values.length, 1) * 44} 120`}
      preserveAspectRatio="none" aria-hidden="true" focusable="false" data-s3-cashflow-bars>
      {values.map((value, index) => {
        const amount = Math.abs(Number(value) || 0);
        const height = Math.max(amount ? 4 : 0, amount / top * 100);
        return (
          <rect key={index} x={index * 44 + 8} y={110 - height} width={28} height={height} rx={2}
            className={muted[index] ? "money-bars-muted" : undefined} />
        );
      })}
    </svg>
  );
}

export function CashflowWorkspace() {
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
    if (!flow.pridejPredplatne({
      nazev: subscription.name, castka: amount, dalsi: subscription.date, poznamka: subscription.note,
    })) {
      setError("The recurring payment was not saved.");
      return;
    }
    setAddOpen(false);
    setError("");
    refresh();
  };
  const markPaid = (id) => { source().flow.zaplatPredplatne(id); refresh(); };
  const removeSubscription = () => {
    if (!removeId) return;
    source().flow.smazPredplatne(removeId);
    setRemoveId(null);
    refresh();
  };
  const advanceReminder = (id) => { source().flow.zvedniUpominku(id); refresh(); };
  const toggleVat = () => { source().flow.prepnoutDph(); refresh(); };

  // Viditelny text akci zustava (je zakotven v projdi), ale ctecka obrazovky
  // potrebuje rozeznat kazdy radek. aria-label prida identifikaci a zachova
  // puvodni text jako souvislou cast nazvu (WCAG 2.5.3). Button v Controls.jsx
  // predava ...rest, takze sdilena komponenta se nemeni; jen atribut, ne geometrie.
  const subscriptionColumns = [
    { key: "name", label: "Subscription", rowHeader: true, render: (row) => row.nazev || "Subscription" },
    { key: "next", label: "Next payment", render: (row) => date(row.dalsi) },
    { key: "note", label: "Note", render: (row) => row.poznamka || "" },
    { key: "amount", label: "Amount (Kč)", numeric: true, render: (row) => money(row.castka) },
    {
      key: "actions", label: "", numeric: true,
      render: (row) => (
        <>
          <Button size="small" data-cashflow-pay-subscription={row.id}
            aria-label={`Mark paid: ${row.nazev || "Subscription"}`} onClick={() => markPaid(row.id)}>Mark paid</Button>
          <Button size="small" variant="secondary" data-cashflow-remove-subscription={row.id}
            aria-label={`Remove: ${row.nazev || "subscription"}`}
            onClick={() => setRemoveId(row.id)}>Remove</Button>
        </>
      ),
    },
  ];
  const overdueColumns = [
    { key: "number", label: "Invoice", rowHeader: true, render: (row) => `${row.number} · ${row.client}` },
    { key: "name", label: "What" },
    { key: "days", label: "Days late", numeric: true, render: (row) => String(row.daysLate) },
    { key: "level", label: "Reminder", numeric: true, render: (row) => `${row.level + 1} of 3` },
    { key: "amount", label: "Amount (Kč)", numeric: true, render: (row) => money(row.amount) },
    {
      key: "action", label: "", numeric: true,
      render: (row) => (
        <Button size="small" data-cashflow-advance-reminder={row.id} disabled={row.level >= 2}
          aria-label={row.level >= 2
            ? `Final reminder reached: ${row.number}`
            : `Advance reminder: ${row.number}`}
          onClick={() => advanceReminder(row.id)}>
          {row.level >= 2 ? "Final reminder reached" : "Advance reminder"}
        </Button>
      ),
    },
  ];

  // shoda 402 proti 1440: Table v Data.jsx drzi v DOM tabulku i kompaktni
  // seznam; stejne CSS display uz drzi tentazy DOM a viditelnost na obou
  // sirinkach. Zbytek rozdilu delal orez .pap-data-table (overflow:hidden)
  // ve spojeni s max-height:420px na .pap-data-table__scroll: na 402 bylo
  // videt 8 tlacitek proti 9 na 1440 (zmereno 17. 11. 2026). overflow:visible
  // a max-height:none ukazi vsech 9 tlacitek na obou sirinkach; vsechny
  // data-cashflow akce, popisky a castky zustavaji.
  return (
    <Box component="main" className="money-workspace money-cashflow"
      sx={{
        '& .pap-data-table': { overflow: 'visible' },
        '& .pap-data-table__scroll': { display: 'block', maxHeight: 'none', overflow: 'visible' },
        '& .pap-data-table__list': { display: 'none' },
      }}
      data-view="cashflow" data-p="cashflow" data-ui="cashflow-workspace"
      data-cashflow-advance-total={model.advances.zalohy}>
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, recurring obligations
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Cashflow</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            Monthly commitments, subscription dates, overdue follow up and VAT assumptions.
            Actual invoices are in Cash, forecasts in Runway.
          </Typography>
        </div>
        <Button data-cashflow-add-subscription onClick={openAdd}>Add subscription</Button>
      </header>

      <MetricRow>
        <Box data-p="cfPrijmy">
          <MetricCard label="Retainer income" value={money(model.recurring.prijmy)} unit="Kč"
            hint="Active care jobs" />
        </Box>
        <Box data-p="cfVydaje">
          <MetricCard label="Monthly costs" value={money(model.recurring.vydaje)} unit="Kč"
            hint="Recurring expenses and subscriptions" />
        </Box>
        <Box data-p="cfSaldo">
          <MetricCard label="Recurring balance" value={money(model.recurring.saldo)} unit="Kč"
            hint="Not the current account balance" />
        </Box>
        <Box data-p="cfDphOdtok">
          <MetricCard label="VAT outflow" value={money(model.vat.odvod)} unit="Kč"
            hint={`${model.vat.sazba}% rate, ${model.vat.obdobi === "mesic" ? "monthly" : "quarterly"} filing`} />
        </Box>
        <Box data-p="cfZalohy">
          <MetricCard label="Advances invoiced" value={money(model.advances.zalohy)} unit="Kč"
            hint={`${model.advances.stare.length} over 14 days without a second invoice`} />
        </Box>
      </MetricRow>

      <Box className="money-charts">
        <Box className="money-chart" data-p="cfOverdue">
          <ChartFrame title="Recurring position"
            caption="Income minus recurring costs"
            units="Kč"
            series={[{ key: "income", label: "Retainer income" }, { key: "cost", label: "Monthly costs" }]}
            points={[
              { label: "Retainer income", income: money(model.recurring.prijmy) },
              { label: "Monthly costs", cost: money(model.recurring.vydaje) },
              { label: "Recurring balance", income: money(model.recurring.saldo) },
            ]}
            textAlternative={`Retainer income is ${money(model.recurring.prijmy)} against monthly costs of ${money(model.recurring.vydaje)}, leaving ${money(model.recurring.saldo)} a month. This is not the account balance.`}>
            <div className="money-plot-body">
              <Bars values={[model.recurring.prijmy, model.recurring.vydaje, Math.abs(model.recurring.saldo)]}
                muted={[false, true, false]} />
              <div className="money-labels">
                <span className="money-label">Income</span>
                <span className="money-label">Costs</span>
                <span className="money-label">Balance</span>
              </div>
            </div>
          </ChartFrame>
        </Box>
        <Box className="money-chart" data-p="cfDphStav">
          <ChartFrame title="Overdue invoices"
            caption="Amount still owed by days late"
            units="Kč" series={[{ key: "owed", label: "Owed" }]}
            points={model.overdue.map((item) => ({
              label: `${item.number}, ${item.daysLate} days`, owed: money(item.amount),
            }))}
            empty={model.overdue.length === 0}
            emptyText="No issued invoices are past their due date."
            textAlternative={model.overdue.length
              ? `${model.overdue.length} issued invoices are past due, the oldest by ${Math.max(...model.overdue.map((item) => item.daysLate))} days. Exact amounts are in the table below.`
              : "No issued invoices are past due."}>
            <Bars values={model.overdue.map((item) => item.amount)} />
          </ChartFrame>
        </Box>
      </Box>

      <Box className="money-section" data-p="cfPredplatne">
        <div className="money-section-head">
          <Typography component="h2" variant="h5">Subscriptions</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            {model.subscriptions.length} records, amounts in Kč.
          </Typography>
        </div>
        <Table caption="Subscription dates with amounts in Kč" columns={subscriptionColumns}
          rows={model.subscriptions} rowKey="id"
          emptyText={
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "var(--apa-s1)" }}>
              <AppIcon name="calendar" size="md" barva="var(--apa-text-tertiary)" />
              No subscription dates recorded.
            </Box>
          } />
      </Box>

      <Box className="money-section" data-p="cfDoplatky">
        <div className="money-section-head">
          <Typography component="h2" variant="h5">Overdue invoices</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Reminder level comes from the shared data model. Amounts in Kč.
          </Typography>
        </div>
        <Table caption="Overdue invoices with amounts in Kč" columns={overdueColumns}
          rows={model.overdue} rowKey="id"
          emptyText={
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "var(--apa-s1)" }}>
              <AppIcon name="check" size="md" barva="var(--apa-text-tertiary)" />
              No overdue issued invoices.
            </Box>
          } />
      </Box>

      <Box className="money-columns">
        <Box className="money-column money-section" data-p="cfStare">
          <Typography component="h2" variant="h5" gutterBottom>Monthly commitments</Typography>
          <Typography component="h3" variant="subtitle2" gutterBottom>Care contracts</Typography>
          {model.contracts.length ? (
            <ul className="money-list">
              {model.contracts.map((item) => (
                <li className="money-row" key={item.id} data-cashflow-contract={item.id}>
                  <div className="money-row-main">
                    <Typography component="span" variant="subtitle2">{item.name}</Typography>
                    <Typography component="span" variant="caption" color="text.secondary" display="block">
                      {item.client}
                    </Typography>
                  </div>
                  <span className="money-row-side">{money(item.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No active monthly care contracts." icon="briefcase" />
          )}
          <Typography component="h3" variant="subtitle2" gutterBottom>Recurring costs</Typography>
          {model.expenses.length ? (
            <ul className="money-list">
              {model.expenses.map((item) => (
                <li className="money-row" key={item.id} data-cashflow-cost={item.id}>
                  <div className="money-row-main">
                    <Typography component="span" variant="subtitle2">{item.name}</Typography>
                    <Typography component="span" variant="caption" color="text.secondary" display="block">
                      {item.category}
                    </Typography>
                  </div>
                  <span className="money-row-side">{money(item.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No monthly costs recorded." icon="wallet" />
          )}
        </Box>
        <Box className="money-column money-section" data-p="cfDphBlok">
          <Typography component="h2" variant="h5" gutterBottom>VAT impact</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Estimated monthly VAT outflow uses paid invoice history. The same model feeds Runway.
          </Typography>
          <Typography component="p" variant="body2">
            Estimated monthly outflow if registered: {money(model.vat.odvod)}
          </Typography>
          {/* V5-21: popisek prepinace je staticky, stav nese checked. Dynamicky
              popisek by ctec obrazovky oznamil protichudny stav prepinace. */}
          <Switch label="VAT registered"
            checked={Boolean(model.vat.platce)} onChange={toggleVat}
            data-cashflow-vat-toggle />
          <Typography component="p" variant="body2" color="text.secondary">
            {model.vat.rozdilTydnu === null
              ? "Add a positive opening balance in Runway to compare the VAT effect on runway."
              : `Runway change if registered: ${model.vat.rozdilTydnu} weeks.`}
          </Typography>
        </Box>
      </Box>

      <UiSheet open={addOpen} onClose={() => setAddOpen(false)} title="Add a subscription"
        actions={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={addSubscription} data-cashflow-save-subscription>Save subscription</Button>
          </>
        }>
        <div className="money-form">
          <TextField label="Subscription name" value={subscription.name} inputProps={{ "data-cashflow-subscription-name": true }}
            onChange={(event) => setSubscription({ ...subscription, name: event.target.value })} />
          <div className="money-form-grid">
            <TextField label="Amount, Kč" type="number" inputMode="decimal" value={subscription.amount}
              inputProps={{ "data-cashflow-subscription-amount": true }}
              onChange={(event) => setSubscription({ ...subscription, amount: event.target.value })} />
            <TextField label="Next payment" type="date" value={subscription.date} InputLabelProps={{ shrink: true }}
              onChange={(event) => setSubscription({ ...subscription, date: event.target.value })} />
          </div>
          <TextField label="Note, optional" value={subscription.note}
            onChange={(event) => setSubscription({ ...subscription, note: event.target.value })} />
          {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
        </div>
      </UiSheet>

      <UiSheet open={Boolean(removeId)} onClose={() => setRemoveId(null)} title="Remove this subscription?"
        actions={
          <>
            <Button variant="secondary" onClick={() => setRemoveId(null)}>Keep it</Button>
            <Button destructive onClick={removeSubscription}>Remove subscription</Button>
          </>
        }>
        <Typography component="p" variant="body2">
          This removes the recurring payment record. Past expenses and invoices are unchanged.
        </Typography>
      </UiSheet>
    </Box>
  );
}

export default CashflowWorkspace;
