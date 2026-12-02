import { Fragment, useEffect, useMemo, useState } from "react";
import { buildCashForecast, weekContributors, compareForecastBaseline } from "../data/cashForecast.js";
import { compareScenarios, scenarioPresets } from "../data/cashScenarios.js";
import { readCashForecastState, writeCashForecastState, readForecastBaseline, writeForecastBaseline, deleteForecastBaseline, addEstimate, updateEstimate, removeEstimate as removeEstimateFromList } from "../data/cashForecastStorage.js";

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

export default function CashForecastPanel({ userId, scopeLoaded, payments, invoices, subscriptions, contracts, clients, onOpenInvoice, onOpenSubscription }) {
  const [inputs, setInputs] = useState(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [expandedWeek, setExpandedWeek] = useState(null);
  const [editingEstimateId, setEditingEstimateId] = useState(null);
  const [baseline, setBaseline] = useState(null);
  const [activeScenarioKey, setActiveScenarioKey] = useState(null);

  useEffect(() => {
    if (!scopeLoaded) return;
    setInputs(readCashForecastState(userId));
    setBaseline(readForecastBaseline(userId));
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
        contracts,
        estimates: inputs.estimates,
      });
    } catch {
      return null;
    }
  }, [scopeLoaded, inputs, payments, invoices, subscriptions, contracts]);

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

  const submitEstimate = (event) => {
    event.preventDefault();
    if (!inputs) return;
    const fields = {
      label: draft.label.trim(),
      date: draft.date,
      amount: Number(draft.amount),
      direction: draft.direction,
      currency: draft.currency,
    };
    if (!fields.label) return;
    if (editingEstimateId) {
      /* Editace lokalniho odhadu: zaznam se nahradi v původnim poradi, id zustava. */
      const next = updateEstimate(inputs.estimates, editingEstimateId, fields);
      if (!next) return;
      setInputs((current) => ({ ...current, estimates: next }));
      setEditingEstimateId(null);
    } else {
      const next = addEstimate(inputs.estimates, fields);
      if (!next) return;
      setInputs((current) => ({ ...current, estimates: next }));
    }
    setDraft(EMPTY_DRAFT);
  };

  const startEditEstimate = (estimate) => {
    setEditingEstimateId(estimate.id);
    setDraft({
      label: estimate.label || "",
      date: estimate.date || "",
      amount: String(estimate.amount ?? ""),
      direction: estimate.direction || "",
      currency: estimate.currency || "",
    });
  };

  const cancelEditEstimate = () => {
    setEditingEstimateId(null);
    setDraft(EMPTY_DRAFT);
  };

  const saveBaseline = () => {
    if (!forecast) return;
    /* Explicitni snapshot: uzivatel vedi, ze prepise existujici baseline. */
    const snapshot = {
      savedAt: new Date().toISOString(),
      asOfDate: forecast.asOfDate,
      openingBalances: Object.fromEntries(
        Object.entries(forecast.openingBalances).map(([currency, entry]) => [currency, entry.amount])
      ),
      weeks: forecast.weeks.map((week) => ({
        start: week.start,
        totals: Object.fromEntries(
          Object.entries(week.totals).map(([currency, totals]) => [
            currency,
            { netChange: totals.netChange, balance: totals.balance },
          ])
        ),
      })),
    };
    if (writeForecastBaseline(snapshot, userId)) setBaseline(snapshot);
  };

  const removeBaseline = () => {
    if (deleteForecastBaseline(userId)) setBaseline(null);
  };

  const comparison = useMemo(() => {
    if (!baseline) return null;
    return compareForecastBaseline(baseline, payments);
  }, [baseline, payments]);

  /* What-if scenarios: presety z aktualnich faktur/klientu; aktivni scenar
     se simuluje proti aktualne zobrazenemu forecastu jako baseline. */
  const presets = useMemo(
    () => scenarioPresets(invoices, clients),
    [invoices, clients]
  );

  const activePreset = presets.find((preset) => preset.key === activeScenarioKey) || null;

  /* Lookup id -> lidsky ref pro hlasky v warningu (cislo faktury, nazev sub). */
  const warningRefs = useMemo(() => {
    const map = new Map();
    for (const inv of Array.isArray(invoices) ? invoices : []) {
      if (inv && inv.id != null) map.set(String(inv.id), "Invoice " + String(inv.cislo || inv.id));
    }
    for (const sub of Array.isArray(subscriptions) ? subscriptions : []) {
      if (sub && sub.id != null) map.set(String(sub.id), String(sub.nazev || sub.name || "Subscription"));
    }
    return map;
  }, [invoices, subscriptions]);

  const scenarioResult = useMemo(() => {
    if (!forecast || !inputs || !inputs.asOfDate || !activePreset) return null;
    try {
      const results = compareScenarios(payments, invoices, forecast, [activePreset.scenario], {
        asOfDate: inputs.asOfDate,
        openingBalances: inputs.openingBalances,
        subscriptions,
        estimates: inputs.estimates,
        contracts,
        clients,
      });
      return results[0] || null;
    } catch {
      return null;
    }
  }, [forecast, inputs, activePreset, payments, invoices, subscriptions, contracts, clients]);

  const toggleScenario = (key) => {
    setActiveScenarioKey((current) => (current === key ? null : key));
  };

  const toggleWeek = (weekIndex, currency) => {
    setExpandedWeek((current) =>
      current && current.weekIndex === weekIndex && current.currency === currency
        ? null
        : { weekIndex, currency }
    );
  };

  const removeEstimate = (estimate) => {
    /* Potvrzeni pred smazanim: odhad existuje jen v localStorage, obnovu nema. */
    const label = typeof estimate.label === "string" && estimate.label ? estimate.label : "this estimate";
    if (typeof window !== "undefined" && typeof window.confirm === "function") {
      if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    }
    if (editingEstimateId === estimate.id) {
      setEditingEstimateId(null);
      setDraft(EMPTY_DRAFT);
    }
    setInputs((current) => ({
      ...current,
      estimates: removeEstimateFromList(current.estimates, estimate.id),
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

          <form className="cash-forecast__estimate-form" onSubmit={submitEstimate}>
            <h3>{editingEstimateId ? "Edit forecast-only estimate" : "Add forecast-only estimate"}</h3>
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
              <button className="cash-forecast__button" type="submit">{editingEstimateId ? "Save estimate" : "Add estimate"}</button>
              {editingEstimateId ? (
                <button className="cash-forecast__button cash-forecast__button--secondary" type="button" onClick={cancelEditEstimate}>
                  Cancel edit
                </button>
              ) : null}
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
                    onClick={() => startEditEstimate(estimate)}
                    aria-label={`Edit estimate: ${estimate.label}`}
                  >
                    Edit
                  </button>
                  <button
                    className="cash-forecast__remove"
                    type="button"
                    onClick={() => removeEstimate(estimate)}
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
                            {forecast.weeks.map((week, weekIndex) => {
                              const totals = week.totals[currency];
                              const expanded = expandedWeek && expandedWeek.weekIndex === weekIndex && expandedWeek.currency === currency;
                              const contributors = expanded ? weekContributors(forecast, weekIndex, currency) : [];
                              return (
                                <Fragment key={week.start}>
                                  <tr className="cash-forecast__week-row">
                                    <th scope="row">
                                      <button
                                        type="button"
                                        className="cash-forecast__week-toggle"
                                        aria-expanded={expanded}
                                        aria-controls={`week-contributors-${currency}-${weekIndex}`}
                                        aria-label={`Show contributors for week of ${week.start}`}
                                        onClick={() => toggleWeek(weekIndex, currency)}
                                      >
                                        {week.start}
                                      </button>
                                    </th>
                                    <td>{cashAmount(totals.scheduled, currency)}</td>
                                    <td>{cashAmount(totals.estimate, currency)}</td>
                                    <td>{totals.balance === null ? "Incomplete" : cashAmount(totals.balance, currency)}</td>
                                  </tr>
                                  {expanded ? (
                                    <tr className="cash-forecast__contributors" id={`week-contributors-${currency}-${weekIndex}`}>
                                      <td colSpan={4}>
                                        {contributors.length === 0 ? (
                                          <span className="app-kpi-hint">No contributors this week.</span>
                                        ) : (
                                          <ul className="cash-forecast__contributor-list">
                                            {contributors.map((contributor) => (
                                              <li key={`${contributor.source}-${contributor.id}-${contributor.date}`}>
                                                <span className={`cash-forecast__chip cash-forecast__chip--${contributor.sourceKind}`}>
                                                  {contributor.sourceKind === "contract" ? "retainer" : contributor.sourceKind}
                                                </span>
                                                <span>{contributor.date}</span>
                                                <span>{contributor.label}</span>
                                                <strong>{cashAmount(contributor.amount, currency)}</strong>
                                                {contributor.sourceKind === "invoice" && typeof onOpenInvoice === "function" ? (
                                                  <button
                                                    type="button"
                                                    className="cash-forecast__open-source"
                                                    onClick={(event) => { event.stopPropagation(); onOpenInvoice(contributor.id); }}
                                                    aria-label={`Open invoice ${contributor.label}`}
                                                  >
                                                    Open invoice
                                                  </button>
                                                ) : null}
                                                {contributor.sourceKind === "subscription" && typeof onOpenSubscription === "function" ? (
                                                  <button
                                                    type="button"
                                                    className="cash-forecast__open-source"
                                                    onClick={(event) => { event.stopPropagation(); onOpenSubscription(contributor.id); }}
                                                    aria-label={`Open subscription ${contributor.label}`}
                                                  >
                                                    Open subscription
                                                  </button>
                                                ) : null}
                                                {contributor.sourceKind === "estimate" ? (
                                                  <>
                                                    <button
                                                      type="button"
                                                      className="cash-forecast__open-source"
                                                      onClick={(event) => {
                                                        event.stopPropagation();
                                                        const estimate = inputs.estimates.find((item) => item.id === contributor.id);
                                                        if (estimate) startEditEstimate(estimate);
                                                      }}
                                                      aria-label={`Edit estimate ${contributor.label}`}
                                                    >
                                                      Edit estimate
                                                    </button>
                                                    <button
                                                      type="button"
                                                      className="cash-forecast__remove"
                                                      onClick={(event) => {
                                                        event.stopPropagation();
                                                        const estimate = inputs.estimates.find((item) => item.id === contributor.id);
                                                        if (estimate) removeEstimate(estimate);
                                                      }}
                                                      aria-label={`Delete estimate ${contributor.label}`}
                                                    >
                                                      ×
                                                    </button>
                                                  </>
                                                ) : null}
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </td>
                                    </tr>
                                  ) : null}
                                </Fragment>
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

              {forecast ? (
                <div className="cash-forecast__baseline">
                  <button type="button" className="cash-forecast__button" onClick={saveBaseline}>
                    {baseline ? "Replace saved baseline" : "Save forecast as baseline"}
                  </button>
                  {baseline ? (
                    <>
                      <span className="app-kpi-hint">
                        Baseline saved {baseline.savedAt ? baseline.savedAt.slice(0, 10) : ""} for opening date {baseline.asOfDate}.
                      </span>
                      <button type="button" className="cash-forecast__remove" onClick={removeBaseline}>
                        Delete baseline
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}

              <div className="cash-forecast__scenarios" aria-label="What-if scenarios">
                <h3>What-if scenarios</h3>
                <div className="cash-forecast__scenario-buttons">
                  {presets.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      className={activeScenarioKey === preset.key
                        ? "cash-forecast__button cash-forecast__button--secondary"
                        : "cash-forecast__button"}
                      aria-pressed={activeScenarioKey === preset.key}
                      onClick={() => toggleScenario(preset.key)}
                    >
                      {preset.label}{activeScenarioKey === preset.key ? " (clear)" : ""}
                    </button>
                  ))}
                </div>
                {activePreset && scenarioResult ? (
                  <p
                    className={(scenarioResult.endBalance !== null && scenarioResult.endBalance < 0) || (scenarioResult.deltaVsBaseline !== null && scenarioResult.deltaVsBaseline < 0)
                      ? "cash-forecast__scenario-result cash-forecast__diff--negative"
                      : "cash-forecast__scenario-result cash-forecast__diff--positive"}
                  >
                    {`${activePreset.label}: end balance ${cashAmount(scenarioResult.endBalance, scenarioResult.currency || "CZK")}`}
                    {scenarioResult.deltaVsBaseline !== null
                      ? ` (delta ${cashAmount(scenarioResult.deltaVsBaseline, scenarioResult.currency || "CZK")})`
                      : ""}
                    {scenarioResult.minBalanceWeek !== null
                      ? `, min balance ${cashAmount(scenarioResult.minBalance, scenarioResult.currency || "CZK")} in week ${scenarioResult.minBalanceWeek + 1}`
                      : ""}
                    {scenarioResult.runwayImpact !== 0
                      ? `, runway ${scenarioResult.runwayImpact > 0 ? "+" : ""}${scenarioResult.runwayImpact} weeks`
                      : ""}
                  </p>
                ) : null}
                {activePreset && !scenarioResult ? (
                  <p className="app-kpi-hint">Enter an opening balance date to run the simulation.</p>
                ) : null}
              </div>

              {comparison && comparison.weeks.length > 0 ? (
                <div className="cash-forecast__comparison" aria-label="Baseline comparison">
                  <h3>Baseline vs recorded payments</h3>
                  <p className="app-kpi-hint">{comparison.label}. Positive difference means more cash than planned.</p>
                  <div className="cash-forecast__table-wrap">
                    <table className="cash-forecast__table">
                      <thead>
                        <tr>
                          <th scope="col">Week of</th>
                          <th scope="col">Planned net</th>
                          <th scope="col">Recorded net</th>
                          <th scope="col">Difference</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparison.weeks.map((week) => (
                          <tr key={week.start}>
                            <th scope="row">{week.start}</th>
                            <td>{cashAmount(week.plannedNet, "CZK")}</td>
                            <td>{cashAmount(week.actualNet, "CZK")}</td>
                            <td className={week.difference >= 0 ? "cash-forecast__diff--positive" : "cash-forecast__diff--negative"}>
                              {cashAmount(week.difference, "CZK")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
}
