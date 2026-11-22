import { useEffect, useMemo, useState } from "react";
import { buildCashForecast } from "../data/cashForecast.js";
import { readCashForecastState, writeCashForecastState } from "../data/cashForecastStorage.js";

const CURRENCIES = ["CZK", "EUR", "USD"];
const EMPTY_DRAFT = { label: "", date: "", amount: "", direction: "", currency: "" };

const WARNING_TEXT = {
  "missing-opening-balance": (warning) => `Opening balance is missing for ${warning.currency}.`,
  "invalid-opening-balance": (warning) => `Opening balance for ${warning.currency} is invalid.`,
  "overdue-invoice": () => "An overdue invoice was excluded.",
  "invoice-missing-due-date": () => "An unpaid invoice without a valid due date was excluded.",
  "invalid-invoice-amount": () => "An unpaid invoice with an invalid amount was excluded.",
  "subscription-missing-date": () => "A subscription without a valid next date was excluded.",
  "subscription-date-before-forecast": () => "A subscription dated before the forecast was excluded.",
  "subscription-invalid-cycle": () => "A subscription with an unsupported cycle was excluded.",
  "invalid-subscription-amount": () => "A subscription with an invalid amount was excluded.",
  "payment-invalid-date": () => "A payment with an invalid date was not used in the opening balance.",
  "payment-after-opening-balance": () => "A payment on or after the opening date was not counted again.",
  "estimate-invalid-date": () => "An estimate with an invalid date was excluded.",
  "estimate-outside-horizon": () => "An estimate outside the 13-week window was excluded.",
  "invalid-estimate": () => "An estimate with an invalid amount or direction was excluded.",
  "unsupported-currency": (warning) => `An unsupported currency${warning.currency ? ` (${warning.currency})` : ""} was excluded.`,
};

function emptyState() {
  return { asOfDate: null, openingBalances: {}, estimates: [] };
}

function forecastWarningText(warning) {
  const format = WARNING_TEXT[warning.type];
  return format ? format(warning) : "A forecast source was excluded.";
}

function cashAmount(value, currency) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Not recorded";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return String(value);
  }
}

function estimateSummary(estimate) {
  const currency = CURRENCIES.includes(estimate.currency) ? estimate.currency : null;
  const amount = Number(estimate.amount);
  const direction = estimate.direction === "expense" ? "-" : estimate.direction === "income" ? "+" : "";
  const date = typeof estimate.date === "string" ? estimate.date : "No date";
  const label = typeof estimate.label === "string" ? estimate.label : "Estimate";
  if (!currency || !Number.isFinite(amount) || amount <= 0 || !direction) {
    return `${date} | ${label} | Incomplete estimate`;
  }
  return `${date} | ${label} | ${direction}${cashAmount(amount, currency)}`;
}

