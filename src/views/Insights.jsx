/* D87/D96 - Insights/Trends obrazovka inspirovana Apple a Whoop/Fomo. Vsechna cisla
   vychazeji vyhradne ze store.data, zadna vymyslena hodnota. UI anglicky,
   komentare cesky bez diakritiky, v souboru jsou jen ASCII znaky. */
import { useEffect, useId, useMemo, useState } from "react";
import Button from "../components/ui/Button";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "../components/ui/Dialog";
import { AlertTriangle, BarChart3, CalendarClock, Clock, Compass, FileText, Landmark, TrendingUp } from "lucide-react";
import { useStore } from "../data/store";
import { vendorSpendAnalysis } from "../data/vendorIntel.js";
import { mrrAnalysis } from "../data/mrr.js";
import { scopedStorage } from "../data/storageScope";
import { deriveMetrics } from "../data/metrics";
import { cisloFaze } from "../data/financeCore";
import { TAX_RESERVE_MODES, agingExportCSV, cashConversionCycle, clientAgingAcceleration, financialIntegrityReport, clientsVelocityRanking, clientConcentrationRisk, clientYearlySummary, expenseBreakdown, invoiceAging, seasonalIncomeAnalysis, currencyExposureAnalysis, duplicateClientCandidates, clientOnboardingAudit, depositReconciliationReport, mergeClients, clientLinkCounts } from "../data/finance";
import { downloadText } from "../data/export";
import { numberingGaps } from "../data/invoiceNumbering";
import { clientMargins, deductibleExpenseSummary } from "../data/costMargins";
import { budgetStatus, readBudgets, BUDGETS_EVENT } from "../data/budgets";
import { amountInCzk } from "../data/invoiceCurrency";
import { jobsRoiSummary } from "../data/timeRoi";
import { completionForecastReport } from "../data/completionForecast";
import { phaseProfitAnalysis } from "../data/phaseProfit";
import { receiptCoverageAudit } from "../data/receiptCoverage";
import { listAllAttachments } from "../data/vault";
import { money } from "../data/format";
import { localDate } from "../data/records";
import { useDemoData } from "../data/useDemoData";
import Card from "../components/Card";
import Gauge from "../components/Gauge";
import RunwaySimulator from "../components/RunwaySimulator";
import Sparkline from "../components/Sparkline";
import EmptyState from "../components/EmptyState";
import ExecutiveReportModal from "../components/ExecutiveReportModal";

const TAX_MODE_KEY = "papayai-tax-mode-v1";

function nactenyDanovyRezim(userId) {
  try {
    const saved = scopedStorage(localStorage, userId).getItem(TAX_MODE_KEY);
    return TAX_RESERVE_MODES.some((m) => m.id === saved) ? saved : "pct_20";
  } catch {
    return "pct_20";
  }
}

/* Pet fazi aktivni pipeline pred predanim dila (faze 5 a vyssi). */
const FAZE_LABELS = ["Inquiry", "Call", "Proposal", "Deposit", "In build"];
const FAZE_HANDOVER = 5;

/* Pole z kontextu muze byt nedefinovane, vzdy vratime pole. */
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

/* Smazane zaznamy se do prehledu nepocitaji, vsechny tabulky maji smazano. */
function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

/* Supabase vraci ceske sloupce, anglicke klice jsou fallbackem. Nula je
   platna hodnota, proto ji vynechavame jen pri null/undefined/prazdnem retezci. */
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

/* Castka v CZK pres dolozeny kurz - raw castka je v MENE zaznamu a secist
   ji primo jako CZK by EUR/USD platby zhodnotilo na zlomek/z nasobek realne
   hodnoty (issue #58). amountInCzk vraci null pro nedolozeny kurz - takovy
   zaznam se konzervativne preskoci (stejne jako v Cash.jsx), protoze jeho
   CZK hodnotu nelze poctive urcit. */
function castka(rad) {
  const converted = amountInCzk(rad);
  /* amountInCzk zachovava znamenko - jeVydaj fallback cte castka(rad) < 0,
     proto se znamenko NESMI zahodit. */
  if (converted !== null) return converted;
  /* Zaznamy bez menoveho kontextu (legacy lokalni data) ctou raw castku;
     amountInCzk null znamena bud nepodlozenou cizi menu, nebo zcela
     chybejici castku - rozlisime podle mena. */
  const mena = rad && rad.data && rad.data.mena;
  if (mena && String(mena).toUpperCase() !== "CZK") return 0;
  const n = Number(pole(rad, "amount", "castka"));
  return Number.isFinite(n) ? n : 0;
}

