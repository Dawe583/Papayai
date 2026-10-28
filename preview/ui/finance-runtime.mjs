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
const QR_ACCOUNT = "CZ6508000000192000145399";

function paymentQr(amount, message) {
  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) return "";
  const text = String(message || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\*/g, " ")
    .trim()
    .slice(0, 60);
  return `SPD*1.0*ACC:${QR_ACCOUNT}*AM:${Math.round(Number(amount))}*CC:CZK*MSG:${text}`;
}

export function vytvorFinanceRuntime(Etalon, oznam) {
  const D = Etalon.data;
  const CF = Etalon.cashflow;
  let scenarioValues = Object.freeze({ job: 0, client: "", retainer: 0, timeOff: 0 });
  const issuingInvoices = new Set();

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
        const overdue = !paid && ISO_DATE.test(invoice.splatnost || "") && invoice.splatnost < D.den(D.dnes());
        const job = (D.db?.zakazky || []).find(item => item && item.id === invoice.zakazka);
        const clientId = invoice.klient || job?.klient;
        const client = (D.db?.klienti || []).find(item => item && item.id === clientId);
        return Object.freeze({
          id: invoice.id,
          number: String(invoice.cislo || "Invoice"),
          client: client?.jmeno || job?.nazev || "Client not recorded",
          jobId: job?.id || "",
          jobNumber: String(job?.cislo || ""),
          title: String(invoice.nazev || job?.nazev || ""),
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
    const invoiceDrafts = typeof D.kFakturaci === "function" && typeof D.dphRozpis === "function"
      ? freezeRows((D.db?.zakazky || []).map(job => {
        if (!job || typeof job.id !== "string") return null;
        const base = Number(D.kFakturaci(job)) || 0;
        if (base <= 0) return null;
        const breakdown = D.dphRozpis(base, D.db?.nastaveni?.dphPlatce ? D.dphSazba() : 0);
        const client = (D.db?.klienti || []).find(item => item && item.id === job.klient);
        return {
          id: job.id,
          jobNumber: String(job.cislo || ""),
          title: String(job.nazev || ""),
          client: client?.jmeno || job.nazev || "Client not recorded",
          amount: breakdown.celkem,
          amountText: numberText(D, breakdown.celkem),
          baseText: numberText(D, breakdown.zaklad),
          vatText: numberText(D, breakdown.dph)
        };
      }).filter(Boolean).sort((a, b) => b.amount - a.amount || a.jobNumber.localeCompare(b.jobNumber)))
      : Object.freeze([]);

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
        invoiceDrafts,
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

  function ctiInvoice(targetId) {
    if (!Etalon.ucet?.mam?.()) return Object.freeze({ state: "unavailable" });
    const clients = freezeRows((D.db?.klienti || []).filter(Boolean)
      .slice().sort((a, b) => String(a.jmeno || "").localeCompare(String(b.jmeno || "")))
      .map(client => ({ id: client.id, name: String(client.jmeno || client.id || "Client") })));
    const defaultDueDate = D.den(D.posun(D.dnes(), 14));
    if (targetId === null || targetId === "") {
      return Object.freeze({ state: "create", clients, defaultDueDate });
    }

    const payment = (D.db?.platby || []).find(item => item && item.id === targetId);
    if (payment) {
      const job = (D.db?.zakazky || []).find(item => item && item.id === payment.zakazka);
      const clientId = payment.klient || job?.klient;
      const client = (D.db?.klienti || []).find(item => item && item.id === clientId);
      const clientName = String(client?.jmeno || job?.nazev || "Client unavailable");
      const paid = Boolean(payment.zaplaceno);
      const overdue = !paid && ISO_DATE.test(payment.splatnost || "") && payment.splatnost < D.den(D.dnes());
      const stateLabel = paid ? "Paid" : overdue ? "Past due" : "Waiting";
      const amount = Number(payment.castka) || 0;
      const base = payment.zaklad === undefined ? amount : Number(payment.zaklad) || 0;
      const vat = Number(payment.dph) || 0;
      const due = dateLabel(payment.splatnost);
      const contextText = job
        ? `Job ${job.cislo || ""}${job.nazev ? ` · ${job.nazev}` : ""}`
        : "Manual invoice";
      const lines = [
        { label: payment.nazev || job?.nazev || "Invoice", detail: contextText, valueText: `${numberText(D, base)} CZK` },
        { label: `VAT (${Number(payment.sazba) || 0}%)`, valueText: `${numberText(D, vat)} CZK` },
        { label: "Total", valueText: `${numberText(D, amount)} CZK` }
      ];
      const shareText = [
        `Invoice ${String(payment.cislo || "")}`.trim(),
        `Client: ${clientName}`,
        payment.nazev || job?.nazev ? `What for: ${payment.nazev || job.nazev}` : "",
        `Amount: ${numberText(D, amount)} CZK`,
        due !== "Not recorded" ? `Due: ${due}` : ""
      ].filter(Boolean).join("\n");
      return Object.freeze({
        state: paid ? "paid" : "issued",
        recordId: payment.id,
        number: String(payment.cislo || ""),
        clientName,
        amountText: `${numberText(D, amount)} CZK`,
        contextText,
        stateLabel,
        dueText: due === "Not recorded" ? "Due date not recorded" : `Due ${due}`,
        lines: freezeRows(lines),
        paymentText: paid
          ? `Paid ${dateLabel(payment.zaplaceno)}.`
          : "Scan the QR code with your banking app.",
        paymentQr: paid ? "" : paymentQr(amount, `Faktura ${payment.cislo || ""}`),
        shareText
      });
    }

    const job = (D.db?.zakazky || []).find(item => item && item.id === targetId);
    if (!job) return Object.freeze({ state: "unavailable" });
    const base = typeof D.kFakturaci === "function" ? Number(D.kFakturaci(job)) || 0 : 0;
    if (base > 0 && typeof D.dphRozpis === "function") {
      const breakdown = D.dphRozpis(base, D.db?.nastaveni?.dphPlatce ? D.dphSazba() : 0);
      const client = (D.db?.klienti || []).find(item => item && item.id === job.klient);
      const clientName = String(client?.jmeno || job.nazev || "Client unavailable");
      const phase = D.FAZE?.[job.faze] || "";
      const jobNumber = String(job.cislo || "");
      const due = dateLabel(defaultDueDate);
      const lines = [
        { label: job.nazev || `Job ${jobNumber}`, detail: phase ? `Job ${jobNumber}, ${phase}` : `Job ${jobNumber}`, valueText: `${numberText(D, breakdown.zaklad)} CZK` },
        { label: `VAT (${breakdown.sazba}%)`, valueText: `${numberText(D, breakdown.dph)} CZK` },
        { label: "Total", valueText: `${numberText(D, breakdown.celkem)} CZK` }
      ];
      const shareText = [
        `Client: ${clientName}`,
        job.nazev || jobNumber ? `What for: ${job.nazev || `Job ${jobNumber}`}` : "",
        `Amount: ${numberText(D, breakdown.celkem)} CZK`,
        due !== "Not recorded" ? `Due: ${due}` : ""
      ].filter(Boolean).join("\n");
      return Object.freeze({
        state: "draft",
        recordId: job.id,
        jobId: job.id,
        clientName,
        amountText: `${numberText(D, breakdown.celkem)} CZK`,
        contextText: phase ? `Job ${jobNumber} · ${phase}` : `Job ${jobNumber}`,
        dueText: due === "Not recorded" ? "Due date not recorded" : `Due ${due}`,
        lines: freezeRows(lines),
        paymentText: "Scan the QR code with your banking app.",
        paymentQr: paymentQr(breakdown.celkem, `Zakazka ${jobNumber}`),
        shareText
      });
    }
    return Object.freeze({ state: "empty", clientName: String(job.nazev || "Job") });
  }

  function issueWithServerNumber(key, create) {
    if (!Etalon.ucet?.mam?.()) return Promise.resolve({ error: "Sign in before issuing an invoice." });
    const store = Etalon.sklad;
    if (!store || typeof store.cisloFaktury !== "function") {
      return Promise.resolve({ error: "The invoice number service is unavailable in this build." });
    }
    if (issuingInvoices.has(key)) return Promise.resolve({ error: "This invoice is already being issued." });
    issuingInvoices.add(key);
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = result => {
        if (settled) return;
        settled = true;
        issuingInvoices.delete(key);
        if (result.id) oznam();
        resolve(result);
      };
      const fail = error => {
        if (settled) return;
        settled = true;
        issuingInvoices.delete(key);
        reject(error);
      };
      try {
        store.cisloFaktury((number, error) => {
          if (settled) return;
          if (error || typeof number !== "string" || !number) {
            finish({ error: error || "The database did not issue an invoice number." });
            return;
          }
          try {
            const id = create(number);
            finish(typeof id === "string" && id
              ? { id, error: "" }
              : { error: "The invoice was not issued." });
          } catch (cause) {
            fail(cause);
          }
        });
      } catch (cause) {
        fail(cause);
      }
    });
  }

  function issueJobInvoice(id) {
    const job = (D.db?.zakazky || []).find(item => item && item.id === id);
    if (!Etalon.ucet?.mam?.() || !job || typeof D.kFakturaci !== "function" || !(D.kFakturaci(job) > 0) ||
        typeof D.fakturuj !== "function") return Promise.resolve({ error: "Nothing to invoice for this job." });
    return issueWithServerNumber(`job:${id}`, number => {
      const before = new Set((D.db?.platby || []).map(item => item?.id));
      if (!(D.fakturuj(id, number) > 0)) return "";
      return (D.db?.platby || []).find(item =>
        item && item.zakazka === id && item.cislo === number && !before.has(item.id)
      )?.id || "";
    });
  }

  function issueManualInvoice(fields) {
    const clientId = fields && typeof fields.klient === "string" ? fields.klient : "";
    const clientExists = (D.db?.klienti || []).some(item => item && item.id === clientId);
    const amount = Number(fields?.castka);
    if (!Etalon.ucet?.mam?.() || !clientExists || !Number.isFinite(amount) || amount <= 0 ||
        typeof D.rucnaFaktura !== "function") {
      return Promise.resolve({ error: "Choose a client and enter a positive amount." });
    }
    const dueDate = typeof fields.splatnost === "string" && ISO_DATE.test(fields.splatnost)
      ? fields.splatnost
      : D.den(D.posun(D.dnes(), 14));
    if (dateLabel(dueDate) === "Not recorded") return Promise.resolve({ error: "Choose a valid due date." });
    return issueWithServerNumber("manual", number => {
      const invoice = D.rucnaFaktura({
        klient: clientId,
        castka: amount,
        nazev: String(fields.nazev || "").trim().slice(0, 60),
        splatnost: dueDate
      }, number);
      return invoice?.id || "";
    });
  }

  function textFaktury(id) {
    const invoice = ctiInvoice(id);
    return invoice && (invoice.state === "draft" || invoice.state === "issued" || invoice.state === "paid")
      ? invoice.shareText || ""
      : "";
  }

  function smazFakturu(id) {
    const invoice = (D.db?.platby || []).find(item => item && item.id === id);
    if (!Etalon.ucet?.mam?.() || !invoice || typeof D.smazPlatby !== "function") return false;
    return D.smazPlatby([id]) === 1;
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
    ctiInvoice,
    issueJobInvoice,
    issueManualInvoice,
    textFaktury,
    smazFakturu,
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