export default function CashForecastPanel({ userId, scopeLoaded, payments, invoices, subscriptions }) {
  const [inputs, setInputs] = useState(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);

  useEffect(() => {
    if (!scopeLoaded) return;
    setInputs(readCashForecastState(userId));
  }, [scopeLoaded, userId]);

  useEffect(() => {
    if (!scopeLoaded || !inputs) return;
    writeCashForecastState(inputs, userId);
  }, [inputs, scopeLoaded, userId]);

  const forecast = useMemo(() => {
    if (!scopeLoaded || !inputs || !inputs.asOfDate) return null;
    try {
      return buildCashForecast({
        asOfDate: inputs.asOfDate,
        openingBalances: inputs.openingBalances,
        payments,
        invoices,
        subscriptions,
        estimates: inputs.estimates,
      });
    } catch {
      return null;
    }
  }, [scopeLoaded, inputs, payments, invoices, subscriptions]);

  const updateInput = (key, value) => {
    setInputs((current) => ({ ...current, [key]: value }));
  };

  const updateOpeningBalance = (currency, value) => {
    setInputs((current) => ({
      ...current,
      openingBalances: {
        ...current.openingBalances,
        [currency]: value === "" ? null : value,
      },
    }));
  };

  const addEstimate = (event) => {
    event.preventDefault();
    const amount = Number(draft.amount);
    if (!inputs || !draft.label.trim() || !draft.date || !Number.isFinite(amount) || amount <= 0 || !draft.direction || !draft.currency) return;
    const estimate = {
      id: `estimate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label: draft.label.trim(),
      date: draft.date,
      amount,
      direction: draft.direction,
      currency: draft.currency,
    };
    setInputs((current) => ({ ...current, estimates: [...current.estimates, estimate] }));
    setDraft(EMPTY_DRAFT);
  };

  const removeEstimate = (id) => {
    setInputs((current) => ({
      ...current,
      estimates: current.estimates.filter((estimate) => estimate.id !== id),
    }));
  };

  return (
    <section className="app-section cash-forecast" aria-labelledby="cash-forecast-heading">
      <div className="app-section-head">
        <div>
          <h2 id="cash-forecast-heading">13-week cash forecast</h2>
          <p className="app-kpi-hint">Separate currency lanes, no FX conversion. Opening cash covers past payments; estimates stay on this device for this account.</p>
        </div>
      </div>

      {!scopeLoaded || !inputs ? (
        <p className="app-kpi-hint">Loading account forecast settings...</p>
      ) : (
        <>
          <div className="cash-forecast__settings">
            <label className="form-field">
              <span className="form-label">Opening balance date</span>
              <input
                className="form-input"
                type="date"
                value={inputs.asOfDate || ""}
                onChange={(event) => updateInput("asOfDate", event.target.value || null)}
              />
            </label>
            <fieldset className="cash-forecast__balances">
              <legend className="form-label">Opening balances</legend>
              {CURRENCIES.map((currency) => (
                <label className="form-field" key={currency}>
                  <span className="form-label">Opening balance ({currency})</span>
                  <input
                    className="form-input"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={inputs.openingBalances[currency] ?? ""}
                    onChange={(event) => updateOpeningBalance(currency, event.target.value)}
                    aria-label={`Opening balance in ${currency}`}
                  />
                </label>
              ))}
            </fieldset>
          </div>

          <form className="cash-forecast__estimate-form" onSubmit={addEstimate}>
            <h3>Add forecast-only estimate</h3>
            <div className="cash-forecast__estimate-fields">
              <label className="form-field">
                <span className="form-label">Description</span>
                <input
                  className="form-input"
                  value={draft.label}
                  onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
                  required
                />
              </label>
              <label className="form-field">
                <span className="form-label">Date</span>
                <input
                  className="form-input"
                  type="date"
                  value={draft.date}
                  onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                  required
                />
              </label>
              <label className="form-field">
                <span className="form-label">Amount</span>
                <input
                  className="form-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={draft.amount}
                  onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))}
                  required
                />
              </label>
              <label className="form-field">
                <span className="form-label">Direction</span>
                <select
                  className="form-input"
                  value={draft.direction}
                  onChange={(event) => setDraft((current) => ({ ...current, direction: event.target.value }))}
                  required
                >
                  <option value="" disabled>Choose direction</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </label>
              <label className="form-field">
                <span className="form-label">Currency</span>
                <select
                  className="form-input"
                  value={draft.currency}
                  onChange={(event) => setDraft((current) => ({ ...current, currency: event.target.value }))}
                  required
                >
                  <option value="" disabled>Choose currency</option>
                  {CURRENCIES.map((currency) => <option value={currency} key={currency}>{currency}</option>)}
                </select>
              </label>
              <button className="cash-forecast__button" type="submit">Add estimate</button>
            </div>
          </form>

          {inputs.estimates.length > 0 ? (
            <ul className="cash-forecast__estimates" aria-label="Forecast-only estimates">
              {inputs.estimates.map((estimate) => (
                <li key={estimate.id}>
                  <span>
                    {estimateSummary(estimate)}
                  </span>
                  <button
                    className="cash-forecast__remove"
                    type="button"
                    onClick={() => removeEstimate(estimate.id)}
                    aria-label={`Remove estimate: ${estimate.label}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {!inputs.asOfDate ? (
            <p className="cash-forecast__notice">Enter the date your opening balances represent to calculate the forecast.</p>
          ) : !forecast ? (
            <p className="cash-forecast__notice">Enter a valid opening balance date.</p>
          ) : (
            <>
              {forecast.warnings.length > 0 ? (
                <ul className="cash-forecast__warnings" aria-label="Forecast warnings">
                  {forecast.warnings.map((warning, index) => (
                    <li key={`${warning.type}-${warning.currency || ""}-${warning.id || index}`}>
                      {forecastWarningText(warning)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {forecast.currencies.length === 0 ? (
                <p className="cash-forecast__notice">Enter an opening balance or add a dated forecast item to see currency lanes.</p>
              ) : (
                <div className="cash-forecast__lanes">
                {forecast.currencies.map((currency) => {
                  const opening = forecast.openingBalances[currency];
                  return (
                    <section className="cash-forecast__lane" key={currency} aria-labelledby={`cash-forecast-${currency}`}>
                      <div className="cash-forecast__lane-head">
                        <h3 id={`cash-forecast-${currency}`}>{currency}</h3>
                        {opening ? (
                          <span className="app-kpi-hint">Opening balance | {cashAmount(opening.amount, currency)} | {opening.asOfDate}</span>
                        ) : (
                          <span className="cash-forecast__incomplete">Opening balance missing</span>
                        )}
                      </div>
                      <div className="cash-forecast__table-wrap">
                        <table className="cash-forecast__table">
                          <thead>
                            <tr>
                              <th scope="col">Week of</th>
                              <th scope="col">Scheduled</th>
                              <th scope="col">Estimate</th>
                              <th scope="col">Closing balance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {forecast.weeks.map((week) => {
                              const totals = week.totals[currency];
                              return (
                                <tr key={week.start}>
                                  <th scope="row">{week.start}</th>
                                  <td>{cashAmount(totals.scheduled, currency)}</td>
                                  <td>{cashAmount(totals.estimate, currency)}</td>
                                  <td>{totals.balance === null ? "Incomplete" : cashAmount(totals.balance, currency)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  );
                })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
