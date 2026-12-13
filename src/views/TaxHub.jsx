/* Vlna 29 R5#14 - Tax hub: jedina obrazovka pro dane OSVC. Rocni souhrn
   a rezerva, OSSZ/VZP zalohy, pausalni rezim, DPH prehled a exporty,
   povinne terminy. Obsah presunuty z Insights (cisty presun + deadlines
   panel navic). UI anglicky, komentare cesky bez diakritiky, jen ASCII. */
import { useMemo, useState } from "react";
import { CalendarClock, FileText, Landmark } from "lucide-react";
import { useStore } from "../data/store";
import { scopedStorage } from "../data/storageScope";
import { TAX_RESERVE_MODES, expenseRatioComparison, taxReserveSummary } from "../data/finance";
import { deductibleAnnualReport, deductibleReportCsvRows, DEDUCTIBLE_REPORT_COLUMNS } from "../data/deductibleReport";
import { flatTaxSummary } from "../data/flatTax";
import { flatVsActualComparison } from "../data/flatVsActual";
import { insuranceAdvanceEstimate } from "../data/socialHealth";
import { amountInCzk } from "../data/invoiceCurrency";
import { vatQuarterlySummary, vatRegistrationWatch, vatThresholdProjection } from "../data/vatSummary";
import { khExportRows, khExportCsv } from "../data/khExport";
import { buildKhXml } from "../data/khXml";
import { taxBundleContents } from "../data/taxBundle";
import { readCompanyProfile } from "../data/companyProfile";
import { czechTaxDeadlines } from "../data/taxCalendar";
import { fxGainLossRows } from "../data/fxGainLoss";
import { money } from "../data/format";
import { localDate } from "../data/records";
import { toCSV, downloadText } from "../data/export";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import Segmented from "../components/Segmented";
import ExpensesProofPanel from "../components/ExpensesProofPanel";

const TAX_MODE_KEY = "papayai-tax-mode-v1";
const TAX_MODE_OPTIONS = TAX_RESERVE_MODES.map((m) => ({ value: m.id, label: m.label }));

function nactenyDanovyRezim(userId) {
  try {
    const saved = scopedStorage(localStorage, userId).getItem(TAX_MODE_KEY);
    return TAX_RESERVE_MODES.some((m) => m.id === saved) ? saved : "pct_20";
  } catch {
    return "pct_20";
  }
}

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

/* Castka v CZK pres dolozeny kurz - stejna konzervativni logika jako
   Insights: nedolozena cizi mena se preskoci, protoze CZK hodnotu nelze
   poctive urcit. */
function castka(rad) {
  const converted = amountInCzk(rad);
  if (converted !== null) return converted;
  const mena = rad && rad.data && rad.data.mena;
  if (mena && String(mena).toUpperCase() !== "CZK") return 0;
  const n = Number(pole(rad, "amount", "castka"));
  return Number.isFinite(n) ? n : 0;
}