/* Datum z db je RRRR-MM-DD nebo ISO timestamp, prvych 10 znaku staci. */
function datum(rad) {
  const hodnota = pole(rad, "date", "datum", "zaplaceno", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

/* Datum vzniku zakazky. Supabase default created_at ma prednost, starsi
   ceske a anglicke klice jsou fallbackem, termin je az posledni zvolka. */
function datumVzniku(job) {
  const vnorene = job && job.data && job.data.vytvoreno ? String(job.data.vytvoreno).slice(0, 10) : "";
  const hodnota = pole(job, "created_at", "vytvoreno", "datum", "date", "termin") || vnorene;
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

/* Prijem versus vydaj urci explicitni typ, jinak znamenko castky. */
function jeVydaj(rad) {
  const typ = text(pole(rad, "type", "typ", "kind")).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

/* Podepsana castka: prijem kladne, vydaj zaporne. */
function podepsanaCastka(rad) {
  const n = Math.abs(castka(rad));
  return jeVydaj(rad) ? -n : n;
}

/* Klic dne v mistnim case, format RRRR-MM-DD. */
function denKlic(d) {
  return (
    String(d.getFullYear()) +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/* Poslednich 30 kalendarnich dnu vcetne dneska, od nejstarsiho. */
function poslednich30Dnu() {
  const dnes = new Date();
  const dny = [];
  for (let i = 29; i >= 0; i -= 1) {
    dny.push(denKlic(new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate() - i)));
  }
  return dny;
}

/* Bezici zustatek den za dnem. Platby pred oknem tvori pocatecni zustatek,
   dny bez platby hodnotu nemeni. Zadne hodnoty se nedoplnuji. */
function denniZustatek(platby) {
  const dny = poslednich30Dnu();
  const soucty = new Map(dny.map((k) => [k, 0]));
  let beh = 0;
  for (const p of platby) {
    const klic = datum(p);
    if (soucty.has(klic)) {
      soucty.set(klic, soucty.get(klic) + podepsanaCastka(p));
    } else if (klic && klic < dny[0]) {
      beh += podepsanaCastka(p);
    }
  }
  return dny.map((k) => {
    beh += soucty.get(k);
    return beh;
  });
}

/* Pocet zakazek vzniklych daneho dne za poslednich 30 dnu. */
function denniNoveJobs(jobs) {
  const dny = poslednich30Dnu();
  const soucty = new Map(dny.map((k) => [k, 0]));
  for (const job of jobs) {
    const klic = datumVzniku(job);
    if (soucty.has(klic)) soucty.set(klic, soucty.get(klic) + 1);
  }
  return dny.map((k) => soucty.get(k));
}


/* Rozdeleni do peti fazi aktivni pipeline. Faze 5 a vyssi uz nejsou v behu,
   evidujeme je zvlast, aby se zadna zakazka neztratila. */
function fazoveRozdeleni(jobs) {
  const rady = FAZE_LABELS.map((label) => ({ label, pocet: 0, procent: 0 }));
  let pozde = 0;
  for (const job of jobs) {
    const faze = cisloFaze(job);
    if (faze >= FAZE_HANDOVER) pozde += 1;
    else rady[Math.max(0, faze)].pocet += 1;
  }
  const celkem = rady.reduce((s, r) => s + r.pocet, 0);
  for (const r of rady) {
    r.procent = celkem > 0 ? Math.round((100 * r.pocet) / celkem) : 0;
  }
  return { rady, celkem, pozde };
}

export default function Insights() {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <InsightsForUser
      key={userId === null ? "guest" : "user:" + userId}
      userId={userId}
    />
  );
}

function InsightsForUser({ userId }) {
  const { data, notify, updateRecord, removeRecord } = useStore();
  const { loadDemo } = useDemoData();
  const [taxMode, setTaxMode] = useState(() => nactenyDanovyRezim(userId));
  const [reportOpen, setReportOpen] = useState(false);
  /* Merge duplicitnich klientu: kandidat z duplicateClientCandidates, pro
     nehoz bezi potvrzovaci dialog. null = dialog zavreny. */
  const [mergePair, setMergePair] = useState(null);
  /* Vlna 19: index priloh z vaultu pro audit pokryti doklady. Vault je async
     (IndexedDB), proto se nacte jednou v effectu a preda jako
     Map entityKey -> count. Klic je "payment:<id>". */
  const [prilohyIndex, setPrilohyIndex] = useState(null);
  useEffect(() => {
    let alive = true;
    listAllAttachments({ userId })
      .then((rows) => {
        if (!alive) return;
        const counts = new Map();
        for (const row of Array.isArray(rows) ? rows : []) {
          if (!row || !row.entityKey) continue;
          counts.set(row.entityKey, (counts.get(row.entityKey) || 0) + 1);
        }
        setPrilohyIndex(counts);
      })
      .catch(() => {
        if (alive) setPrilohyIndex(new Map());
      });
    return () => { alive = false; };
  }, [userId]);

  /* Tri ringy berou hotove metriky z datoveho modulu, zadny prepocet ve view. */
  const metriky = deriveMetrics(data);

  const platby = aktivni(data && data.payments);
  const jobs = aktivni(data && data.jobs);
  const deadlines = aktivni(data && data.deadlines);
  /* Delivery forecast: completionForecastReport uz je implementovany a testovany
     (predikce data dokonceni z tempa sessions) - dosud nesurfaceny dead export. */
  const deliveryForecast = useMemo(
    () => (data ? completionForecastReport(jobs, deadlines, {}) : { items: [], counts: {} }),
    [data, jobs, deadlines]
  );
  const deliveryItems = useMemo(() => {
    const items = Array.isArray(deliveryForecast.items) ? deliveryForecast.items : [];
    return items.filter((it) => it && it.status !== "no-estimate").slice(0, 6);
  }, [deliveryForecast]);
  const faktury = aktivni(data && data.invoices);
  const klienti = aktivni(data && data.clients);

  const zustatky = denniZustatek(platby);
  const noveJobs = denniNoveJobs(jobs);
  const noveCelkem = noveJobs.reduce((s, n) => s + n, 0);
  const rozdeleni = fazoveRozdeleni(jobs);

  /* V13: ROI casoveho trackingu - efektivni hodinova sazba per zakazka
     proti cilove sazbe. Jen zakazky se sessions i prijmy. */
  const timeRoi = useMemo(() => jobsRoiSummary(jobs, faktury), [jobs, faktury]);
  /* Vlna 22: ekonomika fazi pipeline - bottleneck a value leak per faze. */
  const phaseProfit = useMemo(() => phaseProfitAnalysis(jobs, faktury), [jobs, faktury]);
  const starnutiFaktur = useMemo(() => invoiceAging(faktury, undefined, platby), [faktury, platby]);
  /* D113 I1: integrity report - orphan platby, duplicitni cisla, preplatky.
   Czech danova evidence vyzaduje konzistentni data; ticho clampovane preplatky
   a orphan vazby kazi agregace. Jen report, zadne auto-opravy. */
  const integrita = useMemo(
    () => financialIntegrityReport(faktury, platby),
    [faktury, platby]
  );
  /* Vlna 38 audit: integrity report byl dead-end - ukazoval pocet problemu,
     ale bez castek, cisel a opravne cesty. Orphan unlink zrusi viseci vazbu
     na smazanou fakturu (platba zustane prijmem, jen bez faktury); duplicitni
     cisla se opravuji prepsanim v editaci faktury - report je vycita. */
  /* Deposit reconciliation: zaloha zaplacena, prace hotova, finalni faktura
     nevystavena = freelancer pracuje za zalohu zadarmo zbytek. Cross-job report,
     per-job deposit coverage v JobInspectoru. needsFinalInvoice je nejvetsi riziko. */
  const depositReconReport = useMemo(
    () => depositReconciliationReport(jobs, faktury),
    [jobs, faktury]
  );
  const depositRecon = depositReconReport && Array.isArray(depositReconReport.rows) ? depositReconReport.rows : [];
  const depositAttention = useMemo(
    () => depositRecon.filter((row) => row.needsFinalInvoice || row.depositsUnpaid > 0),
    [depositRecon]
  );
  const unlinkOrphanPayment = (paymentId) => {
    const row = (data && data.payments ? data.payments : []).find((p) => p && String(p.id) === String(paymentId));
    if (!row) return;
    const nextData = { ...(row.data || {}) };
    delete nextData.faktura;
    delete nextData.cislo;
    updateRecord("payments", row.id, { data: nextData });
    if (typeof notify === "function") notify("Payment unlinked from the missing invoice.", "success");
  };
  /* Merge duplicitnich klientu: plan z mergeClients je cisty seznam zmen,
     tady se aplikuje pres standardni store API. Vedlejsi zapisy jsou silent,
     at je jeden summary toast misto desitek "saved" hlasek. Drop klient
     konci tombstone (removeRecord), keep dostane doplnena prazdna pole. */
  const runClientMerge = (keepId, dropId) => {
    const plan = mergeClients(keepId, dropId, data || {});
    if (!plan) {
      if (typeof notify === "function") notify("Merge failed - the client no longer exists.", "error");
      return;
    }
    if (plan.clientPatch) updateRecord("clients", plan.keepId, plan.clientPatch, { silent: true });
    for (const u of plan.updates) updateRecord(u.collection, u.id, u.patch, { silent: true });
    removeRecord("clients", plan.dropId, { silent: true });
    setMergePair(null);
    if (typeof notify === "function") {
      const n = plan.relinkedCount;
      notify("Clients merged - " + n + (n === 1 ? " record" : " records") + " relinked.", "success");
    }
  };
  const fmtCzk = (n) => money(n, "CZK");
  /* Vlna 19: audit pokryti doklady - danova kontrola vyzaduje doklad ke
     kazdemu vydaji. Zobrazuje se jen kdyz nejaky doklad chybi. Index null
     znamena, ze se vault jeste nacita - nepocitat, at z nekrytych vydaju
     nevznikne panika jeste pred nactenim. */
  const pokrytiDokladu = useMemo(() => {
    if (!prilohyIndex) return null;
    return receiptCoverageAudit(platby, prilohyIndex, { year: localDate().slice(0, 4) });
  }, [platby, prilohyIndex]);
  /* Vlna 16: mezery v ciselne rade faktur - financni urad se pta na chybejici
     cisla, smazana faktura je legitimni duvod. Aktualni rok hlavni rady. */
  const mezeryCisel = useMemo(
    () => numberingGaps(faktury, { year: new Date().getFullYear() }),
    [faktury]
  );
  const duplikatiKlientu = useMemo(
    () => (data ? duplicateClientCandidates(data.clients || []) : []),
    [data]
  );

  /* Vlna 23 - onboarding audit: aktivni klienti bez ICO/DIC/emailu.
     Danovy doklad bez identifikace odberatele = problem pri kontrole. */
  const onboardingAudits = useMemo(
    () => (data ? clientOnboardingAudit(data.clients || [], { invoices: data.invoices || [], jobs: data.jobs || [] }) : []),
    [data]
  );
  /* Rocni prijmy per klient: koncentracni riziko - freelancer nesmi zaviset
     na jednom klientovi pres 50 %. Zaklad pro danove priznani. */
  const rocniKlienti = useMemo(
    () => clientYearlySummary(platby, new Date().getFullYear(), jobs, faktury).slice(0, 5),
    [platby, jobs, faktury]
  );
  /* Rozpad nakladu podle kategorii za aktualni rok: freelancer vidi na prvni
     pohled, jestli zere infra nebo software, a muze kategorizaci dodelat. */
  const rozpadNakladu = useMemo(() => expenseBreakdown(platby), [platby]);
  /* Pausalni vs skutecne vydaje: porovnani metod pro OSVC. Ratio 0.6 = volna
     zivnost; freelancer vidi, jestli se mu pausal vyplati, nebo jestli ma
     vest skutecnou evidenci vydaju. */

  /* Vlna 19: sezonni index prijmu - kdy je peak (typicky Q4 pred Vanoci) a
     kdy slabina (leto). Pomaha planovat setreni a marketing. Zobrazuje se
     jen pri 12+ mesicich dat, jinak sezonni vzor nema smysl. */
  const sezonnost = useMemo(
    () => seasonalIncomeAnalysis(platby, faktury),
    [platby, faktury]
  );

  /* Vlna 20: kurzove exposure - podil prijmu v cizich menach za poslednich
     12 mesicu a dopad 5% pohybu kurzu na rocni prijem v CZK. */
  const kurzoveExposure = useMemo(
    () => currencyExposureAnalysis(faktury, platby),
    [faktury, platby]
  );

  /* Vlna 16: danove uznatelna cast skutecnych vydaju za aktualni rok.
     Reprezentace orientacne 50 %, osobni 0 % - zobrazuje se jen v rezimu
     skutecnych vydaju, ve flat 60 % je to irelevatni. */
  const uznatelnostVydaju = useMemo(() => {
    const rok = localDate().slice(0, 4);
    const rocni = platby.filter((p) => datum(p).slice(0, 4) === rok);
    return deductibleExpenseSummary(rocni);
  }, [platby]);

  /* Vlna 20: rozpoctove obalky - mesicni limit per kategorie nakladu.
     Prekroceni obalky = warning driv, nez je pozde; OSVC nema finance
     department a hlida si cashflow sam. Limity jsou zatim defaultni
     (WIP) - settings pridej pozdeji. */

  /* Vlna 22: rocni report uznatelnosti nakladu pro danove priznani - per
     kategorie, mesicni rozpad pro ucetni a top neuznatelne polozky. */
  /* Custom rozpocty ze Settings (BudgetsPanel): readBudgets mergeje sparse
     prepisy z localStorage nad defaulty. Posluchac BUDGETS_EVENT/storage
     invaliduje memo, aby se zmena projevila bez reloadu stranky. */
  const [budgetsVer, setBudgetsVer] = useState(0);
  useEffect(() => {
    const bump = () => setBudgetsVer((v) => v + 1);
    window.addEventListener(BUDGETS_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(BUDGETS_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);
  const rozpocty = useMemo(() => {
    const mesic = localDate().slice(0, 7);
    const mesicni = platby.filter((p) => datum(p).slice(0, 7) === mesic);
    return budgetStatus(mesicni, { budgets: readBudgets(userId), today: new Date() });
    // budgetsVer schvalne v deps - readBudgets cte z localStorage mimo React
  }, [platby, userId, budgetsVer]);
  /* Leaderboard platebni discipliny: kdo plati nejpomaleji. */
  const velocityRanking = useMemo(
    () => clientsVelocityRanking(klienti, faktury),
    [klienti, faktury]
  );
  /* Aging acceleration: klient co plati cim dal pozdeji je nebezpecnejsi
     nez klient co plati pomalu ale stabilne. Mapa clientId -> trend. */
  const agingAccel = useMemo(
    () => clientAgingAcceleration(faktury, klienti),
    [faktury, klienti]
  );
  /* Portfolio-wide cash conversion: dny od vystaveni do zaplaceni s trendem.
     Zhorsujici se slope = cash flow problem driv nez je videt v zustatku. */
  const cashConversion = useMemo(
    () => cashConversionCycle(faktury),
    [faktury]
  );
  const accelByClient = useMemo(() => {
    const map = new Map();
    for (const row of agingAccel) map.set(String(row.clientId), row);
    return map;
  }, [agingAccel]);
  /* Vlna 16: koncentracni riziko klientu - jeden dominantni klient nad 50 %
     prijmu znamena obri riziko pri jeho ztrate a potencionalne svarc-system
     problematiku. Zobrazuje se jako alert karta v prehledu. */
  const koncentrace = useMemo(
    () => clientConcentrationRisk(faktury, klienti),
    [faktury, klienti]
  );

  /* Vlna 23 - vendor spend a MRR: stability recurring prijmu a rocni
     naklady per vendor pro renegociaci/audit subscriptions. */
  const vendorSpend = useMemo(
    () => (data ? vendorSpendAnalysis(data.payments || [], {}) : null),
    [data]
  );
  const mrr = useMemo(
    () => (data ? mrrAnalysis(data.invoices || [], data.contracts || [], data.payments || [], {
      clientName: (id) => {
        const hit = seznam(data.clients).find((c) => c && String(c.id) === String(id));
        return hit ? String(hit.jmeno || (hit.data && hit.data.jmeno) || "").trim() || null : null;
      },
    }) : null),
    [data]
  );
  /* Ziskovost klientu: margin pres zakazky - kdo realne vydelava a kdo zere. */
  const marzeKlientu = useMemo(
    () => clientMargins(klienti, jobs, platby),
    [klienti, jobs, platby]
  );




  const pasmaFaktur = useMemo(() => {
    const base = starnutiFaktur.totalUnpaid;
    const rows = [
      { key: "current", label: "Current", band: starnutiFaktur.current, color: "var(--accent)" },
      { key: "d1_30", label: "1-30d overdue", band: starnutiFaktur.d1_30, color: "var(--warning)" },
      { key: "d31_60", label: "31-60d overdue", band: starnutiFaktur.d31_60, color: "var(--warning)" },
      { key: "d60plus", label: "60d+ overdue", band: starnutiFaktur.d60plus, color: "var(--danger)" },
    ];
    return rows.map((row) => ({
      ...row,
      pct: base > 0 ? Math.round((row.band.amount / base) * 100) : 0,
    }));
  }, [starnutiFaktur]);

  /* Bez dat je i kazdy ring null, staci overit zdroje a metriky. */
  const maData =
    platby.length > 0 ||
    jobs.length > 0 ||
    faktury.length > 0 ||
    metriky.focus.value !== null ||
    metriky.strain.value !== null ||
    metriky.runway.value !== null;

  return (
    <div>
      <section className="app-section mt-0" aria-label="Insights actions">
        <div className="form-actions-bar justify-end">
          <Button
            variant="outlined"
            startIcon={<FileText size={18} aria-hidden="true" />}
            onClick={() => setReportOpen(true)}
          >
            Monthly Report
          </Button>
        </div>
      </section>

      {/* HERO: tri gauge s hodnotami ze store, null zobrazi "No data". */}
      <div className="app-hero">
        <Gauge
          value={metriky.focus.value}
          label={metriky.focus.label}
          hint={metriky.focus.hint}
          color={metriky.focus.color}
        />
        <Gauge
          value={metriky.strain.value}
          label={metriky.strain.label}
          hint={metriky.strain.hint}
          color={metriky.strain.color}
        />
        <Gauge
          value={metriky.runway.value}
          label={metriky.runway.label}
          hint={metriky.runway.hint}
          color={metriky.runway.color}
        />
      </div>

      {!maData ? (
        <section className="app-section">
          <EmptyState
            title="Start recording workspace data."
            detail="Add payments, invoices, or jobs to populate live trends, or explore the 12-Month Runway Simulator below, or open the Tax hub for reserve and VAT."
            action={{ label: "Try demo data", onClick: loadDemo }}
          />
        </section>
      ) : (
        <section className="app-section" aria-labelledby="insights-trends-title">
          <div className="app-section-head">
            <h2 id="insights-trends-title">
              <TrendingUp size={20} aria-hidden="true" /> Trends
            </h2>
          </div>
          <div className="app-grid">
            <div className="app-card">
              <h3>Cash balance</h3>
              <Sparkline values={zustatky} color="var(--accent)" />
              <span className="app-kpi-hint">Running balance over the last 30 days</span>
            </div>
            <div className="app-card">
              <h3>Jobs created</h3>
              <Sparkline values={noveJobs} color="var(--accent-violet)" />
              <span className="app-kpi-hint">
                {noveCelkem} created in the last 30 days
              </span>
            </div>
          </div>
        </section>
      )}

      {rozpadNakladu.rows.length > 0 ? (
        <section className="app-section" aria-labelledby="insights-expenses-title">
          <div className="app-section-head">
            <h2 id="insights-expenses-title">
              <BarChart3 size={20} aria-hidden="true" /> Expense Breakdown {rozpadNakladu.year}
            </h2>
          </div>
          <div className="app-card">
            {rozpadNakladu.rows.slice(0, 8).map((row) => (
              <div className="expense-row" key={row.kategorie}>
                <span className="expense-row__name">{row.kategorie}</span>
                <span className="expense-row__bar" aria-hidden="true">
                  <span
                    className="expense-row__fill"
                    style={{ width: Math.max(2, Math.round((row.amount / rozpadNakladu.rows[0].amount) * 100)) + "%" }}
                  />
                </span>
                <span className="expense-row__amount">{money(row.amount)}</span>
                <span className="expense-row__share app-kpi-hint">{row.share}%</span>
              </div>
            ))}
            <span className="app-kpi-hint">
              Total expenses {money(rozpadNakladu.total)} in {rozpadNakladu.year}
              {rozpadNakladu.rows.length > 8 ? " - top 8 of " + rozpadNakladu.rows.length + " categories" : ""}
            </span>
            {rozpocty.totalSpent > 0 ? (
              <span className="app-kpi-hint">
                Budget this month:{" "}
                {Object.entries(rozpocty.byCategory)
                  .filter(([, v]) => v.spent > 0)
                  .map(([cat, v]) => (
                    <span
                      key={cat}
                      className={
                        v.status === "over"
                          ? "budget-chip--over"
                          : v.status === "warning"
                            ? "budget-chip--warn"
                            : undefined
                      }
                      style={{ marginRight: "0.75em" }}
                    >
                      {cat} {v.utilization}%{v.status === "over" ? " (over)" : ""}
                    </span>
                  ))}
                {" - custom limits in Settings"}
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {velocityRanking.length > 0 ? (
        <section className="app-section" aria-labelledby="insights-velocity-title">
          <div className="app-section-head">
            <h2 id="insights-velocity-title">
              <Clock size={20} aria-hidden="true" /> Payment Discipline
            </h2>
          </div>
          <div className="app-card">
            {velocityRanking.slice(0, 5).map((row) => (
              <div className="expense-row" key={row.clientId}>
                <span className="expense-row__name">{row.name}</span>
                <span className="expense-row__bar" aria-hidden="true">
                  <span
                    className="expense-row__fill expense-row__fill--velocity"
                    style={{
                      width:
                        Math.max(
                          2,
                          Math.round((row.avgDaysToPay / Math.max(1, velocityRanking[0].avgDaysToPay)) * 100)
                        ) + "%",
                    }}
                  />
                </span>
                <span className="expense-row__amount">{row.avgDaysToPay}d</span>
                <span className="expense-row__share app-kpi-hint">
                  {row.lateShare > 0 ? row.lateShare + "% late" : "on time"}
                </span>
                {(() => {
                  const accel = accelByClient.get(String(row.clientId));
                  if (!accel || accel.trend === "insufficient data") return null;
                  const color =
                    accel.trend === "worsening"
                      ? accel.riskScore >= 5
                        ? "var(--danger)"
                        : "var(--warning)"
                      : accel.trend === "improving"
                        ? "var(--accent)"
                        : undefined;
                  return (
                    <span
                      className="app-kpi-hint"
                      style={{ color, fontWeight: accel.trend === "worsening" ? 600 : undefined, whiteSpace: "nowrap" }}
                      title={
                        accel.trend === "worsening"
                          ? "Payment behavior deteriorating: +" + accel.slope + " days per invoice"
                          : accel.trend === "improving"
                            ? "Payment behavior improving: " + accel.slope + " days per invoice"
                            : "Payment behavior stable over time"
                      }
                    >
                      {accel.trend}
                    </span>
                  );
                })()}
              </div>
            ))}
            {cashConversion ? (() => {
              const ccc = cashConversion;
              const cccColor =
                ccc.interpretation === "worsening"
                  ? "var(--danger)"
                  : ccc.interpretation === "improving"
                    ? "var(--accent)"
                    : undefined;
              const slopeLabel =
                ccc.slope > 0 ? "+" + ccc.slope : String(ccc.slope);
              const last3 = ccc.monthlySeries.slice(-3).map((mo) => mo.avgDays + "d");
              return (
                <div
                  className="expense-row card-sep"
                >
                  <span className="expense-row__name">
                    Cash conversion: {Math.round(ccc.portfolioAvgDays)} days avg
                    {" "}
                    <span
                      className="app-kpi-hint"
                      style={{ color: cccColor, fontWeight: ccc.interpretation === "worsening" ? 600 : undefined }}
                      title={
                        ccc.interpretation === "worsening"
                          ? "Invoices take longer to convert to cash - cash flow risk building up"
                          : ccc.interpretation === "improving"
                            ? "Invoices convert to cash faster over time"
                            : "Cash conversion timing is stable"
                      }
                    >
                      (trend: {ccc.interpretation} {slopeLabel} days/month)
                    </span>
                  </span>
                  <span className="expense-row__amount app-kpi-hint">
                    {last3.join(" / ")}
                  </span>
                </div>
              );
            })() : null}
            <span className="app-kpi-hint">
              Slowest payers first - consider shorter payment terms or deposits for the top rows. Trend shows payment behavior change over time.
            </span>
          </div>
        </section>
      ) : null}

      {deliveryItems.length > 0 ? (
        <section className="app-section" aria-labelledby="insights-delivery-title">
          <div className="app-section-head">
            <h2 id="insights-delivery-title">
              <CalendarClock size={20} aria-hidden="true" /> Delivery forecast
            </h2>
          </div>
          <div className="app-card">
            {deliveryItems.map((it) => {
              const job = jobs.find((j) => j && String(j.id) === String(it.jobId));
              const name = (job && (job.nazev || job.title)) || it.deadlineText || "Job";
              const color =
                it.status === "late"
                  ? "var(--danger)"
                  : it.status === "stalled" || it.status === "tight"
                    ? "var(--warning)"
                    : "var(--accent)";
              const statusLabel =
                it.status === "late"
                  ? it.daysLate != null && it.daysLate > 0
                    ? it.daysLate + "d late"
                    : "late"
                  : it.status === "stalled"
                    ? "stalled"
                    : it.status === "tight"
                      ? "tight"
                      : "on track";
              return (
                <div className="expense-row" key={String(it.jobId) + "-" + (it.deadline || "")}>
                  <span className="expense-row__name">
                    {name}
                    {it.deadlineText ? (
                      <span className="app-kpi-hint" style={{ marginLeft: 6 }}>{it.deadlineText}</span>
                    ) : null}
                  </span>
                  <span className="expense-row__amount" style={{ color, fontWeight: 600 }}>
                    {statusLabel}
                  </span>
                  <span className="expense-row__share app-kpi-hint">
                    {it.predictedDate
                      ? "done ~" + it.predictedDate + (it.deadline ? " · deadline " + it.deadline : "")
                      : it.status === "stalled"
                        ? "no recent sessions"
                        : ""}
                  </span>
                </div>
              );
            })}
            <span className="app-kpi-hint">
              Predicted completion dates from the last 14 days of tracked time. Late predictions mean the job
              will miss its deadline at the current pace - more hours or a scope talk needed.
            </span>
          </div>
        </section>
      ) : null}

      {mrr && mrr.totalMrr > 0 ? (
        <section className="app-section" aria-labelledby="insights-mrr-title">
          <div className="app-section-head">
            <h2 id="insights-mrr-title">
              <TrendingUp size={20} aria-hidden="true" /> Recurring revenue (MRR)
            </h2>
          </div>
          <div className="app-list">
            <div className="app-list-item">
              <div className="app-list-main">
                <span className="app-label">Monthly recurring revenue</span>
                <span className="app-kpi-hint">
                  {money(mrr.totalMrr)} total
                  {mrr.contractCount > 0 ? " - " + money(mrr.contractMrr) + " from " + mrr.contractCount + " contract" + (mrr.contractCount === 1 ? "" : "s") : ""}
                  {mrr.organicClientCount > 0 ? " - " + money(mrr.organicMrr) + " from " + mrr.organicClientCount + " repeat client" + (mrr.organicClientCount === 1 ? "" : "s") : ""}
                </span>
              </div>
            </div>
            <div className="app-list-item">
              <div className="app-list-main">
                <span className="app-label">Income stability</span>
                <span
                  className="app-kpi-hint"
                  style={mrr.stabilityScore < 0.3 ? { color: "var(--warning)", fontWeight: 600 } : undefined}
                >
                  {Math.round(mrr.stabilityScore * 100)}% of income is recurring
                  {mrr.stabilityScore < 0.3 ? " - low stability, one lost month hurts; consider retainer offers" : ""}
                </span>
              </div>
            </div>
            {mrr.topContracts.length > 0 ? (
              <div className="app-list-item">
                <div className="app-list-main">
                  <span className="app-label">Top contracts</span>
                  <span className="app-kpi-hint">
                    {mrr.topContracts.map((c) => c.clientName + " " + money(c.monthlyValue) + "/mo").join("; ")}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {vendorSpend && vendorSpend.vendorCount > 0 ? (
        <section className="app-section" aria-labelledby="insights-vendor-title">
          <div className="app-section-head">
            <h2 id="insights-vendor-title">
              <BarChart3 size={20} aria-hidden="true" /> Vendor spend (12 months)
            </h2>
            <span className="app-kpi-hint">
              {money(vendorSpend.totalSpend)} across {vendorSpend.vendorCount} vendors
              {vendorSpend.topVendorShare >= 50 ? " - top vendor " + vendorSpend.topVendorShare + "% (concentration)" : ""}
            </span>
          </div>
          <div className="app-list">
            {vendorSpend.vendors.slice(0, 8).map((v) => (
              <div className="app-list-item" key={"vendor:" + v.vendor}>
                <div className="app-list-main">
                  <span className="app-label">
                    {v.vendor}
                    {v.isSubscriptionVendor ? " · subscription" : ""}
                  </span>
                  <span className="app-kpi-hint">
                    {money(v.totalCzk)} total, {money(Math.round(v.monthlyAvg))}/mo avg, {v.paymentCount}x payments
                    {v.growthPct !== null ? " - " + (v.growthPct >= 0 ? "+" : "") + v.growthPct + "% YoY" : ""}
                  </span>
                </div>
                <div className="app-list-value">{money(v.totalCzk)}</div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {koncentrace ? (
        <section className="app-section" aria-labelledby="insights-concentration-title">
          <div className="app-section-head">
            <h2 id="insights-concentration-title">
              <AlertTriangle size={20} aria-hidden="true" /> Client Concentration
            </h2>
          </div>
          <div className="app-card">
            <div className="expense-row">
              <span className="expense-row__name">{koncentrace.topClient.name}</span>
              <span className="expense-row__bar" aria-hidden="true">
                <span
                  className={
                    "expense-row__fill" +
                    (koncentrace.riskLevel === "low" || koncentrace.riskLevel === "medium"
                      ? " expense-row__fill--velocity"
                      : "")
                  }
                  style={{
                    width: Math.max(2, Math.round(koncentrace.topClient.share)) + "%",
                    background:
                      koncentrace.riskLevel === "critical"
                        ? "var(--danger)"
                        : koncentrace.riskLevel === "high"
                          ? "var(--warning)"
                          : undefined,
                  }}
                />
              </span>
              <span className="expense-row__amount">{koncentrace.topClient.share}%</span>
              <span className="expense-row__share app-kpi-hint">
                {money(koncentrace.topClient.amount)} / 12mo
              </span>
            </div>
            <span className="app-kpi-hint kpi-hint-block">
              Risk level:{" "}
              <strong
                className={
                  koncentrace.riskLevel === "critical"
                    ? "form-stat__value--danger"
                    : koncentrace.riskLevel === "high" || koncentrace.riskLevel === "medium"
                      ? "form-stat__value--warning"
                      : "form-stat__value--positive"
                }
              >
                {koncentrace.riskLevel}
              </strong>
              {" - "}
              {koncentrace.clientCount} active clients, HHI {koncentrace.hhi}
            </span>
            <span className="app-kpi-hint">{koncentrace.recommendation}</span>
          </div>
        </section>
      ) : null}

      {sezonnost.monthsOfData >= 12 && sezonnost.peakMonth !== null ? (
        <section className="app-section" aria-labelledby="insights-seasonality-title">
          <div className="app-section-head">
            <h2 id="insights-seasonality-title">
              <BarChart3 size={20} aria-hidden="true" /> Income Seasonality
            </h2>
          </div>
          <div className="app-card">
            {(() => {
              const peakIdx = sezonnost.seasonalIndex[sezonnost.peakMonth] || 1;
              const lowIdx = sezonnost.seasonalIndex[sezonnost.lowMonth] || 1;
              const monthNames = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
              const fmtDev = (idx) => {
                const dev = Math.round((idx - 1) * 100);
                return (dev >= 0 ? "+" + dev : String(dev)) + "%";
              };
              const maxIdx = Math.max(...Object.values(sezonnost.seasonalIndex), 1);
              const barWidth = Math.max(4, Math.round((peakIdx / maxIdx) * 100));
              return (
                <>
                  <div className="expense-row">
                    <span className="expense-row__name">
                      Income seasonality: strongest {monthNames[sezonnost.peakMonth]} ({fmtDev(peakIdx)}), weakest {monthNames[sezonnost.lowMonth]} ({fmtDev(lowIdx)})
                    </span>
                    <span className="expense-row__bar" aria-hidden="true">
                      <span
                        className="expense-row__fill expense-row__fill--velocity"
                        style={{ width: barWidth + "%" }}
                      />
                    </span>
                    <span className="expense-row__amount">{money(sezonnost.monthlyAverages[sezonnost.peakMonth] || 0)}</span>
                    <span className="expense-row__share app-kpi-hint">peak avg</span>
                  </div>
                  <span className="app-kpi-hint kpi-hint-block">
                    {sezonnost.insight}
                  </span>
                  <span className="app-kpi-hint">
                    Based on {sezonnost.monthsOfData} months of income history, confidence {sezonnost.confidence}
                    {sezonnost.confidence !== "high" ? " - seasonal pattern gets more reliable with more years of data" : ""}.
                  </span>
                </>
              );
            })()}
          </div>
        </section>
      ) : null}

      {kurzoveExposure.nonCzkShare > 0 ? (
        <section className="app-section" aria-labelledby="insights-fx-title">
          <div className="app-section-head">
            <h2 id="insights-fx-title">
              <Landmark size={20} aria-hidden="true" /> Currency Exposure
            </h2>
          </div>
          <div className="app-card">
            <div className="expense-row">
              <span className="expense-row__name">
                Currency exposure: {kurzoveExposure.nonCzkShare}% {kurzoveExposure.dominantForeign || "foreign"} income - 5% FX move = +/-{money(kurzoveExposure.sensitivity5pct)} annually
              </span>
              <span className="expense-row__bar" aria-hidden="true">
                <span
                  className="expense-row__fill expense-row__fill--velocity"
                  style={{
                    width: Math.max(2, Math.round(kurzoveExposure.nonCzkShare)) + "%",
                    background: kurzoveExposure.riskLevel === "high" ? "var(--warning)" : undefined,
                  }}
                />
              </span>
              <span className="expense-row__amount">{kurzoveExposure.nonCzkShare}%</span>
              <span className="expense-row__share app-kpi-hint">non-CZK / 12mo</span>
            </div>
            <span className="app-kpi-hint kpi-hint-block">
              Risk level:{" "}
              <strong
                className={
                  kurzoveExposure.riskLevel === "high" || kurzoveExposure.riskLevel === "medium"
                    ? "form-stat__value--warning"
                    : "form-stat__value--positive"
                }
              >
                {kurzoveExposure.riskLevel}
              </strong>
              {" - "}
              {Object.entries(kurzoveExposure.byCurrency)
                .sort((a, b) => b[1].amount - a[1].amount)
                .map(([code, c]) => code + " " + c.share + "%")
                .join(", ")}
              {" of "}
              {money(kurzoveExposure.totalCzk)} income in the last 12 months.
            </span>
            {kurzoveExposure.riskLevel === "high" ? (
              <span className="app-kpi-hint kpi-warning" role="alert">
                High FX exposure: most income is in foreign currency while Czech living costs are in CZK - consider locking rates or invoicing part of work in CZK.
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {marzeKlientu.length > 0 ? (
        <section className="app-section" aria-labelledby="insights-margins-title">
          <div className="app-section-head">
            <h2 id="insights-margins-title">
              <TrendingUp size={20} aria-hidden="true" /> Client Profitability
            </h2>
          </div>
          <div className="app-card">
            {marzeKlientu.slice(0, 5).map((row) => (
              <div className="expense-row" key={row.clientId}>
                <span className="expense-row__name">{row.name}</span>
                <span className="expense-row__bar" aria-hidden="true">
                  <span
                    className="expense-row__fill"
                    style={{
                      width: Math.max(2, Math.round((Math.abs(row.margin) / Math.max(1, Math.abs(marzeKlientu[0].margin))) * 100)) + "%",
                      background: row.margin < 0 ? "var(--danger)" : "var(--accent)",
                    }}
                  />
                </span>
                <span className="expense-row__amount">{money(row.margin)}</span>
                <span className="expense-row__share app-kpi-hint">
                  {row.marginPct !== null ? row.marginPct + "%" : "n/a"}
                </span>
              </div>
            ))}
            <span className="app-kpi-hint">
              Margin per client across their jobs - negative rows cost more than they pay.
            </span>
          </div>
        </section>
      ) : null}

      <section className="app-section" aria-labelledby="insights-runway-title">
            <div className="app-section-head">
              <h2 id="insights-runway-title">
                <Compass size={20} aria-hidden="true" /> 12-Month Runway Simulator
              </h2>
            </div>
            <RunwaySimulator payments={platby} jobs={jobs} invoices={faktury} />
          </section>

          {timeRoi.rows.length > 0 && (
            <section className="app-section" aria-labelledby="insights-time-roi-title" data-testid="time-roi">
              <div className="app-section-head">
                <h2 id="insights-time-roi-title">
                  <Clock size={20} aria-hidden="true" /> Time ROI
                </h2>
                <span className="app-kpi-hint">
                  {timeRoi.jobsBelowTarget > 0 ? timeRoi.jobsBelowTarget + " jobs below target rate" : "Worst effective rates first"}
                </span>
              </div>
              <Card subtitle={timeRoi.avgRate !== null ? "Average effective rate " + money(timeRoi.avgRate) + "/h" : undefined}>
                <div className="app-list" aria-label="Jobs by worst effective hourly rate">
                  {timeRoi.rows.slice(0, 5).map((row) => (
                    <div className="app-list-item" key={row.jobId}>
                      <span className="app-list-name">{row.nazev}</span>
                      <span className="app-list-meta">
                        {String(row.hours).replace(".", ",") + "h | billed " + money(row.billedCzk)}
                      </span>
                      <span
                        className={"app-list-value kpi-cell " + (row.delta !== null && row.delta < 0 ? "kpi-warning" : "kpi-accent")}
                      >
                        {money(row.effectiveRate) + "/h"}
                        {row.delta !== null ? " (" + (row.delta >= 0 ? "+" : "") + money(row.delta) + ")" : ""}
                      </span>
                    </div>
                  ))}
                </div>
                <span className="app-kpi-hint">
                  Fixed-price reality check: billed amount divided by tracked hours. Delta compares against the job target hourly rate.
                </span>
              </Card>
            </section>
          )}

          {phaseProfit.totalHoursAll > 0 && (
            <section className="app-section" aria-labelledby="insights-phase-profit-title" data-testid="phase-economics">
              <div className="app-section-head">
                <h2 id="insights-phase-profit-title">
                  <TrendingUp size={20} aria-hidden="true" /> Phase economics
                </h2>
                <span className="app-kpi-hint">
                  {phaseProfit.bottleneckPhase
                    ? "Bottleneck: " + phaseProfit.bottleneckPhase + (phaseProfit.valueLeakPhase ? " | Value leak: " + phaseProfit.valueLeakPhase : "")
                    : "Hours distributed across pipeline phases"}
                </span>
              </div>
              <Card subtitle={"Total tracked " + String(phaseProfit.totalHoursAll).replace(".", ",") + "h across jobs"}>
                <div className="app-list" aria-label="Hours and rates per pipeline phase">
                  {Object.entries(phaseProfit.byPhase).map(([phase, row]) => (
                    <div
                      className="app-list-item"
                      key={phase}
                      style={
                        phase === phaseProfit.bottleneckPhase
                          ? { borderLeft: "3px solid var(--warning)", paddingLeft: "8px" }
                          : undefined
                      }
                    >
                      <span className="app-list-name">
                        {phase}
                        {phase === phaseProfit.bottleneckPhase ? " (bottleneck)" : ""}
                        {phase === phaseProfit.valueLeakPhase && phase !== phaseProfit.bottleneckPhase ? " (value leak)" : ""}
                      </span>
                      <span className="app-list-meta">
                        {String(row.totalHours).replace(".", ",") + "h | " + row.jobCount + (row.jobCount === 1 ? " job" : " jobs") +
                          " | avg " + String(row.avgHoursPerJob).replace(".", ",") + "h/job" +
                          (row.stuckCount > 0 ? " | " + row.stuckCount + " stuck 30d+" : "")}
                      </span>
                      <span
                        className={"app-list-value kpi-cell " + (phase === phaseProfit.valueLeakPhase ? "kpi-warning" : "kpi-accent")}
                      >
                        {row.effectiveRateAvg !== null ? money(row.effectiveRateAvg) + "/h" : "-"}
                      </span>
                    </div>
                  ))}
                </div>
                <span className="app-kpi-hint">
                  Sessions map to the job current phase (phase history is not tracked) - approximation that fits billed work dominated by build hours.
                </span>
              </Card>
            </section>
          )}

          {integrita.issueCount > 0 || mezeryCisel.gaps.length > 0 || duplikatiKlientu.length > 0 || onboardingAudits.length > 0 || (pokrytiDokladu && pokrytiDokladu.missingCount > 0) ? (
            <section className="app-section" aria-labelledby="insights-integrity-title">
              <div className="app-section-head">
                <h2 id="insights-integrity-title">
                  <AlertTriangle size={20} aria-hidden="true" /> Data integrity
                </h2>
                <span className="app-kpi-hint">{(() => {
                  const totalIssues = integrita.issueCount + mezeryCisel.gaps.length + duplikatiKlientu.length + onboardingAudits.length + (pokrytiDokladu ? pokrytiDokladu.missingCount : 0);
                  return totalIssues + (totalIssues === 1 ? " issue needs" : " issues need") + " attention";
                })()}</span>
              </div>
              <Card>
                <div className="app-list">
                  {integrita.orphanPayments.length > 0 ? (
                    <div className="app-list-item">
                      <div className="app-list-main">
                        <span className="app-label">Orphan payments</span>
                        <span className="app-kpi-hint">
                          {integrita.orphanPayments.length} payment
                          {integrita.orphanPayments.length === 1 ? "" : "s"} linked to missing invoices
                          {" "}({fmtCzk(integrita.orphanPayments.reduce((s, o) => s + (Number.isFinite(o.castka) ? o.castka : 0), 0))} total)
                        </span>
                        <div className="integrity-repairs">
                          {integrita.orphanPayments.slice(0, 8).map((orphan) => (
                            <div key={orphan.paymentId || orphan.invoiceRef} className="integrity-repair-row">
                              <span className="app-kpi-hint">
                                {money(orphan.castka, "CZK")} linked to a deleted invoice
                              </span>
                              <button
                                type="button"
                                className="record-action"
                                onClick={() => unlinkOrphanPayment(orphan.paymentId)}
                              >
                                Unlink
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                  {integrita.duplicateNumbers.length > 0 ? (
                    <div className="app-list-item">
                      <div className="app-list-main">
                        <span className="app-label">Duplicate invoice numbers</span>
                        <span className="app-kpi-hint">
                          {integrita.duplicateNumbers.length} number
                          {integrita.duplicateNumbers.length === 1 ? "" : "s"} used more than once
                          {integrita.duplicateNumbers[0] && integrita.duplicateNumbers[0].cislo
                            ? " (" + integrita.duplicateNumbers.slice(0, 3).map((d) => d.cislo).join(", ") + ")"
                            : ""}
                          {" - "}Czech records require unique series; edit the invoice to renumber
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {mezeryCisel.gaps.length > 0 ? (
                    <div
                      className="app-list-item"
                      role="button"
                      tabIndex={0}
                      onClick={() => { window.location.hash = "#cash"; }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          window.location.hash = "#cash";
                        }
                      }}
                    >
                      <div className="app-list-main">
                        <span className="app-label">Invoice numbering gaps</span>
                        <span className="app-kpi-hint">
                          {mezeryCisel.gaps.map((g) => g.cislo + " " + g.reason).join(", ")}
                          {" - Czech records require continuous series"}
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {duplikatiKlientu.length > 0 ? (
                    <div className="app-list-item">
                      <div className="app-list-main">
                        <span className="app-label">Duplicate client candidates</span>
                        <span className="app-kpi-hint">
                          {duplikatiKlientu.length} possible
                          {duplikatiKlientu.length === 1 ? " duplicate" : " duplicates"}
                          {" - merge relinks all history onto one client"}
                        </span>
                        <div className="integrity-repairs">
                          {duplikatiKlientu.map((g) => (
                            <div key={g.ids.join("|")} className="integrity-repair-row">
                              <span className="app-kpi-hint">
                                {g.names.join(" / ") + " (" + g.reason + ")"}
                              </span>
                              <button
                                type="button"
                                className="record-action"
                                onClick={() => setMergePair(g)}
                              >
                                Merge
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                  {onboardingAudits.length > 0 ? (
                    <div
                      className="app-list-item"
                      role="button"
                      tabIndex={0}
                      onClick={() => { window.location.hash = "#clients"; }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          window.location.hash = "#clients";
                        }
                      }}
                    >
                      <div className="app-list-main">
                        <span className="app-label">Incomplete client records</span>
                        <span className="app-kpi-hint">
                          {onboardingAudits.slice(0, 3).map((a) => a.clientName + " missing " + a.missing.join("+")).join("; ")}
                          {onboardingAudits.length > 3 ? " +" + (onboardingAudits.length - 3) + " more" : ""}
                          {" - invoices require buyer identification"}
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {integrita.overpaid.length > 0 ? (
                    <div className="app-list-item">
                      <div className="app-list-main">
                        <span className="app-label">Overpaid invoices</span>
                        <span className="app-kpi-hint">
                          {integrita.overpaid.map((o) => (o.cislo || o.invoiceId) + " +" + money(o.excess, "CZK")).join(", ")}
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {integrita.paidBeforeIssued && integrita.paidBeforeIssued.length > 0 ? (
                    <div className="app-list-item">
                      <div className="app-list-main">
                        <span className="app-label">Paid before issued</span>
                        <span className="app-kpi-hint">
                          {integrita.paidBeforeIssued.map((o) => (o.cislo || o.invoiceId) + " paid " + o.zaplaceno + " before issued " + o.vystaveno).join(", ")}
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {pokrytiDokladu && pokrytiDokladu.missingCount > 0 ? (
                    <div
                      className="app-list-item"
                      role="button"
                      tabIndex={0}
                      onClick={() => { window.location.hash = "#cash"; }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          window.location.hash = "#cash";
                        }
                      }}
                    >
                      <div className="app-list-main">
                        <span className="app-label">
                          Receipt coverage: {pokrytiDokladu.coveragePct}% ({pokrytiDokladu.missingCount} missing
                          {pokrytiDokladu.criticalCount > 0 ? ", " + pokrytiDokladu.criticalCount + " critical over CZK 5,000" : ""})
                        </span>
                        <span className="app-kpi-hint">
                          Czech tax audit requires a receipt for every expense - attach missing receipts in Cash
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </Card>
            </section>
          ) : null}

          <section className="app-section" aria-labelledby="insights-aging-title">
            <div className="app-section-head">
              <h2 id="insights-aging-title">
                <Clock size={20} aria-hidden="true" /> Invoice Aging
              </h2>
              <button
                type="button"
                className="record-action"
                onClick={() => {
                  /* CSV pro uctarnu nebo collections: per-invoice detail s bucket
                     a dny po splatnosti. Serazeno od nejstarsich pohledavek. */
                  const csv = agingExportCSV(faktury, undefined, platby, klienti);
                  if (!csv) return;
                  downloadText(
                    csv,
                    "papayai-aging-" + new Date().toISOString().slice(0, 10) + ".csv",
                    "text/csv;charset=utf-8"
                  );
                }}
              >
                Export aging CSV
              </button>
              <span className="app-kpi-hint">
                {starnutiFaktur.unpaidCount > 0
                  ? money(starnutiFaktur.totalUnpaid) +
                    " open (" +
                    starnutiFaktur.overdueCount +
                    " overdue)"
                  : "All settled"}
              </span>
            </div>
            <Card>
              {starnutiFaktur.unpaidCount > 0 ? (
                <div className="form-stack">
                  {/* Souhrnny stacked bar: rozlozeni nezaplacenych pohledavek
                      podle stari. Cim starsi bucket, tim horizontne rizikovejsi
                      cashflow - cervena 60d+ je prakticky collections problem. */}
                  <div className="aging-summary">
                    <span className="aging-summary-text">
                      {starnutiFaktur.unpaidCount}{" "}
                      {starnutiFaktur.unpaidCount === 1 ? "invoice" : "invoices"} -{" "}
                      {money(starnutiFaktur.totalUnpaid)} outstanding
                    </span>
                    <div
                      className="aging-stacked-bar"
                      role="img"
                      aria-label={
                        "Aging distribution: " +
                        pasmaFaktur
                          .map(
                            (item) =>
                              item.label + " " + money(item.band.amount) + " (" + item.pct + "%)"
                          )
                          .join(", ")
                      }
                    >
                      {pasmaFaktur.map((item) =>
                        item.band.amount > 0 ? (
                          <div
                            key={item.key}
                            className="aging-stacked-segment"
                            style={{ width: item.pct + "%", background: item.color }}
                            title={
                              item.label + ": " + money(item.band.amount) + " (" + item.pct + "%)"
                            }
                          />
                        ) : null
                      )}
                    </div>
                    <div className="aging-legend">
                      {pasmaFaktur.map((item) => (
                        <span className="aging-legend-item" key={item.key}>
                          <span
                            className="aging-legend-dot"
                            style={{ background: item.color }}
                            aria-hidden="true"
                          />
                          {item.label} - {money(item.band.amount)} ({item.pct}%)
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="app-list">
                    {pasmaFaktur.map((item) => (
                      <div className="app-list-item" key={item.key}>
                        <div className="app-list-main">
                          <span className="app-label">{item.label}</span>
                          <span className="app-kpi-hint">
                            {item.band.count}{" "}
                            {item.band.count === 1 ? "invoice" : "invoices"} -{" "}
                            {money(item.band.amount)}
                          </span>
                          <div
                            className="progress-track"
                            role="progressbar"
                            aria-label={
                              item.label +
                              ": " +
                              item.band.count +
                              " invoices, " +
                              money(item.band.amount)
                            }
                            aria-valuenow={item.band.amount}
                            aria-valuemin={0}
                            aria-valuemax={Math.max(1, starnutiFaktur.totalUnpaid)}
                          >
                            <div
                              className="progress-fill"
                              style={{ width: item.pct + "%", background: item.color }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {starnutiFaktur.noDueDate.count > 0 ? (
                    <span className="app-kpi-hint">
                      {starnutiFaktur.noDueDate.count +
                        " open " +
                        (starnutiFaktur.noDueDate.count === 1 ? "invoice" : "invoices") +
                        " without due date (" +
                        money(starnutiFaktur.noDueDate.amount) +
                        ")"}
                    </span>
                  ) : null}
                </div>
              ) : (
                <EmptyState
                  title="No open invoices."
                  detail="All recorded invoices are paid."
                />
              )}
            </Card>
          </section>

          <section className="app-section" aria-labelledby="insights-deposit-recon-title">
            <div className="app-section-head">
              <h2 id="insights-deposit-recon-title">
                <AlertTriangle size={20} aria-hidden="true" /> Deposit reconciliation
              </h2>
              {depositAttention.length > 0 ? (
                <span className="app-kpi-hint kpi-warning">
                  {depositAttention.length} job{depositAttention.length === 1 ? "" : "s"} need attention
                </span>
              ) : null}
            </div>
            {depositRecon.length === 0 ? (
              <EmptyState title="No deposits recorded." detail="Jobs with deposit invoices appear here once you issue them." />
            ) : (
              <div className="app-list" aria-label="Deposit reconciliation rows">
                {depositRecon.map((row) => (
                  <div key={row.jobId} className="app-list-item record-item">
                    <div className="app-list-main record-row">
                      <span className="record-row__name">{row.nazev}</span>
                      <span className="app-kpi-hint">
                        deposits paid {money(row.depositsPaid, "CZK")}
                        {row.depositsUnpaid > 0 ? " · unpaid " + money(row.depositsUnpaid, "CZK") : ""}
                        {" · finals " + row.finalCount + " (" + money(row.finalsPaid, "CZK") + " paid)"}
                      </span>
                    </div>
                    {row.needsFinalInvoice ? (
                      <span className="app-kpi-hint kpi-warning" role="alert">
                        Deposit paid but no final invoice - issue it before the work fades from memory
                      </span>
                    ) : row.unreconciled > 0 ? (
                      <span className="app-kpi-hint">
                        {money(row.unreconciled, "CZK")} still unreconciled
                      </span>
                    ) : (
                      <span className="app-kpi-hint kpi-success">Reconciled</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="app-section" aria-labelledby="insights-yearly-title">
            <div className="app-section-head">
              <h2 id="insights-yearly-title">
                <BarChart3 size={20} aria-hidden="true" /> Yearly Revenue by Client
              </h2>
              <span className="app-kpi-hint">
                Concentration risk: watch any client over 50%
              </span>
            </div>
            {rocniKlienti.length === 0 ? (
              <EmptyState title="No income recorded this year." detail="Yearly summary appears after the first payment." />
            ) : (
              <div className="app-list">
                {rocniKlienti.map((row) => {
                  const nazevKlienta = row.klient
                    ? (() => {
                        const c = (klienti || []).find((k) => k && String(k.id) === String(row.klient));
                        return c ? c.jmeno || c.name || "Unnamed client" : row.klient;
                      })()
                    : "(no client linked)";
                  return (
                    <div className="app-list-item record-item" key={row.klient || "none"}>
                      <div className="record-row record-row--embedded">
                        <span className="app-list-main record-row__grid record-row__grid--invoice">
                          <span className="record-row__name">{nazevKlienta}</span>
                          <span className="app-kpi-hint">{row.paymentCount} payment{row.paymentCount === 1 ? "" : "s"}</span>
                          <span className="app-list-value record-row__price record-row--end">{money(row.paidCzk)}</span>
                        </span>
                        <div className={"expense-row__fill" + (row.share > 50 ? " expense-row__fill--velocity" : "")}
                          style={{ width: Math.max(2, Math.min(100, row.share)) + "%" }} aria-hidden="true" />
                        <span className="app-kpi-hint expense-row__share">{row.share}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {maData ? (
            <section className="app-section" aria-labelledby="insights-breakdown-title">
              <div className="app-section-head">
                <h2 id="insights-breakdown-title">
                  <BarChart3 size={20} aria-hidden="true" /> Breakdown
                </h2>
              </div>
              <div className="app-card">
                {rozdeleni.celkem > 0 ? (
                  <div className="app-list">
                    {rozdeleni.rady.map((r) => (
                      <div className="app-list-item" key={r.label}>
                        <div className="app-list-main">
                          <span className="app-label">{r.label}</span>
                          <span className="app-kpi-hint">
                            {r.pocet} ({r.procent}%)
                          </span>
                          <div
                            className="progress-track"
                            role="progressbar"
                            aria-label={r.label + ": " + r.pocet + " of " + rozdeleni.celkem + " jobs"}
                            aria-valuenow={r.pocet}
                            aria-valuemin={0}
                            aria-valuemax={rozdeleni.celkem}
                          >
                            <div className="progress-fill" style={{ width: r.procent + "%" }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No jobs to break down."  detail="Create a job first - profitability and hour breakdowns appear per job." />
                )}
                {rozdeleni.pozde > 0 ? (
                  <span className="app-kpi-hint">
                    {rozdeleni.pozde} handed over or later
                  </span>
                ) : null}
              </div>
            </section>
          ) : null}

      {reportOpen ? (
        <ExecutiveReportModal
          data={data}
          initialTaxMode={taxMode}
          onNotify={notify}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
      {mergePair ? (
        <MergeClientsDialog
          pair={mergePair}
          clients={seznam(data && data.clients)}
          collections={data || {}}
          onMerge={runClientMerge}
          onClose={() => setMergePair(null)}
        />
      ) : null}
    </div>
  );
}

/* Pocet vazeb citelne pro merge dialog: "2 jobs, 1 invoice". Genericky
   plural -y -> -ies, jinak +s. Bez vazeb se rekne explicitne, at je zrejme,
   ze merge klienta s nulou historii je bezpecny. */
function linkBreakdownText(counts) {
  const labels = {
    jobs: "job",
    invoices: "invoice",
    payments: "payment",
    activities: "activity",
    contacts: "contact",
    promises: "promise",
    contracts: "contract",
    proposals: "proposal",
    leads: "lead",
    notes: "note",
    deadlines: "deadline",
    subscriptions: "subscription",
  };
  const parts = [];
  for (const [col, n] of Object.entries((counts && counts.byCollection) || {})) {
    const base = labels[col] || col.replace(/s$/, "");
    const plural = n === 1 ? base : base.endsWith("y") ? base.slice(0, -1) + "ies" : base + "s";
    parts.push(n + " " + plural);
  }
  return parts.length > 0 ? parts.join(", ") : "no linked records";
}

/* Merge duplicitnich klientu - potvrzovaci dialog. Uzivatel vybere, ktery
   klient zustava (keep), druhy se tombstone smaze a vsechny jeho vazby
   (zakazky, faktury, platby, aktivity, kontakty) se prelinkuji na keep.
   Vychozi keep je klient s vice vazbami - min zaznamu se prelinkovava.
   Prazdna pole keep se doplni z drop (ico/dic/web...), viz mergeClients. */
function MergeClientsDialog({ pair, clients, collections, onMerge, onClose }) {
  const groupName = useId();
  const idA = pair && pair.ids ? pair.ids[0] : null;
  const idB = pair && pair.ids ? pair.ids[1] : null;
  const clientA = clients.find((c) => c && !c.smazano && String(c.id) === String(idA)) || null;
  const clientB = clients.find((c) => c && !c.smazano && String(c.id) === String(idB)) || null;
  const countsA = useMemo(() => clientLinkCounts(idA, collections), [idA, collections]);
  const countsB = useMemo(() => clientLinkCounts(idB, collections), [idB, collections]);
  const [keepId, setKeepId] = useState(() => (countsA.total >= countsB.total ? idA : idB));
  /* Zivy nahled planu: presny pocet prelinkovanych zaznamu pro potvrzovaci
     text. Cista funkce nad malymi daty, prepocet pri zmene vyberu je levny. */
  const dropId = String(keepId) === String(idA) ? idB : idA;
  const plan = useMemo(
    () => (clientA && clientB ? mergeClients(keepId, dropId, collections) : null),
    [keepId, dropId, collections, clientA, clientB]
  );

  if (!clientA || !clientB) {
    return (
      <Dialog open onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="merge-clients-title">
        <DialogTitle id="merge-clients-title">Merge clients</DialogTitle>
        <DialogContent>
          <p className="app-kpi-hint">One of the clients no longer exists - the list has been refreshed.</p>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  const jmenoA = clientA.jmeno || clientA.name || "Unnamed client";
  const jmenoB = clientB.jmeno || clientB.name || "Unnamed client";
  const keepName = String(keepId) === String(idA) ? jmenoA : jmenoB;
  const dropName = String(keepId) === String(idA) ? jmenoB : jmenoA;
  const relinked = plan ? plan.relinkedCount : 0;

  const row = (client, id, name, counts) => {
    const active = String(keepId) === String(id);
    return (
      <label className={"merge-pick__row" + (active ? " is-active" : "")}>
        <input
          type="radio"
          name={groupName}
          checked={active}
          onChange={() => setKeepId(id)}
        />
        <span className="merge-pick__main">
          <span className="app-label">{name}</span>
          <span className="app-kpi-hint">{linkBreakdownText(counts)}</span>
        </span>
        <span className={"app-kpi-hint merge-pick__fate" + (active ? "" : " is-drop")}>
          {active ? "kept" : "removed"}
        </span>
      </label>
    );
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="merge-clients-title">
      <DialogTitle id="merge-clients-title">Merge clients</DialogTitle>
      <DialogContent>
        <p className="app-kpi-hint">
          Pick the client to keep. All jobs, invoices, payments, activities and contacts of the
          removed client are relinked onto it; empty details (ICO, DIC, web) fill in from the
          removed client. This cannot be undone.
        </p>
        <div className="merge-pick" role="radiogroup" aria-label="Client to keep">
          {row(clientA, idA, jmenoA, countsA)}
          {row(clientB, idB, jmenoB, countsB)}
        </div>
        <p className="app-kpi-hint">
          {relinked === 0
            ? dropName + " has no linked records - only its details are merged into " + keepName + "."
            : relinked +
              (relinked === 1 ? " record" : " records") +
              " will be relinked to " +
              keepName +
              " and " +
              dropName +
              " will be removed."}
        </p>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => onMerge(keepId, dropId)}>
          Merge clients
        </Button>
      </DialogActions>
    </Dialog>
  );
}
