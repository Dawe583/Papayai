/* D87/D96 - Insights/Trends obrazovka inspirovana Apple a Whoop/Fomo. Vsechna cisla
   vychazeji vyhradne ze store.data, zadna vymyslena hodnota. UI anglicky,
   komentare cesky bez diakritiky, v souboru jsou jen ASCII znaky. */
import { useEffect, useMemo, useState } from "react";
import { Button } from "@mui/material";
import { AlertTriangle, BarChart3, Clock, Compass, FileText, Landmark, TrendingUp } from "lucide-react";
import { useStore } from "../data/store";
import { vendorSpendAnalysis } from "../data/vendorIntel.js";
import { mrrAnalysis } from "../data/mrr.js";
import { scopedStorage } from "../data/storageScope";
import { deriveMetrics } from "../data/metrics";
import { cisloFaze } from "../data/financeCore";
import { TAX_RESERVE_MODES, agingReportRows, cashConversionCycle, clientAgingAcceleration, financialIntegrityReport, clientsVelocityRanking, clientConcentrationRisk, clientYearlySummary, expenseBreakdown, expenseRatioComparison, invoiceAging, seasonalIncomeAnalysis, currencyExposureAnalysis, taxReserveSummary, duplicateClientCandidates, clientOnboardingAudit } from "../data/finance";
import { toCSV, downloadText } from "../data/export";
import { numberingGaps } from "../data/invoiceNumbering";
import { deductibleAnnualReport } from "../data/deductibleReport";
import { clientMargins, deductibleExpenseSummary } from "../data/costMargins";
import { DEFAULT_BUDGETS, budgetStatus } from "../data/budgets";
import { flatTaxSummary } from "../data/flatTax";
import { flatVsActualComparison } from "../data/flatVsActual";
import { insuranceAdvanceEstimate } from "../data/socialHealth";
import { amountInCzk } from "../data/invoiceCurrency";
import { jobsRoiSummary } from "../data/timeRoi";
import { phaseProfitAnalysis } from "../data/phaseProfit";
import { vatQuarterlySummary, vatRegistrationWatch, vatThresholdProjection } from "../data/vatSummary";
import { khExportRows, khExportCsv } from "../data/khExport";
import { buildKhXml } from "../data/khXml";
import { taxBundleContents } from "../data/taxBundle";
import { readCompanyProfile } from "../data/companyProfile";
import { receiptCoverageAudit } from "../data/receiptCoverage";
import { listAllAttachments } from "../data/vault";
import { money } from "../data/format";
import { localDate } from "../data/records";
import Card from "../components/Card";
import Gauge from "../components/Gauge";
import RunwaySimulator from "../components/RunwaySimulator";
import Segmented from "../components/Segmented";
import Sparkline from "../components/Sparkline";
import EmptyState from "../components/EmptyState";
import ExecutiveReportModal from "../components/ExecutiveReportModal";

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

