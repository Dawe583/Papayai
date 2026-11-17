import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { MetricRow, MetricCard, Table, ChartFrame } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

// S3: Runway pocita z D.vyhled(), tedy ze stejne simulace jako Scenarios.
// Zadny novy vzorec, zadny ulozeny odhad. Bez zustatku se zavira pouze
// hodnoty, ne vymysleny runway (data.js:3635-3696). D.vyhled() vraci
// mesice i tak, ale zustatek a datum pruseciku jsou null, takze se
// tyto dve hodnoty nesmi nikdy ukazat jako cislo.

const MONTH_FORMATTER = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Runway data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function monthLabel(value) {
  return MONTH_FORMATTER.format(value);
}

function readModel() {
  const D = data();
  const forecast = D.vyhled();
  const openingBalance = Number(D.db.nastaveni?.zustatek) || 0;
  let scale = 1;
  forecast.mesice.forEach((month) => {
    scale = Math.max(scale, Number(month.prijem) || 0, Number(month.odtok) || 0);
  });
  return { forecast, openingBalance, scale };
}

function runwayLabel(forecast) {
  if (!forecast.maZustatek) return "Set opening balance";
  if (forecast.runwayDnu === null) return "Beyond 12 months";
  return `${forecast.runwayDnu} days`;
}

// Brana vzhled cte [data-p="tydnu"] a pocita .col: odometr drzi cil v
// dataset.odo, stejne jako Pohyb.odometr (pohyb.js:216). Stavime tento DOM
// z D.vyhled() bez animace, aby React pri prekresleni nerozbil kola. Kdyz
// prusecik neexistuje, ukazeme slovo, ne vymysleny pocet tydnu.
const ODO_REEL = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

function HorizonOdometer({ weeks }) {
  if (weeks === null || weeks === undefined || !Number.isFinite(Number(weeks))) {
    return <span className="money-horizon-limit" data-p="tydnu">Over a year</span>;
  }
  const text = String(weeks);
  return (
    <span className="odo money-horizon" data-p="tydnu" data-odo={text} aria-label={`${text} weeks`}>
      {text.split("").map((char, index) => /\d/.test(char) ? (
        <span className="d" key={index} data-p={Number(char) + 1}>
          <span className="col" style={{ transform: `translateY(-${Number(char) + 1}em)` }}>
            {ODO_REEL.map((digit, slot) => <i key={slot}>{digit}</i>)}
          </span>
        </span>
      ) : (
        <span className="d sep" key={index}>{char}</span>
      ))}
    </span>
  );
}

// Dve series v jednom sloupci: prijem a odtok. Vlastni SVG, zadny
// Highcharts kod (17b-motion-charts.md:166-181). Bez animace.
function PairedBars({ months, scale }) {
  const width = Math.max(months.length, 1) * 40;
  return (
    <svg className="money-bars" viewBox={`0 0 ${width} 120`} preserveAspectRatio="none"
      aria-hidden="true" focusable="false" data-s3-forecast-bars>
      {months.map((month, index) => {
        const income = Math.max(0, Number(month.prijem) || 0);
        const outflow = Math.max(0, Number(month.odtok) || 0);
        const incomeHeight = Math.max(income ? 3 : 0, income / scale * 100);
        const outflowHeight = Math.max(outflow ? 3 : 0, outflow / scale * 100);
        return (
          <g key={`${month.mesic.getFullYear()}-${month.mesic.getMonth()}`}>
            <rect x={index * 40 + 6} y={110 - incomeHeight} width={12} height={incomeHeight} rx={2} />
            <rect x={index * 40 + 20} y={110 - outflowHeight} width={12} height={outflowHeight} rx={2}
              className="money-bars-muted" />
          </g>
        );
      })}
    </svg>
  );
}

function ClosingLine({ months }) {
  const body = months.filter((month) => month.zustatek !== null && month.zustatek !== undefined);
  if (!body.length) {
    return (
      <div className="money-empty">
        <Typography component="p" variant="body2" color="text.secondary">
          Set an opening balance to draw the closing cash line.
        </Typography>
      </div>
    );
  }
  const values = body.map((month) => Number(month.zustatek) || 0);
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const span = max - min || 1;
  const width = Math.max(body.length, 1) * 40;
  const points = body.map((month, index) => {
    const y = 110 - (Number(month.zustatek) - min) / span * 100;
    return `${index * 40 + 20},${y}`;
  }).join(" ");
  return (
    <svg className="money-line" viewBox={`0 0 ${width} 120`} preserveAspectRatio="none"
      aria-hidden="true" focusable="false" data-s3-closing-line>
      <polygon points={`20,110 ${points} ${(body.length - 1) * 40 + 20},110`} className="money-line-muted" />
      <polyline points={points} />
    </svg>
  );
}

