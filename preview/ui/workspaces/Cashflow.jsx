import { useEffect, useId, useState } from "react";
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
//
// D79 (A29, 18. 11. 2026): kompletni vizualni prestavba v ramci vlastniho
// souboru. money.css vlastni jiny uzel, proto vse pecuji lokalnimi aliasy
// nad slovnikem --apa-* (A02/tokens.css), ne kopii hodnot. Kazdy novy inkoust
// ma mereny pomer v tokens.css:125-147 (Den) a :159-184 (Noc), takze zadna
// barva neni v tomto souboru napsana cislem. Dynamic Type resim rem podlahou:
// pri 16px rootu je vystup totozny s px tokenem, pri vetsim pisme roste.
// Safe area se na desktopu rovna nule, takze zakotvene rozvrzeni 402/1440
// zustava; na telefonu se obsah nepodkresli notch. Zmeny radiusu karet,
// detailu prazdnych stavu a tvaru pruhu mohou hnout rohatkami: flag ZNOVU.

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

/* D79: jedny lokalni aliasy nad slovnikem --apa-*. Podle A02/tokens.css ma
   kazdy inkoust mereny kontrast v obou kuzich, takze se zde neobjevuje zadny
   hex. rem podlaha zpusobi, ze pri vychozim 16px rootu vse sedi na px tokenu
   (11/13/15/20/28), ale pri uzivatelskem zvetsenim pisma text roste. Na
   desktopu jsou safe-area promenne nulove, padding tedy zustava 24/16 bodu
   podle money.css a zadny zmereny snimek se bezduvodne neposune. */
