import { useEffect, useState } from "react";
import { Button } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import "./runway.css";
const MONTH_FORMATTER = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Runway data is unavailable");
  return D;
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

function formatMoney(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function formatMonth(value) {
  return MONTH_FORMATTER.format(value);
}

function runwayLabel(forecast) {
  if (!forecast.maZustatek) return "Set opening balance";
  if (forecast.runwayDnu === null) return "Beyond 12 months";
  return `${forecast.runwayDnu} days`;
}

function ForecastMonth({ month, index, scale }) {
  const reliable = Math.max(0, Number(month.jiste) || 0);
  const weighted = Math.max(0, Number(month.vazene) || 0);
  const inflow = Math.max(0, Number(month.prijem) || 0);
  const outflow = Math.max(0, Number(month.odtok) || 0);
  const closing = month.zustatek;
  return (
    <li
      className={`runway-month${month.podOdtokem ? " runway-month-shortfall" : ""}`}
      data-runway-month={index}
      data-runway-inflow={inflow}
      data-runway-outflow={outflow}
      data-runway-closing={closing ?? ""}
    >
      <div className="runway-month-date">
        <strong>{formatMonth(month.mesic)}</strong>
        {month.podOdtokem && <span>Income below outflow</span>}
      </div>
      <div className="runway-month-inflow">
        <span className="runway-data-label">Forecast income</span>
        <strong>{formatMoney(inflow)}</strong>
        <div className="runway-track" aria-label={`Forecast income ${formatMoney(inflow)}`}>
          <i className="runway-certain" style={{ width: `${reliable / scale * 100}%` }} />
          <i className="runway-weighted" style={{ width: `${weighted / scale * 100}%` }} />
        </div>
        <small>Committed {formatMoney(reliable)} · Probability weighted {formatMoney(weighted)}</small>
      </div>
      <div className="runway-month-outflow">
        <span className="runway-data-label">Monthly outflow</span>
        <strong>{formatMoney(outflow)}</strong>
        <div className="runway-track" aria-label={`Monthly outflow ${formatMoney(outflow)}`}>
          <i style={{ width: `${outflow / scale * 100}%` }} />
        </div>
      </div>
      <div className={`runway-month-closing${closing !== null && closing < 0 ? " is-negative" : ""}`}>
        <span className="runway-data-label">Projected closing cash</span>
        <strong>{closing === null ? "Not calculated" : formatMoney(closing)}</strong>
      </div>
    </li>
  );
}

export default function RunwayWorkspace() {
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
      setError("Enter a positive balance. The current forecast treats zero as no opening balance.");
      return;
    }
    data().nastav("zustatek", Math.round(amount));
    const next = readModel();
    setModel(next);
    setBalanceDraft(String(next.openingBalance));
    setError("");
  };

  const { forecast } = model;
  return (
    <VuiBox
      className="vision-react-surface runway-workspace"
      data-ui="runway-workspace"
      data-runway-opening-balance={model.openingBalance}
      minWidth={0}
    >
      <header className="runway-header">
        <div>
          <p className="runway-eyebrow">Money · forward forecast</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Runway</VuiTypography>
          <p className="runway-intro">A month-by-month projection from current cash, expected receipts, recurring costs, tax, and VAT.</p>
        </div>
        <div className="runway-horizon" data-runway-summary>
          <span>{forecast.maZustatek ? "Estimated time to zero" : "Opening balance required"}</span>
          <strong>{runwayLabel(forecast)}</strong>
          {forecast.maZustatek && forecast.doKdy && (
            <small>Estimated crossing date · {data().datum(data().den(forecast.doKdy))}</small>
          )}
          {forecast.maZustatek && forecast.runwayDnu === null && <small>No crossing in the 12-month model.</small>}
        </div>
      </header>

      <form className="runway-balance-form" onSubmit={saveBalance}>
        <label htmlFor="runway-opening-balance">
          <strong>Current account balance</strong>
          <span>The forecast starts here. It does not change recorded cash or invoices.</span>
        </label>
        <div className="runway-balance-control">
          <input
            id="runway-opening-balance"
            type="number"
            min="1"
            step="1"
            inputMode="decimal"
            value={balanceDraft}
            onChange={(event) => setBalanceDraft(event.target.value)}
            data-runway-balance-input
          />
          <Button type="submit" variant="contained" color="info" data-runway-update-balance sx={{ minHeight: 44, whiteSpace: "nowrap" }}>
            Update forecast
          </Button>
        </div>
        {error && <p className="runway-error" role="alert">{error}</p>}
      </form>

      {!forecast.maZustatek && (
        <p className="runway-unavailable" role="status">
          No opening balance is recorded. Income and outflow remain visible, but projected cash and a runway date are withheld.
        </p>
      )}

      <section className="runway-trajectory" aria-labelledby="runway-trajectory-title">
        <div className="runway-section-heading">
          <div>
            <p className="runway-eyebrow">12-month horizon</p>
            <VuiTypography id="runway-trajectory-title" component="h2" variant="h5" color="white" fontWeight="bold">
              Forecast trajectory
            </VuiTypography>
          </div>
          <div className="runway-legend" aria-label="Forecast legend">
            <span><i className="runway-legend-certain" />Committed</span>
            <span><i className="runway-legend-weighted" />Probability weighted</span>
            <span><i className="runway-legend-outflow" />Outflow</span>
          </div>
        </div>
        <ol className="runway-month-list">
          {forecast.mesice.map((month, index) => (
            <ForecastMonth key={`${month.mesic.getFullYear()}-${month.mesic.getMonth()}`} month={month} index={index} scale={model.scale} />
          ))}
        </ol>
      </section>

      <footer className="runway-method">
        <strong>Forecast, not a bank balance</strong>
        <p>Receipts come from issued invoices and the live job pipeline. Recurring outflow and tax use the shared data model; uncertain work is probability weighted. Actual records stay in Cash.</p>
      </footer>
    </VuiBox>
  );
}