function datum(rad) {
  const hodnota = pole(rad, "date", "datum", "zaplaceno", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function jeVydaj(rad) {
  const typ = text(pole(rad, "type", "typ", "kind")).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

function podepsanaCastka(rad) {
  const n = Math.abs(castka(rad));
  return jeVydaj(rad) ? -n : n;
}

export default function TaxHub() {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <TaxHubForUser
      key={userId === null ? "guest" : "user:" + userId}
      userId={userId}
    />
  );
}

function TaxHubForUser({ userId }) {
  const { data, notify } = useStore();
  const [taxMode, setTaxMode] = useState(() => nactenyDanovyRezim(userId));

  const platby = aktivni(data && data.payments);
  const faktury = aktivni(data && data.invoices);
  const klienti = aktivni(data && data.clients);

  const danovySouhrn = useMemo(
    () => taxReserveSummary(platby, { mode: taxMode }),
    [platby, taxMode]
  );
  /* A5: pausalni dan widget - vyuziti limitu pasma, povinne pasmo, projekce.
     Pocita se jen pro flat mody; elapsedMonths stejna logika jako v
     taxReserveSummary (aktualni rok -> ubehnuty mesic). */
  const pausalni = useMemo(() => {
    if (!/^cz_band_\d$/.test(taxMode)) return null;
    const dnes = localDate();
    const rok = dnes.slice(0, 4);
    const mesic = Math.max(1, Math.min(12, Number(dnes.slice(5, 7)) || 1));
    return flatTaxSummary(platby, { modeId: taxMode, year: rok, elapsedMonths: mesic });
  }, [platby, taxMode]);
  /* R5#4 vlna 27: porovnani pausalni dan vs bezny rezim (60% vydajovy
     pausal nebo skutecne vydaje). Zobrazuje se jen v pausalnim rezimu -
     tam rozhodnuti "zustat / vystoupit" dava smysl. Orientacni odhad. */
  const pausalniPorovnani = useMemo(() => {
    if (!pausalni) return null;
    return flatVsActualComparison(platby, { year: pausalni.year });
  }, [platby, pausalni]);
  const porovnaniVydaju = useMemo(
    () => expenseRatioComparison(platby, { year: localDate().slice(0, 4), ratio: 0.6 }),
    [platby]
  );
  /* Rocni uznatelnost vydaju: rozpad per kategorie pro ucetni. Odpisy
     majetku se pridavaji jako synteticka kategorie - danovy naklad,
     ktery nikdy neprojde platbou (integrace modulu Assets, 2026-12). */
  const rocniUznatelnost = useMemo(
    () =>
      deductibleAnnualReport(platby, {
        year: Number(localDate().slice(0, 4)),
        assets: data && Array.isArray(data.assets) ? data.assets : undefined,
      }),
    [platby, data]
  );
  /* GAP7: CSV export rocni uznatelnosti pro ucetni - stejna struktura
     jako renderovany report (per kategorie, total, per mesic, top
     neuznatelne polozky), radky primo z report objektu, at se export
     nikdy nerozmine s obrazovkou. */
  const exportovatRocniUznatelnost = () => {
    const rows = deductibleReportCsvRows(rocniUznatelnost);
    if (rows.length === 0) {
      notify("Nothing to export - no expenses in " + rocniUznatelnost.year + ".");
      return;
    }
    downloadText(
      toCSV(rows, DEDUCTIBLE_REPORT_COLUMNS),
      "papayai-deductible-report-" + rocniUznatelnost.year + ".csv",
      "text/csv;charset=utf-8"
    );
    notify("Deductible report for " + rocniUznatelnost.year + " downloaded.", "success");
  };
  /* Vlna 11 R5#3: orientacni zalohy OSSZ/VZP z rocneho zisku. */
  const zalohyPojisteni = useMemo(() => {
    const rok = localDate().slice(0, 4);
    let profit = 0;
    for (const p of platby) {
      if (datum(p).slice(0, 4) !== rok) continue;
      profit += podepsanaCastka(p);
    }
    return insuranceAdvanceEstimate(profit, { year: Number(rok) });
  }, [platby]);
  /* Vlna 33: neplatce DPH nema zadnou povinnost - souhrn/KH exporty se pro nej
     nezobrazuji (fantomove DPH z defaultni sazby 21 %). Rolling watch zustava,
     protoze limit 2M se tyka i neplatcu. Profil se cte inline pri renderu,
     zmena v Settings se projevi bez reloadu. */
  const vatPayer = Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer);
  /* D110: kvartalni DPH souhrn pro platce DPH. */
  const vatSouhrn = useMemo(() => {
    const dnes = localDate();
    const rok = Number(dnes.slice(0, 4));
    const kvartal = Math.floor((Number(dnes.slice(5, 7)) - 1) / 3) + 1;
    return { ...vatQuarterlySummary(platby, rok, kvartal), rok, kvartal };
  }, [platby]);
  /* D-w12: podklad pro kontrolni hlaseni DPH - B2 radky vydanych faktur
     zaplacenych v aktualnim kvartalu. NENI hotove XML KH. */
  const khExport = useMemo(() => {
    const dnes = localDate();
    const rok = Number(dnes.slice(0, 4));
    const kvartal = Math.floor((Number(dnes.slice(5, 7)) - 1) / 3) + 1;
    return khExportRows(faktury, klienti, { quarter: kvartal, year: rok, today: dnes });
  }, [faktury, klienti]);
  /* D-w10: rolling 12m obrat k 2M limitu povinne registrace DPH. */
  const vatWatch = useMemo(
    () => vatRegistrationWatch(platby, { today: localDate() }),
    [platby]
  );
  /* Vlna 21: projekce, kdy rolling obrat prekroci 2M limit. */
  const vatProjection = useMemo(
    () => vatThresholdProjection(faktury, platby, { today: localDate() }),
    [faktury, platby]
  );
  /* Vlna 31 R5#11: kurzove rozdily plne vyrovnanych cizimenovych faktur
     v aktualnim roce - vstupuje do danoveho zakladu. */
  const fxRozdily = useMemo(
    () => fxGainLossRows(faktury, platby, { year: localDate().slice(0, 4) }),
    [faktury, platby]
  );
  /* Vlna 29 R5#3b: nadchazejici povinne terminy ceskeho daneveho kalendare.
     Zobrazuje se max 8 nejblizsich - cely rok je sum. */
  const nadchazejiciTerminy = useMemo(() => {
    const dnes = localDate();
    const rok = Number(dnes.slice(0, 4));
    return czechTaxDeadlines(rok)
      .filter((t) => t.datum >= dnes)
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .slice(0, 8);
  }, []);
  const vybratDanovyRezim = (nextMode) => {
    setTaxMode(nextMode);
    try {
      scopedStorage(localStorage, userId).setItem(TAX_MODE_KEY, nextMode);
    } catch {
      /* soukromy rezim - volba zustava jen v pameti */
    }
  };

  return (
    <div>
  <section className="app-section" aria-labelledby="taxhub-reserve-title">
    <div className="app-section-head">
      <h2 id="taxhub-reserve-title">
        <Landmark size={20} aria-hidden="true" /> Tax Reserve &amp; Spendable Cash
      </h2>
    </div>
    <Card subtitle={danovySouhrn.year + " - " + danovySouhrn.modeHint}>
      <div className="form-stack">
        <Segmented
          label="Tax reserve mode"
          options={TAX_MODE_OPTIONS}
          value={taxMode}
          onChange={vybratDanovyRezim}
        />
        <div className="form-stats" aria-label="Cash and tax reserve breakdown">
          <div className="form-stat">
            <span className="form-stat__label">Gross cash</span>
            <span className="form-stat__value">{money(danovySouhrn.grossCash)}</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">Estimated tax reserve</span>
            <span
              className="form-stat__value"
              style={{
                color: danovySouhrn.estimatedReserve > 0 ? "var(--warning)" : "var(--text)",
              }}
            >
              {money(danovySouhrn.estimatedReserve)}
            </span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">True spendable cash</span>
            <span
              className="form-stat__value"
              style={{
                color:
                  danovySouhrn.spendableCash < 0
                    ? "var(--danger)"
                    : "var(--accent-cyan)",
              }}
            >
              {money(danovySouhrn.spendableCash)}
            </span>
          </div>
        </div>
        <span className="app-kpi-hint">
          {"YTD income: " +
            money(danovySouhrn.ytdIncome) +
            " | YTD expenses: " +
            money(danovySouhrn.ytdExpense) +
            " | YTD net: " +
            money(danovySouhrn.ytdNet)}
        </span>

        {pausalni && (
          <div className="flat-tax-widget" data-testid="flat-tax-widget">
            <div className="form-stats" aria-label="Flat tax band breakdown">
              <div className="form-stat">
                <span className="form-stat__label">Flat tax band</span>
                <span className="form-stat__value">
                  {pausalni.overLimit ? "Over 2M - not eligible" : "Band " + pausalni.requiredBand}
                </span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Monthly advance</span>
                <span className="form-stat__value">
                  {pausalni.activeMonthlyCzk === null ? "-" : money(pausalni.activeMonthlyCzk)}
                </span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Band limit headroom</span>
                <span
                  className="form-stat__value"
                  style={{
                    color:
                      pausalni.utilization !== null && pausalni.utilization >= 0.9
                        ? "var(--danger)"
                        : pausalni.utilization !== null && pausalni.utilization >= 0.7
                          ? "var(--warning)"
                          : "var(--text)",
                  }}
                >
                  {pausalni.headroomCzk === null ? "-" : money(pausalni.headroomCzk)}
                </span>
              </div>
            </div>
            {pausalni.utilization !== null && !pausalni.overLimit && (
              <div
                className="progress-track"
                role="progressbar"
                aria-label={"Band limit usage: " + pausalni.utilizationPct + "%"}
                aria-valuenow={pausalni.utilizationPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="progress-fill"
                  style={{
                    width: Math.min(100, pausalni.utilizationPct) + "%",
                    background:
                      pausalni.utilization >= 0.9
                        ? "var(--danger)"
                        : pausalni.utilization >= 0.7
                          ? "var(--warning)"
                          : "var(--accent)",
                  }}
                />
              </div>
            )}
            <span className="app-kpi-hint">
              {"Band limit usage: " +
                (pausalni.utilizationPct === null ? "-" : pausalni.utilizationPct + "%") +
                " of " +
                money(pausalni.limitCzk || 0) +
                (pausalni.projectedAnnual !== null && pausalni.projectedBand !== null
                  ? " | projection: " + money(pausalni.projectedAnnual) + "/yr -> band " + pausalni.projectedBand
                  : "")}
            </span>
            {pausalni.mismatch && (
              <span className="app-kpi-hint kpi-warning" role="alert">
                {pausalni.requiredBand > pausalni.selectedBand
                  ? "Selected band " + pausalni.selectedBand + ", but YTD income already requires band " + pausalni.requiredBand + " - check your registration."
                  : "Selected band " + pausalni.selectedBand + ", while current YTD income fits band " + pausalni.requiredBand + " (lower band)."}
              </span>
            )}
            {pausalni.overLimit && (
              <span className="app-kpi-hint kpi-danger" role="alert">
                Income over 2M CZK - flat tax regime is not available this year.
              </span>
            )}
            {pausalniPorovnani && pausalniPorovnani.flatAnnualCzk !== null && (
              <div className="form-stats mt-2" aria-label="Flat tax versus standard taxation comparison">
                <div className="form-stat">
                  <span className="form-stat__label">Flat tax / year</span>
                  <span className="form-stat__value">{money(pausalniPorovnani.flatAnnualCzk)}</span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Standard best / year</span>
                  <span className="form-stat__value">{money(pausalniPorovnani.standard.bestTotalCzk)}</span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Verdict</span>
                  <span
                    className="form-stat__value"
                    style={{
                      color:
                        pausalniPorovnani.verdict === "flat-cheaper"
                          ? "var(--success)"
                          : pausalniPorovnani.verdict === "standard-cheaper"
                            ? "var(--warning)"
                            : "var(--text)",
                    }}
                  >
                    {pausalniPorovnani.verdict === "flat-cheaper"
                      ? "Flat saves " + money(pausalniPorovnani.savingCzk)
                      : pausalniPorovnani.verdict === "standard-cheaper"
                        ? "Standard saves " + money(Math.abs(pausalniPorovnani.savingCzk))
                        : "Even"}
                  </span>
                </div>
                <span className="app-kpi-hint">
                  {"Standard = income tax + social + health with " +
                    (pausalniPorovnani.standard.bestKind === "flat-expense" ? "60% flat-rate expenses" : "actual expenses " + money(pausalniPorovnani.actualExpenses)) +
                    " - rough estimate, verify with your accountant."}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  </section>

  <ExpensesProofPanel payments={platby} userId={userId} notify={notify} />

  <section className="app-section" aria-labelledby="taxhub-deadlines-title">
    <div className="app-section-head">
      <h2 id="taxhub-deadlines-title">
        <CalendarClock size={20} aria-hidden="true" /> Upcoming tax deadlines
      </h2>
      <span className="app-kpi-hint">
        Czech statutory calendar - weekend dates shifted to next business day
      </span>
    </div>
    <Card>
      {nadchazejiciTerminy.length > 0 ? (
        <div className="app-list" aria-label="Upcoming tax deadlines">
          {nadchazejiciTerminy.map((t) => (
            <div className="app-list-item" key={t.key}>
              <span className="app-list-name">{t.label}</span>
              <span className="app-list-meta">{t.authority}</span>
              <span className="app-list-value">{t.datum}</span>
            </div>
          ))}
        </div>
      ) : (
        <span className="app-kpi-hint">No upcoming deadlines this year.</span>
      )}
    </Card>
  </section>

  <section className="app-section" aria-labelledby="taxhub-insurance-title" data-testid="insurance-advances">
    <div className="app-section-head">
      <h2 id="taxhub-insurance-title">
        <Landmark size={20} aria-hidden="true" /> Insurance advances
      </h2>
      <span className="app-kpi-hint">
        Orientative estimate for main activity 2026 - verify with OSSZ/VZP
      </span>
    </div>
    <Card subtitle={"Profit this year feeds the estimate - " + zalohyPojisteni.disclaimer}>
      <div className="form-stats" aria-label="Social and health insurance advances">
        <div className="form-stat">
          <span className="form-stat__label">Social (OSSZ) monthly</span>
          <span className="form-stat__value">{money(zalohyPojisteni.ossz.monthlyEstimate)}</span>
        </div>
        <div className="form-stat">
          <span className="form-stat__label">Health (VZP) monthly</span>
          <span className="form-stat__value">{money(zalohyPojisteni.vzp.monthlyEstimate)}</span>
        </div>
        <div className="form-stat">
          <span className="form-stat__label">Combined monthly</span>
          <span className="form-stat__value form-stat__value--warning">
            {money(zalohyPojisteni.combined.monthlyTotal)}
          </span>
        </div>
      </div>
      <span className="app-kpi-hint">
        {"Annual total: " +
          money(zalohyPojisteni.combined.annualTotal) +
          " | minimum advances apply when profit-based estimate is lower."}
      </span>
      <span className="app-kpi-hint">
        Orientative estimate for main activity 2026 - verify with OSSZ/VZP.
      </span>
    </Card>
  </section>

  {porovnaniVydaju.income > 0 && (
    <section className="app-section" aria-labelledby="taxhub-expense-method-title">
      <div className="app-section-head">
        <h2 id="taxhub-expense-method-title">
          <Landmark size={20} aria-hidden="true" /> Expense method
        </h2>
        <span className="app-kpi-hint">
          {porovnaniVydaju.recommendation === "flat" ? "Flat 60% wins" : "Actual expenses win"}
        </span>
      </div>
      <Card subtitle={porovnaniVydaju.income ? "Income " + money(porovnaniVydaju.income) : undefined}>
        <div className="form-stats" aria-label="Expense method comparison">
          <div className="form-stat">
            <span className="form-stat__label">Actual expenses</span>
            <span className="form-stat__value">{money(porovnaniVydaju.actualExpenses)}</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">Flat 60% expenses</span>
            <span className="form-stat__value">{money(porovnaniVydaju.flatExpenses)}</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">Estimated tax saving</span>
            <span
              className={"form-stat__value" + (porovnaniVydaju.taxDiff > 0 ? " kpi-accent" : "")}
            >
              {money(porovnaniVydaju.taxDiff)}
            </span>
          </div>
          {porovnaniVydaju.recommendation === "actual" && uznatelnostVydaju.totalExpenses > 0 && (
            <div className="form-stat" data-testid="deductible-portion">
              <span className="form-stat__label">Tax-deductible portion</span>
              <span className="form-stat__value">
                {money(uznatelnostVydaju.deductibleExpenses) + " of " + money(uznatelnostVydaju.totalExpenses) +
                  " (" + (uznatelnostVydaju.deductiblePct === null ? "-" : uznatelnostVydaju.deductiblePct) + "%)"}
              </span>
            </div>
          )}
        </div>
        <span className="app-kpi-hint">
          {"Break-even ratio: " +
            (porovnaniVydaju.breakEvenRatio === null ? "-" : Math.round(porovnaniVydaju.breakEvenRatio * 100) + "%") +
            " of income - flat 60% wins while your actual expenses stay below 60%."}
        </span>
        <span className="app-kpi-hint">
          Estimate for 15% rate, ignores taxpayer credit - verify with accountant.
        </span>
      </Card>
    </section>
  )}

  {rocniUznatelnost.totalGross > 0 && (
    <section className="app-section" aria-labelledby="taxhub-deductible-title" data-testid="annual-deductible-report">
      <div className="app-section-head">
        <h2 id="taxhub-deductible-title">
          <FileText size={20} aria-hidden="true" /> Annual deductible report
        </h2>
        <span className="app-kpi-hint">
          {String(rocniUznatelnost.year) + " | effective deductible " +
            (rocniUznatelnost.effectiveDeductiblePct === null ? "-" : rocniUznatelnost.effectiveDeductiblePct) + "%"}
        </span>
      </div>
      <Card
        subtitle={
          "Deductible " + money(rocniUznatelnost.totalDeductible) + " of " + money(rocniUznatelnost.totalGross) +
          " - non-deductible " + money(rocniUznatelnost.totalNonDeductible)
        }
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <button
            type="button"
            className="record-action"
            title="Download the annual deductible report as CSV for your accountant"
            onClick={exportovatRocniUznatelnost}
          >
            Export CSV
          </button>
        </div>

        <div className="app-list" aria-label="Deductible expenses by category">
          {rocniUznatelnost.byCategory.map((row) => (
            <div className="app-list-item" key={row.category}>
              <span className="app-list-name">{row.category}</span>
              <span className="app-list-meta">
                {row.count + (row.count === 1 ? " expense" : " expenses") + " | gross " + money(row.gross)}
              </span>
              <span className="app-list-value">{money(row.deductible)}</span>
            </div>
          ))}
          <div className="app-list-item app-list-item--strong">
            <span className="app-list-name">Total</span>
            <span className="app-list-meta">{"gross " + money(rocniUznatelnost.totalGross)}</span>
            <span className="app-list-value">{money(rocniUznatelnost.totalDeductible)}</span>
          </div>
        </div>
        {rocniUznatelnost.byMonth.length > 1 && (
          <div className="app-list" aria-label="Monthly deductible breakdown">
            {rocniUznatelnost.byMonth.map((row) => (
              <div className="app-list-item" key={row.month}>
                <span className="app-list-name">{row.month}</span>
                <span className="app-list-meta">{"gross " + money(row.gross)}</span>
                <span className="app-list-value">{money(row.deductible)}</span>
              </div>
            ))}
          </div>
        )}
        {rocniUznatelnost.topNonDeductible.length > 0 && (
          <div className="app-list" aria-label="Top non-deductible items">
            {rocniUznatelnost.topNonDeductible.map((row, i) => (
              <div className="app-list-item" key={row.popis + "-" + i}>
                <span className="app-list-name">{row.popis}</span>
                <span className="app-list-meta">{row.kategorie + " | " + money(row.castka)}</span>
                <span className="app-list-value kpi-warning">
                  {"-" + money(row.nonDeductiblePart)}
                </span>
              </div>
            ))}
          </div>
        )}
        <span className="app-kpi-hint">
          Deductibility ratios are orientational (meals/representation 50%, personal 0%) - verify with your accountant before filing.
        </span>
      </Card>
    </section>
  )}

  <section className="app-section" aria-labelledby="taxhub-vat-title">
    <div className="app-section-head">
      <h2 id="taxhub-vat-title">
        <Landmark size={20} aria-hidden="true" /> VAT overview
      </h2>
      {vatPayer ? (
        <span className="app-kpi-hint">
          Q{vatSouhrn.kvartal} {vatSouhrn.rok} · VAT payer estimate - verify with your accountant before filing
        </span>
      ) : (
        <span className="app-kpi-hint">
          Not registered for VAT - quarterly summary and exports appear after enabling VAT payer in Settings.
        </span>
      )}
    </div>
    {vatPayer && (
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <button
          type="button"
          className="record-action"
          disabled={khExport.rows.length === 0}
          title="VAT control statement data export (CSV) - not final XML filing"
          onClick={() => {
            /* CSV podklad pro kontrolni hlaseni DPH: sekce B2 vydanych
               dokladu zaplacenych v tomto kvartalu. Ucetni dozpracuje -
               NENI hotove XML kontrolniho hlaseni. */
            const csv = khExportCsv(khExport);
            if (!csv) return;
            downloadText(
              csv,
              "papayai-kh-" + khExport.year + "-q" + khExport.quarter + ".csv",
              "text/csv;charset=utf-8"
            );
          }}
        >
          Export KH CSV
        </button>
        <button
          type="button"
          className="record-action"
          disabled={khExport.rows.length === 0}
          title="VAT control statement XML draft - verify against tax authority XSD before filing"
          onClick={() => {
            /* D-w14: XML skeleton kontrolniho hlaseni DPH - hlavicka
               (DIC dodavatele z profilu firmy, kvartal, rok) + B2 radky.
               Orientacni, pred podanim overit proti aktualnimu XSD. */
            const profile = readCompanyProfile(undefined, userId) || {};
            const xml = buildKhXml(khExport.rows, {
              dic: profile.dic || "",
              quarter: khExport.quarter,
              year: khExport.year,
            });
            downloadText(
              xml,
              "kh-" + khExport.year + "-q" + khExport.quarter + ".xml",
              "text/xml;charset=utf-8"
            );
          }}
        >
          Export KH XML
        </button>
        <button
          type="button"
          className="record-action"
          title="Quarterly tax bundle: ISDOC XML invoices, VAT control CSV, and income/expense CSV"
          onClick={async () => {
            /* Vlna 17: ctvrtletni danovy bundle pro uctni/DPH priznani.
               Vsechny soubory kvartalu najednou jako samostatne stahnuti
               (ne zip) - postupne se zpozdenim kvuli browser burst
               limitu, stejny pattern jako bulk remindry v Cash. */
            const profile = readCompanyProfile(undefined, userId) || {};
            const bundle = taxBundleContents(faktury, platby, klienti, profile, {
              quarter: khExport.quarter,
              year: khExport.year,
            });
            if (!bundle.files.length) return;
            const ok = typeof window !== "undefined" && typeof window.confirm === "function"
              ? window.confirm(
                  "Export tax bundle for " + bundle.summary.quarterLabel + ": " +
                    bundle.files.length + " file" + (bundle.files.length === 1 ? "" : "s") +
                    " (" + bundle.summary.invoiceCount + " invoice" + (bundle.summary.invoiceCount === 1 ? "" : "s") +
                    ", " + money(bundle.summary.totalRevenue) + " revenue). Download now?"
                )
              : true;
            if (!ok) return;
            for (const file of bundle.files) {
              downloadText(file.content, file.name, file.mime + ";charset=utf-8");
              /* Download burst limit prohlizece - pauza mezi soubory. */
              await new Promise((r) => setTimeout(r, 400));
            }
            notify(
              "Tax bundle " + bundle.summary.quarterLabel + ": " +
                bundle.files.length + " file" + (bundle.files.length === 1 ? "" : "s") + " downloaded (" +
                bundle.summary.invoiceCount + " invoice" + (bundle.summary.invoiceCount === 1 ? "" : "s") + ").",
              "success"
            );
          }}
        >
          Export tax bundle (Q{khExport.quarter} {khExport.year})
        </button>
      </div>
    )}
    <div className="app-list-item record-item mb-3">
      <div className="record-row record-row--embedded record-row--embedded-col">
        <span className="app-list-main record-row__grid record-row__grid--invoice">
          <span className="record-row__name">VAT registration watch</span>
          <span className="app-kpi-hint">
            Rolling 12-month turnover {money(vatWatch.rollingTurnover)} of {money(vatWatch.limitCzk)}
          </span>
          <span
            className="app-list-value record-row__price record-row--end"
            style={{
              color:
                vatWatch.status === "exceeded" || vatWatch.status === "critical"
                  ? "var(--danger)"
                  : vatWatch.status === "warning"
                    ? "var(--warning)"
                    : "var(--text)",
            }}
          >
            {vatWatch.percentUsed}%
          </span>
        </span>
        <div
          className="progress-track"
          role="progressbar"
          aria-label={"VAT registration limit usage: " + vatWatch.percentUsed + "%"}
          aria-valuenow={Math.min(100, vatWatch.percentUsed)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill"
            style={{
              width: Math.min(100, vatWatch.percentUsed) + "%",
              background:
                vatWatch.status === "exceeded" || vatWatch.status === "critical"
                  ? "var(--danger)"
                  : vatWatch.status === "warning"
                    ? "var(--warning)"
                    : "var(--accent)",
            }}
          />
        </div>
        {vatWatch.status === "exceeded" ? (
          <span className="app-kpi-hint kpi-danger" role="alert">
            Registration required - rolling 12m turnover exceeds CZK 2M. Register for VAT immediately.
          </span>
        ) : vatWatch.status === "critical" ? (
          <span className="app-kpi-hint kpi-danger" role="alert">
            {"Critical - " + vatWatch.percentUsed + "% of CZK 2M limit" +
              (vatWatch.monthsToLimit !== null ? " - registration in ~" + Math.ceil(vatWatch.monthsToLimit) + " months at current pace" : "")}
          </span>
        ) : vatWatch.status === "warning" ? (
          <span className="app-kpi-hint kpi-warning" role="alert">
            {"Warning - " + vatWatch.percentUsed + "%" +
              (vatWatch.monthsToLimit !== null ? " - registration in ~" + Math.ceil(vatWatch.monthsToLimit) + " months at current pace" : "")}
          </span>
        ) : (
          <span className="app-kpi-hint">
            {"OK - " + vatWatch.percentUsed + "% of CZK 2M limit"}
          </span>
        )}
        {vatProjection.status !== "exceeded" && vatProjection.status !== "insufficient-data" && vatProjection.monthsToThreshold !== null && (
          <span
            className="app-kpi-hint"
            style={{
              color:
                vatProjection.status === "critical"
                  ? "var(--danger)"
                  : vatProjection.status === "warning"
                    ? "var(--warning)"
                    : undefined,
            }}
          >
            {"At current pace, threshold in ~" + vatProjection.monthsToThreshold + " months (" + vatProjection.projectedDate + ")"}
          </span>
        )}
      </div>
    </div>
    {!vatPayer ? null : vatSouhrn.paymentCount === 0 ? (
      <EmptyState title="No income this quarter." detail="VAT summary appears after the first payment in this quarter." />
    ) : (
      <div className="app-list">
        <div className="app-list-item record-item">
          <div className="record-row record-row--embedded">
            <span className="app-list-main record-row__grid record-row__grid--invoice">
              <span className="record-row__name">Total Q{vatSouhrn.kvartal}</span>
              <span className="app-kpi-hint">
                {vatSouhrn.paymentCount} payment{vatSouhrn.paymentCount === 1 ? "" : "s"} · base {money(vatSouhrn.zaklad)} · output VAT only
              </span>
              <span className="app-list-value record-row__price record-row--end" title="Output VAT only - input VAT from purchases is not tracked, so this is not the amount to pay">{money(vatSouhrn.dph)}</span>
            </span>
          </div>
        </div>
        {vatSouhrn.byRate.map((row) => (
          <div className="app-list-item record-item" key={row.sazba}>
            <div className="record-row record-row--embedded">
              <span className="app-list-main record-row__grid record-row__grid--invoice">
                <span className="record-row__name">{row.sazba}% rate</span>
                <span className="app-kpi-hint">base {money(row.zaklad)}</span>
                <span className="app-list-value record-row__price record-row--end">{money(row.dph)}</span>
              </span>
            </div>
          </div>
        ))}
      </div>
    )}
  </section>
  {fxRozdily.rows.length > 0 ? (
    <section className="app-section" aria-labelledby="taxhub-fx-title" data-testid="fx-gain-loss">
      <div className="app-section-head">
        <h2 id="taxhub-fx-title">
          <Landmark size={20} aria-hidden="true" /> FX gain/loss
        </h2>
        <span className="app-kpi-hint">
          {"Realized on settled foreign-currency invoices - net " +
            (fxRozdily.totals.netCzk >= 0 ? "+" : "-") +
            money(Math.abs(fxRozdily.totals.netCzk))}
        </span>
      </div>
      <Card subtitle="Difference between locked invoice rate and actual bank settlement rate - enters the income tax base. Verify with your accountant.">
        <div className="form-stats" aria-label="FX gain loss totals">
          <div className="form-stat">
            <span className="form-stat__label">FX gains</span>
            <span className="form-stat__value form-stat__value--accent">
              {money(fxRozdily.totals.gainCzk)}
            </span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">FX losses</span>
            <span className={"form-stat__value" + (fxRozdily.totals.lossCzk > 0 ? " kpi-danger" : "")}>
              {money(fxRozdily.totals.lossCzk)}
            </span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">Net effect</span>
            <span className="form-stat__value">
              {(fxRozdily.totals.netCzk >= 0 ? "+" : "-") + money(Math.abs(fxRozdily.totals.netCzk))}
            </span>
          </div>
        </div>
        <div className="app-list" aria-label="FX differences per invoice">
          {fxRozdily.rows.map((row) => (
            <div className="app-list-item" key={row.invoiceId || row.cislo}>
              <span className="app-list-name">{row.cislo || row.invoiceId}</span>
              <span className="app-list-meta">
                {row.currency + " | settled " + row.paidAt + " | locked " + money(row.lockedCzk) + " vs paid " + money(row.paidCzk)}
              </span>
              <span
                className="app-list-value"
                style={{ color: row.rozdil > 0 ? "var(--accent-cyan)" : row.rozdil < 0 ? "var(--danger)" : undefined }}
              >
                {(row.rozdil >= 0 ? "+" : "-") + money(Math.abs(row.rozdil))}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </section>
  ) : null}
    </div>
  );
}