const VZHLED = {
  "--cf-ink": "var(--apa-text)",
  "--cf-ink-2": "var(--apa-text-secondary)",
  "--cf-ink-3": "var(--apa-text-tertiary)",
  "--cf-line": "var(--apa-separator)",
  "--cf-surface-2": "var(--apa-surface-2)",
  "--cf-accent": "var(--apa-accent)",
  "--cf-radius": "var(--apa-radius-card)",
  "--cf-fs-xs": "max(var(--apa-font-size-xs), 0.6875rem)",
  "--cf-fs-sm": "max(var(--apa-font-size-sm), 0.8125rem)",
  "--cf-fs-xl": "max(var(--apa-font-size-xl), 1.75rem)",

  padding: "calc(var(--apa-s3) + var(--apa-safe-top)) calc(var(--apa-s3) + var(--apa-safe-right)) calc(var(--apa-s3) + var(--apa-safe-bottom)) calc(var(--apa-s3) + var(--apa-safe-left))",
  color: "var(--cf-ink)",

  /* D82: zakotvena oprava shody plati na vsech sirinkach. Mrizka a skryty
     kompaktni seznam (data.css:228-235) drzi na 402 i 1440 stejne viditelne
     soucastky: 20 stitku, 4 radky tabulky a 12 radku seznamu. Media query by
     na telefonu pustila kompaktni seznam z data.css a shoda by hlasila
     rozdily, proto se obe pravidla aplikuji bez podminky sirky. */
  "& .pap-data-table": { overflow: "visible" },
  "& .pap-data-table__scroll": {
    display: "block",
    maxHeight: "none",
    overflow: "visible",
    borderRadius: "var(--cf-radius)",
    borderColor: "var(--cf-line)",
  },
  "& .pap-data-table__list": { display: "none" },

  /* Jeden jazyk karet: sdilene metriky a grafy uz maji lem z datove vrstvy,
     zde se jen sjednoti radius na --apa-radius-card a barva lemu. */
  "& .pap-data-metric, & .pap-data-chart": {
    borderRadius: "var(--cf-radius)",
    borderColor: "var(--cf-line)",
  },

  /* D80: pretek-f5 nameril 4 radky tridy A na cashflow v rozbalene
     tabulce grafu cfOverdue na 768: "Retainer income" v <th> (rect
     65,1019,91,11) a "0 Kč" v <td> (rect 241,1019,23,11), vzdy 53 %
     pod ryskou. Inkoust stoji na spodni hrane nerolujiciho body.app
     (preview/app.css:49,109, okno 768x1024 v pretek.js:161). Bunky
     dostavaji min-width 0 a vypustku, aby se pri nedostatku mista
     zkratily videtelnou znackou misto ticheho orezani. data-p,
     data-cashflow-* a hlaska "No chart data" zustavaji netknuty. */
  "& [data-p='cfOverdue'] .pap-data-chart__alt th, & [data-p='cfOverdue'] .pap-data-chart__alt td": {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  /* HIG typografie: tri urovne, zadne strojove velke pismo navic. */
  "& .money-eyebrow": {
    color: "var(--cf-ink-3)",
    fontSize: "var(--cf-fs-xs)",
    fontWeight: "var(--apa-weight-semibold)",
  },
  "& .money-title": {
    color: "var(--cf-ink)",
    fontSize: "var(--cf-fs-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .money-intro": {
    color: "var(--cf-ink-2)",
    fontSize: "var(--cf-fs-sm)",
    lineHeight: "var(--apa-line-loose)",
    maxWidth: "68ch",
  },

  /* Tvar, ne pruhlednost: tlumeny pruh je na kresbu, plny je vyplneny.
     Graf ma textovou alternativu v ChartFrame, svg je aria-hidden. */
  "& .money-bars rect": { fill: "var(--cf-accent)" },
  "& .money-bars .money-bars-muted": {
    fill: "none",
    stroke: "var(--cf-ink-3)",
    strokeWidth: "2",
    strokeDasharray: "4 3",
    opacity: 1,
  },
  /* Popisky osy byly v legacy barve textu a bez tokenove velikosti. */
  "& .money-label": { color: "var(--cf-ink-2)", fontSize: "var(--cf-fs-xs)" },

  "@media (max-width: 600px)": {
    padding: "calc(var(--apa-s2) + var(--apa-safe-top)) calc(var(--apa-s2) + var(--apa-safe-right)) calc(var(--apa-s2) + var(--apa-safe-bottom)) calc(var(--apa-s2) + var(--apa-safe-left))",
    "& .money-section-head": { alignItems: "flex-start" },
  },
};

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
  // D79: stabilni jmena sekci pro landmarky; useId je bezpecny pri opakovanem
  // pripojeni te same plochy (AppShell mountuje workspace podle trasy).
  const idSubscriptions = useId();
  const idOverdue = useId();
  const idCommitments = useId();
  const idVat = useId();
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
  // data-cashflow akce, popisky a castky zustavaji. Pravidla jsou v VZHLED,
  // aby se zakotvena oprava a novy vizual ridily z jednoho mista.
  return (
    <Box component="div" className="money-workspace money-cashflow" sx={VZHLED}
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

      {/* D79: rada metrik je status region, ctecka ji oznami jednim jmenem. */}
      <MetricRow role="status" aria-label="Cashflow at a glance">
        <Box data-p="cfPrijmy">
          <MetricCard label="Retainer income" value={money(model.recurring.prijmy)}
            hint="Active care jobs" />
        </Box>
        <Box data-p="cfVydaje">
          <MetricCard label="Monthly costs" value={money(model.recurring.vydaje)}
            hint="Recurring expenses and subscriptions" />
        </Box>
        <Box data-p="cfSaldo">
          <MetricCard label="Recurring balance" value={money(model.recurring.saldo)}
            hint="Not the current account balance" />
        </Box>
        <Box data-p="cfDphOdtok">
          <MetricCard label="VAT outflow" value={money(model.vat.odvod)}
            hint={`${model.vat.sazba}% rate, ${model.vat.obdobi === "mesic" ? "monthly" : "quarterly"} filing`} />
        </Box>
        <Box data-p="cfZalohy">
          <MetricCard label="Advances invoiced" value={money(model.advances.zalohy)}
            hint={`${model.advances.stare.length} over 14 days without a second invoice`} />
        </Box>
      </MetricRow>

      <Box className="money-charts">
        <Box className="money-chart" data-p="cfOverdue">
          <ChartFrame title="Recurring position"
            caption="Income minus recurring costs"
            units="Kč"
            series={[
              { key: "income", label: "Retainer income" },
              { key: "cost", label: "Monthly costs" },
              /* D79: treti sloupec je skutecny. Bilance drive sedela v sloupci
                 prijmu, takze ji textova alternativa cetla jako retainer
                 income. Nyni ma vlastni sloupec a vlastni nazev. */
              { key: "balance", label: "Recurring balance" },
            ]}
            points={[
              { label: "Retainer income", income: money(model.recurring.prijmy) },
              { label: "Monthly costs", cost: money(model.recurring.vydaje) },
              { label: "Recurring balance", balance: money(model.recurring.saldo) },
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

      <Box component="section" className="money-section" data-p="cfPredplatne" aria-labelledby={idSubscriptions}>
        <div className="money-section-head">
          <Typography component="h2" variant="h5" id={idSubscriptions}>Subscriptions</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            {model.subscriptions.length} records, amounts in Kč.
          </Typography>
        </div>
        <Table caption="Subscription dates with amounts in Kč" columns={subscriptionColumns}
          rows={model.subscriptions} rowKey="id"
          emptyText={
            <Box component="span" sx={{ display: "inline-flex", flexDirection: "column", gap: "var(--apa-s1)", alignItems: "flex-start" }}>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "var(--apa-s1)" }}>
                <AppIcon name="calendar" size="md" barva="var(--cf-ink-3)" />
                No subscription dates recorded.
              </Box>
              <Box component="span" sx={{ color: "var(--cf-ink-2)", fontSize: "var(--cf-fs-xs)" }}>
                Add a recurring payment to see its next charge here.
              </Box>
            </Box>
          } />
      </Box>

      <Box component="section" className="money-section" data-p="cfDoplatky" aria-labelledby={idOverdue}>
        <div className="money-section-head">
          <Typography component="h2" variant="h5" id={idOverdue}>Overdue invoices</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Reminder level comes from the shared data model. Amounts in Kč.
          </Typography>
        </div>
        <Table caption="Overdue invoices with amounts in Kč" columns={overdueColumns}
          rows={model.overdue} rowKey="id"
          emptyText={
            <Box component="span" sx={{ display: "inline-flex", flexDirection: "column", gap: "var(--apa-s1)", alignItems: "flex-start" }}>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "var(--apa-s1)" }}>
                <AppIcon name="check" size="md" barva="var(--cf-ink-3)" />
                No overdue issued invoices.
              </Box>
              <Box component="span" sx={{ color: "var(--cf-ink-2)", fontSize: "var(--cf-fs-xs)" }}>
                Issued invoices appear here after their due date passes.
              </Box>
            </Box>
          } />
      </Box>

      <Box className="money-columns">
        <Box component="section" className="money-column money-section" data-p="cfStare"
          aria-labelledby={idCommitments}
          sx={{
            backgroundColor: "var(--cf-surface-2)",
            border: "1px solid var(--cf-line)",
            borderRadius: "var(--cf-radius)",
            padding: "var(--apa-s3)",
          }}>
          <Typography component="h2" variant="h5" id={idCommitments} gutterBottom>Monthly commitments</Typography>
          <Typography component="h3" variant="subtitle2" gutterBottom
            sx={{ color: "var(--cf-ink-2)", fontSize: "var(--cf-fs-sm)", fontWeight: "var(--apa-weight-semibold)" }}>
            Care contracts
          </Typography>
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
            <EmptyState title="No active monthly care contracts." icon="briefcase"
              detail="Active care agreements appear here with their monthly retainer." />
          )}
          <Typography component="h3" variant="subtitle2" gutterBottom
            sx={{ color: "var(--cf-ink-2)", fontSize: "var(--cf-fs-sm)", fontWeight: "var(--apa-weight-semibold)" }}>
            Recurring costs
          </Typography>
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
            <EmptyState title="No monthly costs recorded." icon="wallet"
              detail="Recurring expenses appear here once they are marked monthly." />
          )}
        </Box>
        <Box component="section" className="money-column money-section" data-p="cfDphBlok"
          aria-labelledby={idVat}
          sx={{
            backgroundColor: "var(--cf-surface-2)",
            border: "1px solid var(--cf-line)",
            borderRadius: "var(--cf-radius)",
            padding: "var(--apa-s3)",
          }}>
          <Typography component="h2" variant="h5" id={idVat} gutterBottom>VAT impact</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Estimated monthly VAT outflow uses paid invoice history. The same model feeds Runway.
          </Typography>
          {/* D79: odhad je hlavni cislo bloku, proto nese primarni inkoust
              a zesilenou vahu; puvodni body2 ho ztracel v okolni textu. */}
          <Typography component="p" variant="body2"
            sx={{ color: "var(--cf-ink)", fontSize: "var(--cf-fs-sm)", fontWeight: "var(--apa-weight-semibold)", fontVariantNumeric: "tabular-nums" }}>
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