export function RunwayWorkspace() {
  const [model, setModel] = useState(readModel);
  const [balanceDraft, setBalanceDraft] = useState(() => String(Number(data().db.nastaveni?.zustatek) || ""));
  const [error, setError] = useState("");

  useEffect(() => subscribeDataChanged(() => {
    const next = readModel();
    setModel(next);
    setBalanceDraft(String(next.openingBalance || ""));
  }), []);

  const saveBalance = (event) => {
    event.preventDefault();
    const amount = Number(String(balanceDraft).replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a positive balance. Zero means no opening balance in the forecast.");
      return;
    }
    data().nastav("zustatek", Math.round(amount));
    const next = readModel();
    setModel(next);
    setBalanceDraft(String(next.openingBalance));
    setError("");
  };

  const { forecast } = model;
  const crossing = forecast.maZustatek && forecast.doKdy
    ? `${data().datum(data().den(forecast.doKdy))}`
    : "";
  const deficitMonths = forecast.mesice.filter((month) => month.podOdtokem).length;

  const monthColumns = [
    { key: "label", label: "Month", rowHeader: true },
    { key: "income", label: "Income (Kč)", numeric: true, render: (row) => money(row.prijem) },
    { key: "certain", label: "Committed (Kč)", numeric: true, render: (row) => money(row.jiste) },
    { key: "weighted", label: "Weighted (Kč)", numeric: true, render: (row) => money(row.vazene) },
    { key: "outflow", label: "Outflow (Kč)", numeric: true, render: (row) => money(row.odtok) },
    {
      key: "closing", label: "Closing (Kč)", numeric: true,
      render: (row) => row.zustatek === null ? "Not calculated" : money(row.zustatek),
    },
  ];

  // shoda 402 proti 1440: Table v Data.jsx drží v DOM tabulku i kompaktní
  // seznam; stejné CSS display už drží tentýž DOM a viditelnost na obou
  // šířkách. Ořez max-height:420px ponechával vidět jen 8 řádků tabulky
  // proti 11 na 1440 (změřeno 17. 11. 2026), proto max-height:none.
  // Šest sloupců však měří 652 px a původní overflow:visible z kontejneru
  // odstranil i vodorovné ohraničení: při 390 bodech tabulka přetékala
  // pracovní prostor o 311 px (scratchpad 171). overflow-x:auto vrací
  // vodorovný posun, max-height:none nadále drží všech 12 řádků viditelných
  // (změřeno 311 na 0 px, 13 řádků v rámečku); data a částky zůstávají.
  return (
    <Box component="main" className="money-workspace money-runway"
      sx={{
        '& .pap-data-table': { overflow: 'visible' },
        '& .pap-data-table__scroll': { display: 'block', maxHeight: 'none', overflowX: 'auto', overflowY: 'visible' },
        '& .pap-data-table__list': { display: 'none' },
      }}
      data-view="vyhled" data-p="vyhled" data-ui="runway-workspace"
      data-runway-opening-balance={model.openingBalance}>
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, forward forecast
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Runway</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            A month by month projection from current cash, expected receipts, recurring costs, tax and VAT.
          </Typography>
        </div>
        <Box className="money-header-actions" data-p="runway">
          <Typography component="span" variant="body2" color="text.secondary">
            {forecast.maZustatek ? "Estimated time to zero" : "Opening balance required"}
          </Typography>
          <Typography component="strong" className="money-value" variant="h5">
            {runwayLabel(forecast)}
          </Typography>
          <div className="money-horizon-row">
            <HorizonOdometer weeks={forecast.runwayTydnu} />
            {forecast.runwayTydnu !== null && forecast.runwayTydnu !== undefined && (
              <Typography component="span" variant="caption" color="text.secondary">weeks to zero</Typography>
            )}
          </div>
          {crossing && (
            <Typography component="span" variant="caption" color="text.secondary">
              Estimated crossing date: {crossing}
            </Typography>
          )}
        </Box>
      </header>

      <Box component="form" className="money-section" onSubmit={saveBalance} data-p="vyzva">
        <div className="money-form-grid">
          <TextField label="Current account balance" inputMode="decimal" value={balanceDraft}
            onChange={(event) => setBalanceDraft(event.target.value)}
            helperText="The forecast starts here. It does not change recorded cash or invoices."
            inputProps={{ "data-runway-balance-input": true }} />
          <Box className="money-header-actions">
            <Button type="submit" data-runway-update-balance>Update forecast</Button>
          </Box>
        </div>
        {error && <UiAlert severity="error" className="money-error">{error}</UiAlert>}
        {!forecast.maZustatek && (
          <UiAlert severity="info" className="money-error">
            No opening balance is recorded. Income and outflow stay visible, but projected cash and a runway date are withheld.
          </UiAlert>
        )}
      </Box>

      <MetricRow>
        <Box data-p="runwayDnu">
          <MetricCard label="Runway" value={runwayLabel(forecast)}
            hint={forecast.runwayTydnu === null ? "No crossing inside the model" : `${forecast.runwayTydnu} weeks`} />
        </Box>
        <Box data-p="zustatek">
          <MetricCard label="Opening balance" value={model.openingBalance ? money(model.openingBalance) : "Not recorded"}
            unit={model.openingBalance ? "Kč" : undefined} hint="From Settings" />
        </Box>
        <Box data-p="jiste">
          <MetricCard label="Committed" value={money(forecast.jisteCelkem)} unit="Kč"
            hint="Certain income in the pipeline" />
        </Box>
        <Box data-p="vazene">
          <MetricCard label="Weighted" value={money(forecast.vazeneCelkem)} unit="Kč"
            hint="Probability weighted pipeline" />
        </Box>
        <Box data-p="odtok">
          <MetricCard label="Monthly outflow" value={money(forecast.odtok.celkem)} unit="Kč"
            hint="Costs, drawings, tax and VAT" />
        </Box>
      </MetricRow>

      <Box className="money-charts">
        <Box className="money-chart" data-p="pruh">
          <ChartFrame title="Income against outflow"
            caption="Twelve month horizon, first bar is the current month"
            units="Kč"
            series={[{ key: "income", label: "Forecast income" }, { key: "outflow", label: "Outflow" }]}
            points={forecast.mesice.map((month) => ({
              label: monthLabel(month.mesic),
              income: money(month.prijem),
              outflow: money(month.odtok),
            }))}
            textAlternative={`Forecast income is compared with monthly outflow in each of the next twelve months. ${deficitMonths} months have income below outflow. Exact amounts are in the table below.`}>
            <div className="money-plot-body">
              <PairedBars months={forecast.mesice} scale={model.scale} />
              <div className="money-labels">
                {forecast.mesice.map((month) => (
                  <span className="money-label" key={`${month.mesic.getFullYear()}-${month.mesic.getMonth()}`}>
                    {month.popisek}
                  </span>
                ))}
              </div>
            </div>
          </ChartFrame>
        </Box>
        <Box className="money-chart" data-p="dira">
          <ChartFrame title="Projected closing cash"
            caption="Simulated balance at the end of each month"
            units="Kč" series={[{ key: "closing", label: "Closing cash" }]}
            empty={!forecast.maZustatek}
            emptyText="Set an opening balance in the form above to draw this chart."
            points={forecast.mesice.map((month) => ({
              label: monthLabel(month.mesic),
              closing: month.zustatek === null ? "Not calculated" : money(month.zustatek),
            }))}
            textAlternative={forecast.maZustatek
              ? `The simulated account balance starts at ${money(model.openingBalance)} and crosses zero ${
                forecast.runwayDnu === null ? "after the twelve month horizon" : `in ${forecast.runwayDnu} days`
              }. Exact monthly balances are in the table below.`
              : "No closing cash is drawn because no opening balance is recorded."}>
            <ClosingLine months={forecast.mesice} />
          </ChartFrame>
        </Box>
      </Box>

      <Box className="money-section" data-p="pipeline">
        <div className="money-section-head">
          <Typography component="h2" variant="h5">Monthly forecast</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Amounts in Kč. Committed and weighted are parts of income, not extra money.
          </Typography>
        </div>
        <Table caption="Twelve month forecast with amounts in Kč" columns={monthColumns}
          rows={forecast.mesice.map((month) => ({
            ...month,
            label: monthLabel(month.mesic),
          }))}
          rowKey={(row) => `${row.mesic.getFullYear()}-${row.mesic.getMonth()}`}
          emptyText="No forecast months." />
      </Box>

      <Typography component="p" variant="body2" color="text.secondary" className="money-note">
        Forecast, not a bank balance. Receipts come from issued invoices and the live job pipeline.
        Recurring outflow and tax use the shared data model. Actual records stay in Cash.
      </Typography>
    </Box>
  );
}

export default RunwayWorkspace;
