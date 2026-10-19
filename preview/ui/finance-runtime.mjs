const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const EN_MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const EN_SHORT_MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });
const EN_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function freezeRows(rows) {
  return Object.freeze(rows.map(row => Object.freeze(row)));
}

function monthLabel(date) {
  return date instanceof Date && Number.isFinite(date.getTime()) ? EN_MONTH.format(date) : "Month unavailable";
}

function monthShortLabel(date) {
  return date instanceof Date && Number.isFinite(date.getTime()) ? EN_SHORT_MONTH.format(date) : "-";
}

function dateLabel(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return "Not recorded";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? EN_DATE.format(date)
    : "Not recorded";
}

function numberValue(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function numberText(D, value) {
  const number = numberValue(value);
  return number === null ? "Not recorded" : D.cislo(number);
}

export function vytvorFinanceRuntime(Etalon, oznam) {
  const D = Etalon.data;
  const CF = Etalon.cashflow;
  let scenarioValues = Object.freeze({ job: 0, client: "", retainer: 0, timeOff: 0 });

  function scenarioClients() {
    const ids = new Set((D.db?.zakazky || []).filter(job => job?.klient).map(job => job.klient));
    return freezeRows((D.db?.klienti || []).filter(client => client && ids.has(client.id))
      .map(client => ({ id: client.id, name: client.jmeno || "Client" })));
  }

  function ctiCashflow(todayKey) {
    if (!CF || typeof CF.opakujici !== "function" || typeof CF.predplatne !== "function" ||
        typeof CF.overdue !== "function" || typeof CF.zalohy !== "function" ||
        typeof CF.dphDopad !== "function") return null;
    const recurring = CF.opakujici();
    const deposits = CF.zalohy();
    const vat = CF.dphDopad();
    const subscriptions = CF.predplatne().map(subscription => Object.freeze({
      id: subscription.id,
      name: String(subscription.nazev || "Unnamed subscription"),
      amount: Number(subscription.castka),
      amountText: numberText(D, subscription.castka),
      nextDate: dateLabel(subscription.dalsi),
      rawNextDate: subscription.dalsi || ""
    }));
    const overdue = CF.overdue().map(row => Object.freeze({
      id: row.platba.id,
      number: String(row.platba.cislo || "Invoice"),
      client: (D.db?.klienti || []).find(client => client && client.id === row.platba.klient)?.jmeno || "Client not recorded",
      amount: Number(row.platba.castka),
      amountText: numberText(D, row.platba.castka),
      dueDate: dateLabel(row.platba.splatnost),
      rawDueDate: row.platba.splatnost || "",
      daysLate: row.dnu,
      reminderStage: row.stupen,
      reminderDraft: CF.textUpominky(row)
    }));
    return Object.freeze({
      today: todayKey,
      recurring: Object.freeze({
        income: Number(recurring.prijmy) || 0,
        expenses: Number(recurring.vydaje) || 0,
        balance: Number(recurring.saldo) || 0,
        incomeText: numberText(D, recurring.prijmy),
        expensesText: numberText(D, recurring.vydaje),
        balanceText: numberText(D, recurring.saldo)
      }),
      subscriptions: freezeRows(subscriptions),
      overdue: freezeRows(overdue),
      advances: Object.freeze({
        deposits: Number(deposits.zalohy) || 0,
        balances: Number(deposits.doplatky) || 0,
        depositsText: numberText(D, deposits.zalohy),
        balancesText: numberText(D, deposits.doplatky),
        aging: freezeRows((deposits.stare || []).map(item => ({
          invoice: String(item.platba.cislo || "Invoice"),
          days: item.dnu,
          amountText: numberText(D, item.platba.castka)
        })))
      }),
      vat: Object.freeze({
        payer: Boolean(vat.platce),
        due: Number(vat.odvod) || 0,
        operatingOutflow: Number(vat.odtokBez) || 0,
        totalOutflow: Number(vat.odtokSDph) || 0,
        dueText: numberText(D, vat.odvod),
        operatingOutflowText: numberText(D, vat.odtokBez),
        totalOutflowText: numberText(D, vat.odtokSDph)
      })
    });
  }

  function ctiScenario() {
    const changes = [];
    if (scenarioValues.job) changes.push({ co: "zakazka", cena: scenarioValues.job });
    if (scenarioValues.client) changes.push({ co: "ztrataKlienta", klient: scenarioValues.client });
    if (scenarioValues.retainer) changes.push({ co: "pausal", castka: scenarioValues.retainer });
    if (scenarioValues.timeOff) changes.push({ co: "volno", tydnu: scenarioValues.timeOff });
    const result = typeof D.scenar === "function" ? D.scenar(changes) : null;
    return Object.freeze({
      values: scenarioValues,
      clients: scenarioClients(),
      result: result ? Object.freeze({
        beforeWeeks: result.pred.tydnu,
        afterWeeks: result.po.tydnu,
        beforeDate: result.pred.datum ? D.den(result.pred.datum) : null,
        afterDate: result.po.datum ? D.den(result.po.datum) : null,
        runwayChangeWeeks: result.rozdilTydnu,
        incomeImpact: result.dopadKc,
        incomeImpactText: numberText(D, result.dopadKc),
        reason: result.duvod,
        warnings: freezeRows(result.varovani || [])
      }) : null
    });
  }

  function cti() {
    if (typeof D.penize !== "function" || typeof D.vyhled !== "function" || typeof D.rok !== "function") return null;

    const today = D.dnes();
    const todayKey = D.den(today);
    const current = D.penize();
    const projection = D.vyhled();
    const projectedOutflow = projection.odtok || {};
    const balanceSettings = D.db?.nastaveni || {};
    const annual = typeof D.obratRok === "function" ? D.obratRok() : null;
    const yearActual = annual && typeof D.obratObdobi === "function"
      ? D.obratObdobi(annual.rok + "-01-01", annual.rok + "-12-31")
      : null;
    const actualMonths = D.rok().map(month => Object.freeze({
      label: monthLabel(month.mesic),
      shortLabel: month.popisek || monthShortLabel(month.mesic),
      amount: Number(month.castka) || 0,
      amountText: numberText(D, month.castka)
    }));
    const actualTotal = actualMonths.reduce((total, month) => total + month.amount, 0);
    const forecastMonths = (projection.mesice || []).map(month => Object.freeze({
      label: monthLabel(month.mesic),
      shortLabel: month.popisek || monthShortLabel(month.mesic),
      committed: Number(month.jiste) || 0,
      committedText: numberText(D, month.jiste),
      weighted: Number(month.vazene) || 0,
      weightedText: numberText(D, month.vazene),
      income: Number(month.prijem) || 0,
      outflow: Number(month.odtok) || 0,
      outflowText: numberText(D, month.odtok),
      balance: Number.isFinite(month.zustatek) ? month.zustatek : null,
      balanceText: Number.isFinite(month.zustatek) ? numberText(D, month.zustatek) : "Unknown",
      belowOutflow: Boolean(month.podOdtokem)
    }));
    const forecastIncome = typeof D.predpoved === "function" ? D.predpoved() : null;
    const overviewForecastIncome = !Array.isArray(forecastIncome)
      ? null
      : forecastIncome.length && forecastIncome.some(month => month.jiste || month.vazene)
        ? freezeRows(forecastIncome.map(month => ({
          label: monthLabel(month.mesic),
          shortLabel: monthShortLabel(month.mesic),
          committed: Number(month.jiste) || 0,
          committedText: numberText(D, month.jiste),
          weighted: Number(month.vazene) || 0,
          weightedText: numberText(D, month.vazene)
        })))
        : Object.freeze([]);
    const invoices = (D.db?.platby || []).filter(invoice => invoice && invoice.vystaveno)
      .slice().sort((a, b) => String(b.vystaveno).localeCompare(String(a.vystaveno)) || String(a.cislo || "").localeCompare(String(b.cislo || "")))
      .map(invoice => {
        const paid = Boolean(invoice.zaplaceno);
        const overdue = !paid && typeof invoice.splatnost === "string" && ISO_DATE.test(invoice.splatnost) && invoice.splatnost < todayKey;
        const client = (D.db?.klienti || []).find(item => item && item.id === invoice.klient);
        return Object.freeze({
          id: invoice.id,
          number: String(invoice.cislo || "Invoice"),
          client: client?.jmeno || "Client not recorded",
          amount: numberValue(invoice.castka),
          amountText: numberText(D, invoice.castka),
          baseText: numberText(D, invoice.zaklad),
          vatText: numberText(D, invoice.dph),
          issued: dateLabel(invoice.vystaveno),
          due: dateLabel(invoice.splatnost),
          paidDate: paid ? dateLabel(invoice.zaplaceno) : "",
          status: paid ? "Paid" : overdue ? "Past due" : "Open",
          overdue,
          paid
        });
      });

    const runwayLabel = !projection.maZustatek
      ? { value: "Unknown", label: "Add an account balance to calculate runway." }
      : projection.runwayTydnu === null
        ? { value: "Over a year", label: "No zero crossing in the 12-month forecast." }
        : { value: D.cislo(projection.runwayTydnu), label: projection.runwayTydnu === 1 ? "week until projected zero" : "weeks until projected zero" };
    const overviewRunway = Number.isFinite(projection.runwayTydnu) && projection.maZustatek
      ? { ...runwayLabel, label: "weeks of runway" }
      : runwayLabel;
    const recentIncome = actualMonths.slice(-6);
    const overviewForecast = projection.maZustatek ? forecastMonths.slice(0, 6).map(month => Object.freeze({
      label: month.label,
      balance: month.balance,
      balanceText: month.balanceText
    })) : null;
    const overviewMetrics = freezeRows([
      { key: "paid", label: "Collected this month", valueText: numberText(D, current.zaplaceno) },
      { key: "invoiced", label: "Invoiced this month", valueText: numberText(D, current.fakturovano) },
      { key: "awaiting", label: "Open invoices", valueText: numberText(D, current.ceka) },
      { key: "overdue", label: "Past due", valueText: numberText(D, current.poSplatnosti) },
      { key: "unbilled", label: "Unbilled work", valueText: numberText(D, current.nefakturovano) },
      { key: "reserve", label: "Tax reserve", valueText: numberText(D, current.rezerva) },
      { key: "expenses", label: "Expenses this month", valueText: numberText(D, current.naklady) }
    ]);
    const cashMetrics = freezeRows([
      { key: "paid", label: "Collected this month", valueText: numberText(D, current.zaplaceno) },
      { key: "awaiting", label: "Open invoices", valueText: numberText(D, current.ceka) },
      { key: "overdue", label: "Past due", valueText: numberText(D, current.poSplatnosti) },
      { key: "unbilled", label: "Unbilled work", valueText: numberText(D, current.nefakturovano) }
    ]);
    const cashOverview = Object.freeze({
      periodLabel: EN_MONTH.format(today),
      metrics: overviewMetrics,
      income: freezeRows(recentIncome.map(month => ({ label: month.label, amountText: month.amountText }))),
      yearlyIncome: freezeRows(actualMonths),
      yearlyIncomeTotalText: numberText(D, actualTotal),
      forecastIncome: overviewForecastIncome,
      forecast: overviewForecast ? Object.freeze(overviewForecast) : Object.freeze([]),
      runway: Object.freeze({ ...overviewRunway }),
      hasBalance: Boolean(projection.maZustatek)
    });
    const cashRows = Object.freeze(invoices);
    const runway = Object.freeze({
      months: freezeRows(forecastMonths),
      hasBalance: Boolean(projection.maZustatek),
      balanceInputText: projection.maZustatek ? numberText(D, balanceSettings.zustatek) : "",
      balanceDate: dateLabel(balanceSettings.zustatekKdy || ""),
      value: runwayLabel.value,
      label: runwayLabel.label,
      zeroDate: projection.doKdy ? D.den(projection.doKdy) : null,
      firstDeficit: projection.prvniDira ? Object.freeze({
        month: monthLabel(projection.prvniDira.mesic),
        amount: projection.prvniDira.chybi,
        amountText: numberText(D, projection.prvniDira.chybi)
      }) : null,
      outflow: Object.freeze({
        total: projectedOutflow.celkem,
        totalText: numberText(D, projectedOutflow.celkem),
        items: freezeRows([
          { label: "Operating costs", amount: projectedOutflow.provoz, amountText: numberText(D, projectedOutflow.provoz) },
          { label: "Personal draw", amount: projectedOutflow.odber, amountText: numberText(D, projectedOutflow.odber) },
          { label: "Tax reserve", amount: projectedOutflow.dan, amountText: numberText(D, projectedOutflow.dan) },
          { label: "VAT", amount: projectedOutflow.dph, amountText: numberText(D, projectedOutflow.dph) }
        ])
      }),
      committedTotal: Number(projection.jisteCelkem) || 0,
      weightedTotal: Number(projection.vazeneCelkem) || 0,
      committedTotalText: numberText(D, projection.jisteCelkem),
      weightedTotalText: numberText(D, projection.vazeneCelkem)
    });

    return Object.freeze({
      cash: Object.freeze({
        periodLabel: cashOverview.periodLabel,
        metrics: cashMetrics,
        invoices: cashRows,
        openAmountText: numberText(D, current.ceka),
        annualIncome: cashOverview.yearlyIncome,
        annualIncomeTotalText: cashOverview.yearlyIncomeTotalText,
        calendarYear: Object.freeze({
          year: annual?.rok ?? null,
          turnover: annual?.obrat ?? null,
          turnoverText: numberText(D, annual?.obrat),
          baseText: numberText(D, yearActual?.zaklad),
          vatText: numberText(D, yearActual?.dph),
          limit: annual?.limit ?? null,
          limitText: numberText(D, annual?.limit),
          remainingText: numberText(D, annual?.zbyva),
          exceeds: Boolean(annual?.prekrocen)
        }),
        annualForecast: Object.freeze(forecastMonths),
        hasBalance: Boolean(projection.maZustatek)
      }),
      cashflow: ctiCashflow(todayKey),
      runway,
      scenario: ctiScenario(),
      overview: Object.freeze({
        current,
        runway: overviewRunway,
        cash: cashOverview,
        income: Object.freeze(recentIncome),
        incomeTotal: recentIncome.reduce((total, month) => total + month.amount, 0),
        forecast: overviewForecast,
        forecastIncome: overviewForecastIncome
      })
    });
  }

  function zaplatiFakturu(id) {
    const invoice = D.db?.platby?.find(item => item && item.id === id);
    if (!Etalon.ucet.mam() || !invoice || invoice.zaplaceno || typeof D.zaplat !== "function") return false;
    D.zaplat(id);
    return true;
  }

  function pridejPredplatne(fields) {
    if (!Etalon.ucet.mam() || !CF || typeof CF.pridejPredplatne !== "function" ||
        !fields || typeof fields !== "object" || Array.isArray(fields)) return null;
    return CF.pridejPredplatne(fields);
  }

  function smazPredplatne(id) {
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !CF ||
        typeof CF.smazPredplatne !== "function" ||
        !D.db?.predplatne?.some(item => item && item.id === id)) return false;
    return CF.smazPredplatne(id);
  }

  function posunPredplatne(id) {
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !CF ||
        typeof CF.zaplatPredplatne !== "function" ||
        !D.db?.predplatne?.some(item => item && item.id === id)) return false;
    CF.zaplatPredplatne(id);
    return true;
  }

  function zapisUpominku(id) {
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !CF ||
        typeof CF.zvedniUpominku !== "function" ||
        !CF.overdue().some(item => item.platba.id === id && item.stupen < 2)) return false;
    CF.zvedniUpominku(id);
    return true;
  }

  function prepnoutDph() {
    if (!Etalon.ucet.mam() || !CF || typeof CF.prepnoutDph !== "function") return false;
    CF.prepnoutDph();
    return true;
  }
  function nastavZustatek(value) {
    if (!Etalon.ucet.mam() || typeof D.zmen !== "function" || typeof value !== "string") return false;
    const text = value.replace(/[\s\u00a0]/g, "").replace(",", ".");
    if (!text) return false;
    const amount = Number(text);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) return false;
    const rounded = Math.round(amount);
    if (rounded <= 0) return false;
    D.zmen(db => {
      db.nastaveni = db.nastaveni || {};
      db.nastaveni.zustatek = rounded;
      db.nastaveni.zustatekKdy = D.den(D.dnes());
    });
    return true;
  }

  function smazZustatek() {
    if (!Etalon.ucet.mam() || typeof D.zmen !== "function") return false;
    D.zmen(db => {
      db.nastaveni = db.nastaveni || {};
      db.nastaveni.zustatek = 0;
      db.nastaveni.zustatekKdy = "";
    });
    return true;
  }

  function nastavScenarioPole(key, value) {
    if (!Etalon.ucet.mam()) return false;
    if (key === "job" || key === "retainer" || key === "timeOff") {
      const limits = { job: [0, 300000], retainer: [0, 30000], timeOff: [0, 8] };
      const [minimum, maximum] = limits[key];
      if (!Number.isInteger(value) || value < minimum || value > maximum) return false;
    } else if (key === "client") {
      if (typeof value !== "string" || (value && !scenarioClients().some(client => client.id === value))) return false;
    } else {
      return false;
    }
    scenarioValues = Object.freeze({ ...scenarioValues, [key]: value });
    oznam();
    return true;
  }

  function resetScenario() {
    if (!Etalon.ucet.mam()) return false;
    scenarioValues = Object.freeze({ job: 0, client: "", retainer: 0, timeOff: 0 });
    oznam();
    return true;
  }

  return Object.freeze({
    cti,
    zaplatiFakturu,
    pridejPredplatne,
    smazPredplatne,
    posunPredplatne,
    zapisUpominku,
    prepnoutDph,
    nastavScenarioPole,
    resetScenario,
    nastavZustatek,
    smazZustatek,
  });
}