const AGING_EXPORT_COLUMNS = [
  ["cislo", "Invoice number"],
  ["klient", "Client"],
  ["vystaveno", "Issued"],
  ["splatnost", "Due date"],
  ["castkaCzk", "Amount CZK"],
  ["mena", "Currency"],
  ["daysOverdue", "Days overdue"],
  ["bucket", "Bucket"],
];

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
  const { data, notify } = useStore();
  const [taxMode, setTaxMode] = useState(() => nactenyDanovyRezim(userId));
  const [reportOpen, setReportOpen] = useState(false);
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
  const faktury = aktivni(data && data.invoices);
  const klienti = aktivni(data && data.clients);

  const zustatky = denniZustatek(platby);
  const noveJobs = denniNoveJobs(jobs);
  const noveCelkem = noveJobs.reduce((s, n) => s + n, 0);
  const rozdeleni = fazoveRozdeleni(jobs);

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
    () => clientYearlySummary(platby, new Date().getFullYear(), jobs).slice(0, 5),
    [platby]
  );
  /* Rozpad nakladu podle kategorii za aktualni rok: freelancer vidi na prvni
     pohled, jestli zere infra nebo software, a muze kategorizaci dodelat. */
  const rozpadNakladu = useMemo(() => expenseBreakdown(platby), [platby]);
  /* Pausalni vs skutecne vydaje: porovnani metod pro OSVC. Ratio 0.6 = volna
     zivnost; freelancer vidi, jestli se mu pausal vyplati, nebo jestli ma
     vest skutecnou evidenci vydaju. */
  const porovnaniVydaju = useMemo(
    () => expenseRatioComparison(platby, { year: localDate().slice(0, 4), ratio: 0.6 }),
    [platby]
  );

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
  const rocniUznatelnost = useMemo(
    () => deductibleAnnualReport(platby, { year: Number(localDate().slice(0, 4)) }),
    [platby]
  );
  const rozpocty = useMemo(() => {
    const mesic = localDate().slice(0, 7);
    const mesicni = platby.filter((p) => datum(p).slice(0, 7) === mesic);
    return budgetStatus(mesicni, { budgets: DEFAULT_BUDGETS, today: new Date() });
  }, [platby]);
  /* Vlna 11: orientacni zalohy OSSZ/VZP z rocneho zisku (prijmy minus vydaje
     aktualniho roku, konverze pres amountInCzk v podepsanaCastka). */
  const zalohyPojisteni = useMemo(() => {
    const rok = localDate().slice(0, 4);
    let profit = 0;
    for (const p of platby) {
      if (datum(p).slice(0, 4) !== rok) continue;
      profit += podepsanaCastka(p);
    }
    return insuranceAdvanceEstimate(profit, { year: Number(rok) });
  }, [platby]);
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

  /* D110: kvartalni DPH souhrn pro platce DPH - zaklad a vystupni DPH
     z income plateb aktualniho kvartalu. */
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

  /* Vlna 21: projekce, kdy rolling obrat prekroci 2M limit pri soucasnem
     tempu (3m pace, fallback 12m prumer). */
  const vatProjection = useMemo(
    () => vatThresholdProjection(faktury, platby, { today: localDate() }),
    [faktury, platby]
  );

  const pasmaFaktur = useMemo(() => {
    const base = starnutiFaktur.totalUnpaid;
    const rows = [
      { key: "current", label: "Current", band: starnutiFaktur.current, color: "var(--accent)" },
      { key: "d1_30", label: "1-30d overdue", band: starnutiFaktur.d1_30, color: "var(--warning)" },
      { key: "d31_60", label: "31-60d overdue", band: starnutiFaktur.d31_60, color: "#f97316" },
      { key: "d60plus", label: "60d+ overdue", band: starnutiFaktur.d60plus, color: "var(--danger)" },
    ];
    return rows.map((row) => ({
      ...row,
      pct: base > 0 ? Math.round((row.band.amount / base) * 100) : 0,
    }));
  }, [starnutiFaktur]);

  const vybratDanovyRezim = (nextMode) => {
    setTaxMode(nextMode);
    try {
      scopedStorage(localStorage, userId).setItem(TAX_MODE_KEY, nextMode);
    } catch {
      /* soukromy rezim - volba zustava jen v pameti */
    }
  };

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
      <section className="app-section" style={{ marginTop: 0 }} aria-label="Insights actions">
        <div className="form-actions-bar" style={{ justifyContent: "flex-end" }}>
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
            detail="Add payments, invoices, or jobs to populate live trends, or explore the 12-Month Runway Simulator and tax bands below."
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
                      style={{
                        marginRight: "0.75em",
                        color:
                          v.status === "over"
                            ? "var(--danger)"
                            : v.status === "warning"
                              ? "var(--warning)"
                              : undefined,
                        fontWeight: v.status === "over" ? 600 : undefined,
                      }}
                    >
                      {cat} {v.utilization}%{v.status === "over" ? " (over)" : ""}
                    </span>
                  ))}
                {" - default limits, custom budgets in settings later"}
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
                  className="expense-row"
                  style={{ borderTop: "1px solid var(--border, rgba(0,0,0,.08))", paddingTop: 8, marginTop: 4 }}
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
            <span className="app-kpi-hint" style={{ display: "block", marginBottom: 8 }}>
              Risk level:{" "}
              <strong
                style={{
                  color:
                    koncentrace.riskLevel === "critical"
                      ? "var(--danger)"
                      : koncentrace.riskLevel === "high"
                        ? "var(--warning)"
                        : koncentrace.riskLevel === "medium"
                          ? "#f97316"
                          : "var(--accent)",
                }}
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
                  <span className="app-kpi-hint" style={{ display: "block", marginBottom: 8 }}>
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
            <span className="app-kpi-hint" style={{ display: "block", marginBottom: 8 }}>
              Risk level:{" "}
              <strong
                style={{
                  color:
                    kurzoveExposure.riskLevel === "high"
                      ? "var(--warning)"
                      : kurzoveExposure.riskLevel === "medium"
                        ? "#f97316"
                        : "var(--accent)",
                }}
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
              <span className="app-kpi-hint" role="alert" style={{ color: "var(--warning)" }}>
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
                      background: row.margin < 0 ? "var(--danger, #f45a3a)" : "var(--accent-lime, #9be15d)",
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

          <section className="app-section" aria-labelledby="insights-tax-title">
            <div className="app-section-head">
              <h2 id="insights-tax-title">
                <Landmark size={20} aria-hidden="true" /> Tax Reserve & Spendable Cash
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
                      <span className="app-kpi-hint" role="alert" style={{ color: "var(--warning)" }}>
                        {"Selected band " + pausalni.selectedBand + " but income already requires band " + pausalni.requiredBand + " - check your registration."}
                      </span>
                    )}
                    {pausalni.overLimit && (
                      <span className="app-kpi-hint" role="alert" style={{ color: "var(--danger)" }}>
                        Income over 2M CZK - flat tax regime is not available this year.
                      </span>
                    )}
                    {pausalniPorovnani && pausalniPorovnani.flatAnnualCzk !== null && (
                      <div className="form-stats" aria-label="Flat tax versus standard taxation comparison" style={{ marginTop: "var(--space-2, 8px)" }}>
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

          {porovnaniVydaju.income > 0 && (
            <section className="app-section" aria-labelledby="insights-expense-method-title">
              <div className="app-section-head">
                <h2 id="insights-expense-method-title">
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
                      className="form-stat__value"
                      style={{ color: porovnaniVydaju.taxDiff > 0 ? "var(--accent-cyan)" : "var(--text)" }}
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
            <section className="app-section" aria-labelledby="insights-annual-deductible-title" data-testid="annual-deductible-report">
              <div className="app-section-head">
                <h2 id="insights-annual-deductible-title">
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
                  <div className="app-list-item" style={{ fontWeight: 700 }}>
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
                        <span className="app-list-value" style={{ color: "var(--warning)" }}>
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
                        className="app-list-value"
                        style={{ color: row.delta !== null && row.delta < 0 ? "var(--warning)" : "var(--accent-cyan)" }}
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
                        className="app-list-value"
                        style={{ color: phase === phaseProfit.valueLeakPhase ? "var(--warning)" : "var(--accent-cyan)" }}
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

          <section className="app-section" aria-labelledby="insights-insurance-title" data-testid="insurance-advances">
            <div className="app-section-head">
              <h2 id="insights-insurance-title">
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
                  <span className="form-stat__value" style={{ color: "var(--warning)" }}>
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
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {integrita.duplicateNumbers.length > 0 ? (
                    <div className="app-list-item">
                      <div className="app-list-main">
                        <span className="app-label">Duplicate invoice numbers</span>
                        <span className="app-kpi-hint">
                          {integrita.duplicateNumbers.length} number
                          {integrita.duplicateNumbers.length === 1 ? "" : "s"} used more than once - Czech records require unique series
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
                        <span className="app-label">Duplicate client candidates</span>
                        <span className="app-kpi-hint">
                          {duplikatiKlientu.map((g) => g.names.join(" / ") + " (" + g.reason + ")").join("; ")}
                          {" - consider merging to keep CRM history clean"}
                        </span>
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
                  const rows = agingReportRows(faktury, undefined, platby);
                  if (!rows.length) return;
                  /* CSV pro uctarnu nebo collections: per-invoice detail s bucket
                     a dny po splatnosti. Serazeno od nejstarsich pohledavek. */
                  downloadText(
                    toCSV(rows, AGING_EXPORT_COLUMNS),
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

          <section className="app-section" aria-labelledby="insights-vat-title">
            <div className="app-section-head">
              <h2 id="insights-vat-title">
                <Landmark size={20} aria-hidden="true" /> VAT overview
              </h2>
              <button
                type="button"
                className="record-action"
                disabled={khExport.rows.length === 0}
                title="Podklad pro kontrolni hlaseni - ne hotove XML"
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
                title="Skeleton XML kontrolniho hlaseni - overit proti XSD financni spravy"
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
                title="Kvartalni danovy bundle: ISDOC XML faktur, KH CSV a income/expense CSV najednou"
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
              <span className="app-kpi-hint">
                Q{vatSouhrn.kvartal} {vatSouhrn.rok} · VAT payer estimate - verify with your accountant before filing
              </span>
            </div>
            <div className="app-list-item record-item" style={{ marginBottom: "var(--space-3, 12px)" }}>
              <div className="record-row record-row--embedded" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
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
                  <span className="app-kpi-hint" role="alert" style={{ color: "var(--danger)" }}>
                    Registration required - rolling 12m turnover exceeds CZK 2M. Register for VAT immediately.
                  </span>
                ) : vatWatch.status === "critical" ? (
                  <span className="app-kpi-hint" role="alert" style={{ color: "var(--danger)" }}>
                    {"Critical - " + vatWatch.percentUsed + "% of CZK 2M limit" +
                      (vatWatch.monthsToLimit !== null ? " - registration in ~" + Math.ceil(vatWatch.monthsToLimit) + " months at current pace" : "")}
                  </span>
                ) : vatWatch.status === "warning" ? (
                  <span className="app-kpi-hint" role="alert" style={{ color: "var(--warning)" }}>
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
            {vatSouhrn.paymentCount === 0 ? (
              <EmptyState title="No income this quarter." detail="VAT summary appears after the first payment in this quarter." />
            ) : (
              <div className="app-list">
                <div className="app-list-item record-item">
                  <div className="record-row record-row--embedded">
                    <span className="app-list-main record-row__grid record-row__grid--invoice">
                      <span className="record-row__name">Total Q{vatSouhrn.kvartal}</span>
                      <span className="app-kpi-hint">
                        {vatSouhrn.paymentCount} payment{vatSouhrn.paymentCount === 1 ? "" : "s"} · base {money(vatSouhrn.zaklad)}
                      </span>
                      <span className="app-list-value record-row__price record-row--end">{money(vatSouhrn.dph)}</span>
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
                  <EmptyState title="No jobs to break down." />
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
    </div>
  );
}
