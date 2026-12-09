/* D101 - Apple Bento Command Center Dashboard: Quick Command Bar, Unified Net Worth,
   6-Month SVG Cash Flow, Focus/Strain/Runway krouzky, urgentni terminy a Privacy Mode.
   UI anglicky, komentare cesky bez diakritiky, zadna zelena barva, pouze ASCII. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarClock,
  Hourglass,
  Check,
  LayoutGrid,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { buildDashboardActions } from "../data/dashboardActions";
import { weeklyDigest } from "../data/brief.js";
import { weeklyDigest as weeklyReviewDigest } from "../data/weeklyDigest.js";
import { MANUAL_CHECKABLE_MONTH_END_IDS, mergeMonthEndState, monthEndChecklist, monthEndStorageKey } from "../data/monthEnd.js";
import { onboardingProgress } from "../data/onboarding.js";
import { readCompanyProfile } from "../data/companyProfile.js";
import { buildFollowUpQueue } from "../data/growth";
import { money } from "../data/crypto";
import { invoiceAging, invoicesDueSoon , promisesDueSignal } from "../data/finance";
import {
  buildDemoDataset,
  resolveRecordRefs,
  collectDemoIds,
  countDemoRecords,
  DEMO_LOAD_WAVES,
} from "../data/demoData";
import { unbilledJobsQueue } from "../data/timeBilling";
import { localDate } from "../data/records";
import { fetchFiatRates } from "../data/fiat";
import { useCryptoRates, useMarkets } from "../data/marketHooks";
import { readHoldings } from "../data/portfolio";
import { accountStorageKey } from "../data/storageScope";
import { deriveMetrics } from "../data/metrics";
import {
  computeCashBalance,
  computeMonthlyCashSeries,
  computeUnifiedNetWorth,
} from "../data/networth";
import Gauge from "../components/Gauge";
import BigNumber from "../components/BigNumber";
import CryptoRow from "../components/CryptoRow";
import EmptyState from "../components/EmptyState";
import NetWorthCard from "../components/NetWorthCard";
import { activityFeed, noteStreak, heatDays } from "../data/streaks";
import CashFlowChart from "../components/CashFlowChart";

const BENTO_KEY = "papayai-bento-v1";

const BENTO_WIDGETS = [
  { key: "networth", label: "Unified Net Worth" },
  { key: "scores", label: "Focus, Strain & Runway" },
  { key: "cashflow", label: "6-Month Cash Flow" },
  { key: "kpi", label: "Workspace KPIs" },
  { key: "deadlines", label: "Action Queue" },
  { key: "crypto", label: "Crypto Tracker" },
  { key: "activity", label: "Recent Activity" },
  { key: "streak", label: "Work Streak" },
];

const DEFAULT_LAYOUT = {
  networth: true,
  scores: true,
  cashflow: true,
  kpi: true,
  deadlines: true,
  crypto: true,
  activity: true,
  streak: true,
};

function readBentoLayout() {
  try {
    const raw = localStorage.getItem(BENTO_KEY);
    if (!raw) return { ...DEFAULT_LAYOUT };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_LAYOUT };
    const next = { ...DEFAULT_LAYOUT };
    for (const w of BENTO_WIDGETS) {
      if (typeof parsed[w.key] === "boolean") next[w.key] = parsed[w.key];
    }
    return next;
  } catch {
    return { ...DEFAULT_LAYOUT };
  }
}

function writeBentoLayout(layout) {
  try {
    localStorage.setItem(BENTO_KEY, JSON.stringify(layout));
  } catch {
    /* private mode - jen pamet */
  }

}

/* Vlna 14 - rucni checkoff stav mesicni uzavierky: { itemId: { done, doneAt } },
   persistovano per mesic (klic obsahuje YYYY-MM, rollover je automaticky). */
function readMonthEndState(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out = {};
    for (const [itemId, entry] of Object.entries(parsed)) {
      if (entry && typeof entry === "object" && entry.done) {
        out[itemId] = { done: true, doneAt: String(entry.doneAt || "") };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeMonthEndState(key, state) {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    /* private mode - jen pamet */
  }
}
/* Onboarding dismiss persist klic (scoped podle userId pres accountStorageKey). */
const ONBOARDING_DISMISS_KEY = "papayai-onboarding-dismissed";

/* Kam navigovat pro vytvoreni zaznamu kazdeho kroku. */
const ONBOARDING_TARGETS = {
  client: { screen: "clients", hint: "Open Clients and add your first client" },
  "company-profile": { screen: "settings", hint: "Open Settings and fill in your company profile" },
  job: { screen: "jobs", hint: "Open Jobs and add your first job" },
  invoice: { screen: "cash", hint: "Open Cash and create your first invoice" },
  payment: { screen: "cash", hint: "Open Cash and record the payment" },
};

function readOnboardingDismissed(key) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}


function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

function den(hodnota) {
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

function dnes() {
  const n = new Date();
  const m = String(n.getMonth() + 1).padStart(2, "0");
  const d = String(n.getDate()).padStart(2, "0");
  return n.getFullYear() + "-" + m + "-" + d;
}

function mesicniSoucet(rady, pole) {
  const mesic = dnes().slice(0, 7);
  return seznam(rady).reduce((s, r) => {
    const datum = den(r && r[pole]);
    if (datum.slice(0, 7) !== mesic) return s;
    const castka = Number(r.castka != null ? r.castka : r.amount);
    /* 'Paid this month' je prijem - vydaje (zaporne castky) do nej nepatri,
       jinak karta ukazuje zaporne cislo nebo osamocenou pomlcku. */
    if (!Number.isFinite(castka) || castka <= 0) return s;
    return s + castka;
  }, 0);
}

function prvni(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function nedavnaAktivita(jobs, deadlines) {
  const polozky = [];
  for (const j of jobs) {
    const datum = den(j.termin);
    if (!datum) continue;
    const cas = Date.parse(datum);
    if (!Number.isFinite(cas)) continue;
    polozky.push({
      id: "job-" + String(j.id || datum),
      rawId: j.id,
      typ: "Job",
      titul: String(prvni(j, "nazev", "title", "name") || "Untitled job"),
      datum,
      cas,
    });
  }
  for (const u of deadlines) {
    /* Hotove terminy do cerstve aktivity nepatri - pusobi jako nevyresene
       ukoly. Uzivatel je vidi jako splnene v Tasks, ne v prehledu toho, co
       se deje dal. */
    if (!u || u.hotovo) continue;
    const datum = den(u.deadline || u.termin);
    if (!datum) continue;
    const cas = Date.parse(datum);
    if (!Number.isFinite(cas)) continue;
    polozky.push({
      id: "task-" + String(u.id || datum),
      rawId: u.id,
      typ: "Task",
      titul: String(prvni(u, "text", "nazev", "title", "ukol") || "Untitled task"),
      datum,
      cas,
    });
  }
  polozky.sort((a, b) => b.cas - a.cas);
  return polozky.slice(0, 5);
}

function seraditUrgentniTerminy(deadlines, today) {
  const otevrene = [];
  for (const u of deadlines) {
    if (!u || u.hotovo) continue;
    const due = den(u.deadline || u.termin);
    if (!due) continue;
    let status = "upcoming";
    let statusText = due;
    if (due < today) {
      status = "overdue";
      statusText = "Overdue";
    } else if (due === today) {
      status = "today";
      statusText = "Today";
    }
    otevrene.push({
      id: u.id,
      title: String(prvni(u, "text", "nazev", "title", "ukol") || "Untitled deadline"),
      due,
      status,
      statusText,
      priority: Number(u.priorita) || 99,
    });
  }
  otevrene.sort((a, b) => {
    if (a.due !== b.due) return a.due < b.due ? -1 : 1;
    return a.priority - b.priority;
  });
  return otevrene.slice(0, 5);
}

export default function Dashboard(props) {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <DashboardForUser
      key={userId === null ? "guest" : "user:" + userId}
      {...props}
      userId={userId}
    />
  );
}

function DashboardForUser({ onNavigate, onOpenSpotlight, userId }) {
  const { data, addRecords, removeRecord, notify } = useStore();
  const [layout, setLayout] = useState(readBentoLayout);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const customizeRef = useRef(null);

  const [holdings, setHoldings] = useState(() => readHoldings(userId));
  const [fiatUsdToCzk, setFiatUsdToCzk] = useState(null);

  const hasHoldings = holdings.length > 0;
  /* Kurzy BTC/ETH/SOL sdilene pres jediny poller (marketHooks.useCryptoRates).
     Drive vlastni interval duplikoval simple/price paralelne k useMarkets.
     Poller bezi jen kdyz ma smysl: crypto widget je viditelny, nebo uzivatel
     drzi portfolio a kurzy slouzi jako FX fallback (VerifySplit 2026-11-30). */
  const { rates, loading: ratesLoading, error: ratesError, refresh: refreshRates } =
    useCryptoRates(hasHoldings && layout.crypto);
  const ratesProblem = Boolean(ratesError);
  const { markets, loading: marketsLoading } = useMarkets(60000, hasHoldings);

  /* Demo data: jedno tlacitko v empty state naplni prazdny workspace
     realistickym datasetem (vsechny zaznamy data.demo=true). Vlnite vkladani,
     protoze store generuje vlastni id - symbolicke klice se mapuji na realna
     id z vysledku addRecords. Wipe maze PRESNE demo zaznamy, realna data se
     nedotkne. */
  const demoCount = countDemoRecords(data);
  const loadDemo = useCallback(() => {
    const ds = buildDemoDataset(localDate());
    const idMap = {};
    for (const wave of DEMO_LOAD_WAVES) {
      const rows = ds[wave.key] || [];
      if (rows.length === 0) continue;
      const fields = resolveRecordRefs(rows, wave, idMap);
      const created = addRecords(wave.collection, fields);
      rows.forEach((row, idx) => {
        if (created[idx] && created[idx].id) idMap[row.key] = created[idx].id;
      });
    }
    notify("Demo data loaded - explore the app, then remove them anytime from Dashboard.", "success");
  }, [addRecords, notify]);
  const wipeDemo = useCallback(() => {
    /* Vsechny kolekce ve workspace - hardcoded seznam zustal pozadu (deadlines,
       promises, activities, leads, proposals chybely), takze wipe nechal demo
       residue a banner zustal navzdy ve stavu "Remove demo data". Odvozeno z
       aktualnich dat: future-proof pro nove kolekce. */
    const collections = Object.keys(data || {}).filter((key) => Array.isArray(data[key]));
    const ids = collectDemoIds(data, collections);
    let removed = 0;
    for (const col of collections) {
      for (const id of ids[col] || []) {
        if (removeRecord(col, id, { silent: true })) removed += 1;
      }
    }
    notify(removed > 0 ? "Demo data removed (" + removed + " records)." : "No demo data found.", removed > 0 ? "success" : "info");
  }, [data, removeRecord, notify]);

  const navigate = useCallback(
    (screen, intent = null) => {
      if (typeof onNavigate === "function") {
        onNavigate(screen, intent);
        return;
      }
      window.location.hash = "#" + screen;
    },
    [onNavigate]
  );

  const openSpotlight = useCallback(() => {
    if (typeof onOpenSpotlight === "function") {
      onOpenSpotlight();
      return;
    }
    navigate("search");
  }, [onOpenSpotlight, navigate]);

  /* Sync drzeb portfolia pri zmene v jinem tabu. */
  useEffect(() => {
    const onStorage = (event) => {
      if (!event || event.key === accountStorageKey("papayai-portfolio-v1", userId)) {
        setHoldings(readHoldings(userId));
      }
      if (!event || event.key === BENTO_KEY) {
        setLayout(readBentoLayout());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userId]);

  /* Zavreni Customize popoveru pres Escape nebo klik mimo nej. */
  useEffect(() => {
    if (!customizeOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setCustomizeOpen(false);
    };
    const onPointer = (event) => {
      if (customizeRef.current && !customizeRef.current.contains(event.target)) {
        setCustomizeOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [customizeOpen]);


  /* Nacteni FX kurzu USD->CZK pouze pokud uzivatel drzi krypto portfolio. */
  useEffect(() => {
    if (!hasHoldings) return undefined;
    let alive = true;
    fetchFiatRates()
      .then((res) => {
        if (alive && res && res.rates && Number.isFinite(res.rates.CZK)) {
          setFiatUsdToCzk(res.rates.CZK);
        }
      })
      .catch(() => {
        /* Fallback na implikovany kurz BTC czk/usd resi useMemo nize. */
      });
    return () => {
      alive = false;
    };
  }, [hasHoldings]);

  const toggleWidget = (key) => {
    setLayout((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      writeBentoLayout(next);
      return next;
    });
  };

  const resetLayout = () => {
    const next = { ...DEFAULT_LAYOUT };
    setLayout(next);
    writeBentoLayout(next);
  };

  const jobs = aktivni(data && data.jobs);
  const invoices = aktivni(data && data.invoices);
  const payments = aktivni(data && data.payments);

  /* Aging nezaplacenych faktur pro KPI kartu: overdue castka a pocet primo
     na dashboardu - freelancer vidi pohledavky po splatnosti bez kliku
     do Insights. Bezna splatnost (current) se nezobrazuje - neni akcni. */
  const fakturyAging = useMemo(
    () => invoiceAging(invoices, undefined, payments),
    [invoices, payments]
  );
  /* Unbilled time KPI: leakovany revenue - tracked cas cekajici na fakturaci.
     Freelancer zapomina fakturovat sessions; soucet hodin a castky na prvni
     pohled. Bez rate se ukazou jen hodiny. */
  const unbilledSouhrn = useMemo(() => {
    const queue = unbilledJobsQueue(data && data.jobs);
    let minutes = 0;
    let amount = 0;
    let bezRate = false;
    for (const item of queue) {
      minutes += item.minutes || 0;
      if (item.amount === null) bezRate = true;
      else amount += item.amount;
    }
    return {
      jobCount: queue.length,
      hours: Math.round((minutes / 60) * 10) / 10,
      amount,
      bezRate,
    };
  }, [data]);
  const clients = aktivni(data && data.clients);
  const clientNameMap = useMemo(() => {
    const map = new Map();
    for (const c of aktivni(data && data.clients)) {
      if (c.id == null) continue;
      const name = String(prvni(c, "jmeno", "name") || (c.data && prvni(c.data, "jmeno", "name")) || "").trim();
      if (name) map.set(String(c.id), name);
    }
    return map;
  }, [data && data.clients]);
  const clientNameById = (id) => (id == null || id === "" ? "" : clientNameMap.get(String(id)) || "");
  /* Due soon: nezaplacene faktury se splatnosti v pristim tydnu. Alert
     nad KPI radek - freelancer vidi na prvni pohled, co brzy prijde. */
  const dueSoon = useMemo(
    () => invoicesDueSoon(invoices, clients, { horizonDays: 7 }),
    [invoices, clients]
  );
  const promises = aktivni(data && data.promises);
  const promiseSignal = useMemo(
    () => promisesDueSignal(promises, { horizonDays: 7 }),
    [promises]
  );
  const deadlines = aktivni(data && data.deadlines);

  /* Onboarding checklist: persistovany dismiss podle userId, guest = "::guest". */
  const onboardingKey = useMemo(
    () => accountStorageKey(ONBOARDING_DISMISS_KEY, userId),
    [userId]
  );
  const [onboardingDismissed, setOnboardingDismissed] = useState(() =>
    readOnboardingDismissed(onboardingKey)
  );
  useEffect(() => {
    setOnboardingDismissed(readOnboardingDismissed(onboardingKey));
  }, [onboardingKey]);
  const dismissOnboarding = useCallback(() => {
    try {
      localStorage.setItem(onboardingKey, "1");
    } catch {
      /* private mode - jen pamet */
    }
    setOnboardingDismissed(true);
  }, [onboardingKey]);
  /* Prubeh onboarding checklistu z workspace dat. */
  const onboarding = useMemo(
    /* Vlna 30 R5#8: profil se cte z localStorage per userId; zmena v Settings
       se projevi pri opusteni a navratu na Dashboard (view se remountuje). */
    () => onboardingProgress(data, { dismissed: onboardingDismissed, profile: readCompanyProfile(undefined, userId) }),
    [data, onboardingDismissed, userId]
  );
  /* Kde uzivatel vytvori dany zaznam: hint navigace pro next step. */
  const onboardingTarget = useMemo(() => {
    if (!onboarding.nextStep) return null;
    return ONBOARDING_TARGETS[onboarding.nextStep.id] || null;
  }, [onboarding]);
  const today = dnes();
  /* Aktivni zakazka = jeste nedoplacena (faze < 6), stejne jako v Jobs.jsx a sidebaru. */
  const aktivniZakazky = jobs.filter((z) => {
    const faze = Number(z.faze);
    return !Number.isFinite(faze) || (faze >= 0 && faze < 6);
  });
  const dnesniZakazky = aktivniZakazky.filter((z) => den(z.termin) === today).length;

  /* "Zaplaceno tento mesic" = platby + zaplacene faktury BEZ navazane platby.
     Faktura oznacena za zaplacenou typicky vytvari payment zaznam se stejnou
     castkou i datem - secist oboje znamena dvojite zapocitani (issue #58). */
  const fakturySPlatbou = new Set();
  for (const p of payments) {
    if (p && p.data && p.data.faktura) fakturySPlatbou.add("id:" + String(p.data.faktura));
    if (p && p.cislo) fakturySPlatbou.add("cislo:" + String(p.cislo));
    /* Bankovni import linkuje platbu pres importReference=cislo faktury
       (bankReconciliation.js), bez nej by se dvojpoctla i tato vetev. */
    if (p && p.data && p.data.importReference) {
      fakturySPlatbou.add("cislo:" + String(p.data.importReference));
    }
  }
  const fakturyBezPlatby = invoices.filter(
    (inv) =>
      inv &&
      !fakturySPlatbou.has("id:" + String(inv.id || "")) &&
      !(inv.cislo && fakturySPlatbou.has("cislo:" + String(inv.cislo)))
  );
  const platby = payments.concat(fakturyBezPlatby);
  const zaplacenoMesic = mesicniSoucet(platby, "zaplaceno");
  const noviKlienti = clients.filter(
    (k) => den(prvni(k, "prvni", "created_at")).slice(0, 7) === today.slice(0, 7)
  ).length;

  const otevreneTerminy = deadlines.filter((u) => !u.hotovo && den(u.deadline || u.termin));
  const pozdniTerminy = otevreneTerminy.filter((u) => den(u.deadline || u.termin) < today).length;
  const urgentniTerminy = useMemo(
    () => seraditUrgentniTerminy(deadlines, today),
    [deadlines, today]
  );
  const growthFollowUps = useMemo(
    () => buildFollowUpQueue(seznam(data && data.leads), seznam(data && data.proposals), today),
    [data, today]
  );
  const dashboardActions = useMemo(
    () => buildDashboardActions(urgentniTerminy, growthFollowUps),
    [urgentniTerminy, growthFollowUps]
  );

  /* Tydenni digest poslednich 7 dni: platby a terminy z workspace dat. */
  const weekDigest = useMemo(() => weeklyDigest(data, { today }), [data, today]);
  /* Weekly review digest: pondelni sumar minuleho tydne - income, hodiny,
     overdue, nadchazejici terminy a winback v jednom prehledu. */
  const weekReview = useMemo(() => weeklyReviewDigest(data, { today }), [data, today]);

  /* Mesicni uzavierka: zpevnene kontrolni kroky na konci mesice, prekryte
     rucne odskrtnutymi kroky (persist per mesic, scoped podle userId). */
  const monthEndKey = useMemo(
    () => accountStorageKey(monthEndStorageKey(today), userId),
    [today, userId]
  );
  const [monthEndManual, setMonthEndManual] = useState(() => readMonthEndState(monthEndKey));
  useEffect(() => {
    setMonthEndManual(readMonthEndState(monthEndKey));
  }, [monthEndKey]);
  const toggleMonthEndItem = useCallback(
    (itemId) => {
      setMonthEndManual((prev) => {
        const next = { ...(prev || {}) };
        if (next[itemId] && next[itemId].done) {
          delete next[itemId];
        } else {
          next[itemId] = { done: true, doneAt: new Date().toISOString() };
        }
        writeMonthEndState(monthEndKey, next);
        return next;
      });
    },
    [monthEndKey]
  );
  const monthEnd = useMemo(
    () => mergeMonthEndState(monthEndChecklist(data, { today }), monthEndManual),
    [data, today, monthEndManual]
  );

  const metriky = useMemo(() => deriveMetrics(data), [data]);
  const aktivita = useMemo(() => nedavnaAktivita(jobs, deadlines), [jobs, deadlines]);
  /* Streak z vlastni aktivity: poznamky + focus sessions. Zadne importovane
     zaznamy - feed sklada jen uzivatelem zadane udalosti (activityFeed). */
  const streakData = useMemo(() => {
    const feed = activityFeed(data && data.notes, jobs);
    return { streak: noteStreak(feed), days: heatDays(feed, 28) };
  }, [data, jobs]);

  /* Implikovany kurz z BTC czk/usd jako zaloha kdyz Frankfurter API neni dostupne. */
  const effectiveUsdToCzk = useMemo(() => {
    if (Number.isFinite(fiatUsdToCzk) && fiatUsdToCzk > 0) return fiatUsdToCzk;
    if (Array.isArray(rates)) {
      const btc = rates.find(
        (c) => c && c.id === "bitcoin" && Number.isFinite(c.czk) && Number.isFinite(c.usd) && c.usd > 0
      );
      if (btc) return btc.czk / btc.usd;
    }
    return null;
  }, [fiatUsdToCzk, rates]);

  const mergedMarketCoins = useMemo(() => {
    const list = [];
    if (Array.isArray(rates)) list.push(...rates);
    if (Array.isArray(markets)) list.push(...markets);
    return list;
  }, [rates, markets]);

  const cashBalance = useMemo(() => computeCashBalance(payments), [payments]);

  const netWorth = useMemo(
    () =>
      computeUnifiedNetWorth({
        cashBalance,
        invoices,
        payments,
        portfolioHoldings: holdings,
        marketCoins: mergedMarketCoins,
        usdToCzk: effectiveUsdToCzk,
      }),
    [cashBalance, invoices, payments, holdings, mergedMarketCoins, effectiveUsdToCzk]
  );

  const cashSeries = useMemo(() => computeMonthlyCashSeries(payments, 6), [payments]);

  const celkemZaznamu =
    jobs.length +
    invoices.length +
    payments.length +
    clients.length +
    promises.length +
    deadlines.length;
  const prazdno = celkemZaznamu === 0;

  const visibleCount = BENTO_WIDGETS.filter((w) => layout[w.key]).length;

  return (
    <div className="bento-dashboard">
      {/* Rychly prikazovy panel Apple Pill tlacitek + Customize Layout */}
      <div className="cmd-bar-wrap">
        <div className="cmd-bar" role="toolbar" aria-label="Quick commands">
          <button
            type="button"
            className="cmd-pill cmd-pill--primary"
            onClick={() => navigate("jobs", { type: "newJob" })}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Job</span>
          </button>
          <button
            type="button"
            className="cmd-pill"
            onClick={() => navigate("cash", { type: "newInvoice" })}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Invoice</span>
          </button>
          <button
            type="button"
            className="cmd-pill"
            onClick={() => navigate("tasks", { type: "newTask" })}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Task</span>
          </button>
          <button
            type="button"
            className="cmd-pill"
            onClick={openSpotlight}
          >
            <Search size={15} aria-hidden="true" />
            <span>Spotlight</span>
            <kbd className="cmd-pill__kbd" aria-hidden="true">
              &#8984;K
            </kbd>
          </button>

          <div className="cmd-bar__spacer" />

          <div className="bento-customize-anchor" ref={customizeRef}>
            <button
              type="button"
              className={"cmd-pill" + (customizeOpen ? " is-active" : "")}
              aria-expanded={customizeOpen}
              aria-controls="bento-customize-panel"
              onClick={() => setCustomizeOpen((prev) => !prev)}
            >
              <LayoutGrid size={15} aria-hidden="true" />
              <span>Customize Layout</span>
            </button>

            {customizeOpen ? (
              <div
                id="bento-customize-panel"
                className="bento-popover"
                role="dialog"
                aria-label="Customize dashboard layout"
              >
                <div className="bento-popover__head">
                  <strong>Dashboard cards</strong>
                  <button
                    type="button"
                    className="bento-popover__reset"
                    onClick={resetLayout}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>
                <div className="bento-popover__list">
                  {BENTO_WIDGETS.map((w) => {
                    const on = Boolean(layout[w.key]);
                    return (
                      <button
                        key={w.key}
                        type="button"
                        role="switch"
                        aria-checked={on}
                        className={"bento-toggle-row" + (on ? " is-on" : "")}
                        onClick={() => toggleWidget(w.key)}
                      >
                        <span>{w.label}</span>
                        <span className="bento-toggle-row__check" aria-hidden="true">
                          {on ? <Check size={14} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {demoCount > 0 ? (
        <section className="app-section">
          <div className="demo-banner" role="status">
            <span className="demo-banner__dot" aria-hidden="true" />
            <span className="demo-banner__text">
              Demo data active in this workspace - charts and views show sample records.
            </span>
            <button type="button" className="demo-banner__btn" onClick={wipeDemo}>
              Remove demo data
            </button>
          </div>
        </section>
      ) : null}

      {prazdno ? (
        <section className="app-section bento-empty-banner">
          <div className="app-empty app-empty--cta">
            <span className="app-empty-badge" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <h2 className="app-empty-title">Start your local workspace</h2>
            <p className="app-empty-detail">
              Add your first client job, deadline, or payment right in this browser. Records stay saved locally and can sync anytime in Settings.
            </p>
            <div className="app-empty-actions">
              <button
                type="button"
                className="app-cta-btn app-cta-btn--primary"
                onClick={() => navigate("jobs", { type: "newJob" })}
              >
                <span>Open Jobs</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="app-cta-btn app-cta-btn--secondary"
                onClick={() => navigate("tasks", { type: "newTask" })}
              >
                <span>Open Tasks</span>
              </button>
              <button
                type="button"
                className="app-cta-btn app-cta-btn--ghost"
                onClick={loadDemo}
                title="Fill the workspace with realistic sample data - removable anytime"
              >
                <span>Try demo data</span>
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {visibleCount === 0 ? (
        <section className="app-section">
          <EmptyState
            title="All dashboard cards are hidden"
            detail="Enable one or more Bento cards in Customize Layout to view your workspace overview."
            action={{ label: "Restore default cards", onClick: resetLayout }}
          />
        </section>
      ) : null}

      {/* Horni Bento rada: Unified Net Worth Hero + Focus / Strain / Runway krouzky */}
      {layout.networth || layout.scores ? (
        <div
          className={
            /* Unslop: stagger vstup potomku (drive mrtva anim-stagger) - hero karty
               pri prvnim renderu vystupuji v case, ne naraz. */
            "bento-grid bento-grid--hero anim-stagger" +
            (layout.networth && layout.scores ? " has-both" : "")
          }
        >
          {layout.networth ? (
            <NetWorthCard
              netWorth={netWorth}
              cryptoLoading={ratesLoading || marketsLoading}
              onOpenCash={() => navigate("cash")}
              onOpenPortfolio={() => navigate("portfolio")}
            />
          ) : null}

          {layout.scores ? (
            <section className="bento-card bento-scores" aria-label="Performance rings">
              <div className="bento-card__head">
                <div>
                  <span className="bento-eyebrow">Pulse</span>
                  <h2 className="bento-title">Readiness &amp; Runway</h2>
                </div>
                <button
                  type="button"
                  className="bento-link-pill"
                  onClick={() => navigate("insights")}
                >
                  <span>Insights</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
              <div className="bento-rings">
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
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Klicove pracovni KPI s proklikem na jednotlive obrazovky */}
      {layout.kpi ? (
        <section className="bento-section" aria-label="Key figures">
          <div className="app-grid app-grid--kpi anim-stagger">
            <button
              type="button"
              className="bento-kpi-btn"
              onClick={() => navigate("jobs")}
            >
              <BigNumber
                icon={BriefcaseBusiness}
                label="Active jobs"
                value={aktivniZakazky.length}
                hint={"Due today: " + dnesniZakazky}
                tone="blue"
              />
            </button>
            <button
              type="button"
              className="bento-kpi-btn"
              onClick={() => navigate("cash")}
            >
              <BigNumber
                icon={Wallet}
                label="Paid this month"
                value={money(zaplacenoMesic)}
                hint="Recorded payments"
                tone="cyan"
                valueClassName="money-value"
              />
            </button>
            <button
              type="button"
              className="bento-kpi-btn"
              onClick={() => navigate("clients")}
            >
              <BigNumber
                icon={Users}
                label="Clients"
                value={clients.length}
                hint={"New this month: " + noviKlienti}
                tone="violet"
              />
            </button>
            <button
              type="button"
              className="bento-kpi-btn"
              onClick={() => navigate("tasks")}
            >
              <BigNumber
                icon={CalendarClock}
                label="Overdue deadlines"
                value={pozdniTerminy}
                hint="Past due date"
                tone="amber"
              />
            </button>
            <button
              type="button"
              className="bento-kpi-btn"
              onClick={() => navigate("cash")}
            >
              <BigNumber
                icon={Hourglass}
                label="Overdue invoices"
                value={fakturyAging.overdueCount > 0 ? money(fakturyAging.overdueAmount) : money(0)}
                hint={
                  fakturyAging.overdueCount > 0
                    ? fakturyAging.overdueCount +
                      (fakturyAging.overdueCount === 1 ? " invoice past due" : " invoices past due")
                    : fakturyAging.unpaidCount > 0
                      ? money(fakturyAging.totalUnpaid) + " open, none overdue"
                      : "No open invoices"
                }
                tone="amber"
                valueClassName="money-value"
              />
            </button>
            <button
              type="button"
              className="bento-kpi-btn"
              onClick={() => navigate("jobs")}
            >
              <BigNumber
                icon={Hourglass}
                label="Unbilled time"
                value={unbilledSouhrn.jobCount > 0 ? money(unbilledSouhrn.amount) : money(0)}
                hint={
                  unbilledSouhrn.jobCount > 0
                    ? unbilledSouhrn.hours + "h across " + unbilledSouhrn.jobCount + " job" + (unbilledSouhrn.jobCount === 1 ? "" : "s") + (unbilledSouhrn.bezRate ? " - some jobs without rate" : "")
                    : "No tracked time waiting"
                }
                tone={unbilledSouhrn.jobCount > 0 ? "violet" : undefined}
              />
            </button>
          </div>
        </section>
      ) : null}

      {/* Weekly review: pondelni sumar minuleho tydne. Vzdy viditelny,
          i prazdna data jsou validni sumar ('No income this week'). */}
      <section className="bento-section" aria-label="Weekly review">
        <div className="bento-card__head">
          <div>
            <span className="bento-eyebrow">Weekly review</span>
            <h2 className="bento-title">Last week in one view</h2>
          </div>
          <span className="bento-due-pill bento-due-pill--upcoming">
            {weekReview.weekStart} - {weekReview.weekEnd}
          </span>
        </div>
        <div className="app-grid app-grid--kpi">
          <BigNumber
            icon={Wallet}
            label="Income"
            value={weekReview.income.current > 0 ? money(weekReview.income.current) : money(0)}
            hint={
              weekReview.income.current > 0
                ? weekReview.income.deltaPct !== null
                  ? (weekReview.income.deltaPct >= 0 ? "+" : "") + weekReview.income.deltaPct + "% vs previous week (" + money(weekReview.income.previous) + ")"
                  : "No income previous week"
                : "No income this week"
            }
            tone="cyan"
            valueClassName="money-value"
          />
          <BigNumber
            icon={Hourglass}
            label="Hours tracked"
            value={weekReview.hoursTracked + "h"}
            hint={
              "Sent " + weekReview.invoicesSent + " / paid " + weekReview.invoicesPaid + " invoices this week"
            }
            tone="blue"
          />
          <BigNumber
            icon={CalendarClock}
            label="Overdue invoices"
            value={weekReview.overdue.count}
            hint={
              weekReview.overdue.count > 0
                ? money(weekReview.overdue.amount) + " past due date"
                : "Nothing past due"
            }
            tone={weekReview.overdue.count > 0 ? "amber" : undefined}
          />
          <BigNumber
            icon={BriefcaseBusiness}
            label="Expenses"
            value={money(weekReview.expensesWeek)}
            hint={
              weekReview.winbackCount > 0
                ? weekReview.winbackCount + " winback candidate" + (weekReview.winbackCount === 1 ? "" : "s") + " (90+ days quiet)"
                : "No winback candidates"
            }
            tone="violet"
          />
        </div>
        {weekReview.upcomingDeadlines.length > 0 ? (
          <div className="bento-list">
            {weekReview.upcomingDeadlines.slice(0, 3).map((deadline) => (
              <button
                key={"wd:" + deadline.datum + ":" + deadline.text}
                type="button"
                className="bento-list-row"
                onClick={() => navigate("tasks")}
              >
                <span className="bento-list-row__main">
                  <span className="bento-list-row__title">{deadline.text}</span>
                  <span className="bento-list-row__sub">{deadline.datum}</span>
                </span>
                <span
                  className={
                    "bento-due-pill " +
                    (deadline.daysUntil <= 1 ? "bento-due-pill--overdue" : "bento-due-pill--upcoming")
                  }
                >
                  {deadline.daysUntil === 0
                    ? "Today"
                    : deadline.daysUntil === 1
                      ? "Tomorrow"
                      : "in " + deadline.daysUntil + " days"}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No deadlines next 7 days"
            detail="Upcoming open deadlines appear here for your Monday planning."
          />
        )}

        {/* Winback drill-down: top-3 nejdele tici klienti. Klik naviguje do
            Clients s intent openClient - otevre se ClientInspector, kde je
            win-back mailto akce dostupna. Mailto se odsud nespousti. */}
        {weekReview.winbackList.length > 0 ? (
          <>
            <p className="bento-list-row__sub dash-sub">
              Winback candidates (90+ days quiet) - open the client to send a win-back email
            </p>
            <div className="bento-list">
              {weekReview.winbackList.slice(0, 3).map((kandidat) => (
                <button
                  key={"wb:" + kandidat.clientId}
                  type="button"
                  className="bento-list-row"
                  onClick={() =>
                    navigate("clients", { type: "openClient", clientId: kandidat.clientId })
                  }
                >
                  <span className="bento-list-row__main">
                    <span className="bento-list-row__title">{kandidat.name}</span>
                    <span className="bento-list-row__sub">
                      {kandidat.lastContact
                        ? "Last contact " + kandidat.lastContact
                        : "No contact on record"}
                    </span>
                  </span>
                  <span className="bento-due-pill bento-due-pill--upcoming">
                    {kandidat.daysSince === null
                      ? "Never contacted"
                      : kandidat.daysSince + "d quiet"}
                  </span>
                </button>
              ))}
              {weekReview.winbackList.length > 3 ? (
                <button
                  type="button"
                  className="bento-list-row"
                  onClick={() => navigate("clients")}
                >
                  <span className="bento-list-row__main">
                    <span className="bento-list-row__title">
                      {"+" + (weekReview.winbackList.length - 3) + " more winback candidate" + (weekReview.winbackList.length - 3 === 1 ? "" : "s")}
                    </span>
                    <span className="bento-list-row__sub">Open Clients for the full list</span>
                  </span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </>
        ) : null}
        {weekReview.topClient ? (
          <p className="bento-list-row__sub dash-sub">
            Top client this week: {weekReview.topClient.name} ({money(weekReview.topClient.amount)})
          </p>
        ) : null}
      </section>

      {/* Promises due: sliby po terminu nebo v horizontu 7 dnu */}
      {promiseSignal.overdue.length + promiseSignal.dueSoon.length > 0 ? (
        <section className="bento-card bento-duesoon" aria-labelledby="promise-due-title">
          <div className="bento-card__head">
            <div>
              <span className="bento-eyebrow">Promises</span>
              <h2 id="promise-due-title" className="bento-title">
                Promises to follow up
              </h2>
            </div>
            <button
              type="button"
              className="bento-link-pill"
              onClick={() => navigate("tasks")}
            >
              <span>Tasks</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="bento-list">
            {promiseSignal.overdue.map((p) => (
              <button
                key={"od-" + String(p.id)}
                type="button"
                className="bento-list-row"
                onClick={() => navigate("tasks")}
              >
                <span className="bento-list-row__main">
                  <span className="bento-list-row__title">{p.co || p.text || p.title || "Promise"}</span>
                  <span className="bento-list-row__sub">
                    {(p.komu || clientNameById(p.klient ?? (p.data && p.data.klient)) || "unassigned") + " - overdue " + p.daysOverdue + "d"}
                  </span>
                </span>
                <span className="bento-due-pill bento-due-pill--today">Overdue</span>
              </button>
            ))}
            {promiseSignal.dueSoon.map((p) => (
              <button
                key={"ds-" + String(p.id)}
                type="button"
                className="bento-list-row"
                onClick={() => navigate("tasks")}
              >
                <span className="bento-list-row__main">
                  <span className="bento-list-row__title">{p.co || p.text || p.title || "Promise"}</span>
                  <span className="bento-list-row__sub">
                    {(p.komu || clientNameById(p.klient ?? (p.data && p.data.klient)) || "unassigned") + " - due " + p.termin}
                  </span>
                </span>
                <span className="bento-due-pill bento-due-pill--upcoming">
                  {p.daysLeft === 0 ? "Today" : p.daysLeft === 1 ? "Tomorrow" : "In " + p.daysLeft + " days"}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Due soon: faktury splatne v pristim tydnu, klik -> Cash */}
      {dueSoon.length > 0 ? (
        <section className="bento-card bento-duesoon" aria-labelledby="due-soon-title">
          <div className="bento-card__head">
            <div>
              <span className="bento-eyebrow">Invoices</span>
              <h2 id="due-soon-title" className="bento-title">
                Due this week
              </h2>
            </div>
            <button
              type="button"
              className="bento-link-pill"
              onClick={() => navigate("cash")}
            >
              <span>Cash</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="bento-list">
            {dueSoon.map((item) => (
              <button
                key={String(item.invoice.id ?? item.clientName + item.dueDate)}
                type="button"
                className="bento-list-row"
                onClick={() => navigate("cash")}
              >
                <span className="bento-list-row__main">
                  <span className="bento-list-row__title">{item.clientName || "Unknown client"}</span>
                  <span className="bento-list-row__sub">
                    {item.amountCzk !== null
                      ? money(item.amountCzk)
                      : money(item.amount) + " (no FX rate)"}
                    {" - due "}
                    {item.dueDate}
                  </span>
                </span>
                <span
                  className={
                    "bento-due-pill bento-due-pill--" +
                    (item.daysUntilDue <= 1 ? "today" : "upcoming")
                  }
                >
                  {item.daysUntilDue === 0
                    ? "Today"
                    : item.daysUntilDue === 1
                      ? "Tomorrow"
                      : "In " + item.daysUntilDue + " days"}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Onboarding checklist pro prazdny workspace: klient, zakazka, faktura,
          platba. Zmizi pri 100% hotovo nebo dismissnuti. */}
      {onboarding.isVisible ? (
        <section className="bento-section" aria-label="Getting started checklist">
          <div className="bento-card__head">
            <div>
              <span className="bento-eyebrow">Getting started</span>
              <h2 className="bento-title">
                Set up your workspace
              </h2>
            </div>
            <button
              type="button"
              className="bento-link-pill"
              onClick={dismissOnboarding}
              aria-label="Dismiss getting started checklist"
              title="Dismiss"
            >
              <span aria-hidden="true">&times;</span>
            </button>
          </div>
          <div
            className="onboarding-progress"
            role="progressbar"
            aria-label={onboarding.completedCount + " of " + onboarding.totalCount + " done"}
            aria-valuenow={onboarding.percentDone}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="onboarding-progress__bar"
              style={{ width: onboarding.percentDone + "%" }}
            />
          </div>
          <p className="bento-empty-hint">
            {onboarding.completedCount} of {onboarding.totalCount} done
            {" - "}
            {onboarding.percentDone}% complete
          </p>
          <div className="bento-list">
            {onboarding.steps.map((step) => (
              <div
                key={step.id}
                className={
                  "bento-list-row" +
                  (step.done
                    ? " onboarding-step onboarding-step--done"
                    : " onboarding-step")
                }
              >
                <span
                  className={
                    "onboarding-step__check" +
                    (step.done ? " onboarding-step__check--done" : "")
                  }
                  aria-hidden="true"
                >
                  {step.done ? <Check size={14} /> : null}
                </span>
                <span className="bento-list-row__main">
                  <span
                    className="bento-list-row__title"
                    style={
                      step.done
                        ? { textDecoration: "line-through", opacity: 0.6 }
                        : undefined
                    }
                  >
                    {step.label}
                  </span>
                </span>
              </div>
            ))}
          </div>
          {onboarding.nextStep && onboardingTarget ? (
            <div className="onboarding-next">
              <span className="bento-empty-hint">
                Next: {onboarding.nextStep.label.charAt(0).toLowerCase() + onboarding.nextStep.label.slice(1)}
              </span>
              <button
                type="button"
                className="bento-link-pill"
                onClick={() => navigate(onboardingTarget.screen)}
                title={onboardingTarget.hint}
              >
                <span>{onboardingTarget.hint}</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Stredni Bento rada: 6-mesicni Cash Flow SVG graf + Action Queue */}
      {/* Tydenni digest: souhrn poslednich 7 dni, vzdy viditelny i prazdny */}
      <section className="bento-section" aria-label="This week digest">
        <div className="bento-card__head">
          <div>
            <span className="bento-eyebrow">This week</span>
            <h2 className="bento-title">Last 7 days</h2>
          </div>
          <span className="bento-due-pill bento-due-pill--upcoming">
            {weekDigest.weekStart} - {weekDigest.weekEnd}
          </span>
        </div>
        <div className="app-grid app-grid--kpi">
          <BigNumber
            icon={Wallet}
            label="Income this week"
            value={money(weekDigest.incomeLast7)}
            hint="Paid income, last 7 days"
            tone="cyan"
            valueClassName="money-value"
          />
          <BigNumber
            icon={Hourglass}
            label="Payments"
            value={weekDigest.paymentCount}
            hint="Recorded payments"
            tone="blue"
          />
          <BigNumber
            icon={Check}
            label="Completed deadlines"
            value={weekDigest.completedDeadlines}
            hint="Done in last 7 days"
            tone="violet"
          />
          <BigNumber
            icon={CalendarClock}
            label="Overdue deadlines"
            value={weekDigest.overdueDeadlines}
            hint="Still open past due date"
            tone="amber"
          />
        </div>
      </section>

      {/* Mesicni uzavierka: checklist vzdy viditelny, i kdyz je vse hotovo */}
      <section className="bento-section" aria-label="Month-end close">
        <div className="bento-card__head">
          <div>
            <span className="bento-eyebrow">Month-end close</span>
            <h2 className="bento-title">Monthly checklist</h2>
          </div>
          <span className="bento-due-pill bento-due-pill--upcoming">
            {monthEnd.overallProgress}% done
          </span>
        </div>
        <div className="app-grid app-grid--kpi">
          {monthEnd.items.map((row) => {
            const isPending = row.status === "pending";
            const Icon = row.status === "pending" ? Hourglass : Check;
            const content = (
              <BigNumber
                icon={Icon}
                label={row.label}
                value={row.status === "pending" ? row.count : row.status === "done" ? "Done" : "N/A"}
                hint={row.detail}
                tone={row.status === "pending" ? "amber" : "cyan"}
              />
            );
            /* Rucni checkoff jen u manual-checkable polozek ve stavu done/pending;
               automaticke detekce a 'na' stav checkbox nedostanou. */
            const canCheck = MANUAL_CHECKABLE_MONTH_END_IDS.includes(row.id) && row.status !== "na";
            const linked = isPending && row.route ? (
              <button
                type="button"
                onClick={() => navigate(row.route)}
                className="bento-link-pill ta-left"
              >
                {content}
              </button>
            ) : (
              content
            );
            return (
              <div key={row.id}>
                {canCheck ? (
                  <span className="monthend-check monthend-check--flex">
                    <input
                      type="checkbox"
                      checked={row.status === "done"}
                      onChange={() => toggleMonthEndItem(row.id)}
                      aria-label={`${row.label} - manual checkoff`}
                    />
                    <span className="flex-1">{linked}</span>
                  </span>
                ) : (
                  linked
                )}
              </div>
            );
          })}
        </div>
      </section>

      {layout.cashflow || layout.deadlines ? (
        <div
          className={
            "bento-grid bento-grid--mid" +
            (layout.cashflow && layout.deadlines ? " has-both" : "")
          }
        >
          {layout.cashflow ? (
            <CashFlowChart
              series={cashSeries}
              onOpenCash={() => navigate("cash")}
            />
          ) : null}

          {layout.deadlines ? (
            <section className="bento-card bento-deadlines" aria-labelledby="action-queue-title">
              <div className="bento-card__head">
                <div>
                  <span className="bento-eyebrow">Action Queue</span>
                  <h2 id="action-queue-title" className="bento-title">
                    Next Actions
                  </h2>
                </div>
                <button
                  type="button"
                  className="bento-link-pill"
                  onClick={() => navigate("tasks")}
                >
                  <span>Tasks</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>

              {dashboardActions.length > 0 ? (
                <div className="bento-list">
                  {dashboardActions.map((item) => (
                    <button
                      key={item.kind + ":" + (item.type || "") + ":" + String(item.id ?? item.title + item.due)}
                      type="button"
                      className="bento-list-row"
                      onClick={() => navigate(item.route.screen, item.route.intent)}
                    >
                      <span className="bento-list-row__main">
                        <span className="bento-list-row__title">{item.title}</span>
                        <span className="bento-list-row__sub">{item.due}</span>
                      </span>
                      <span
                        className={
                          "bento-due-pill bento-due-pill--" + item.status
                        }
                      >
                        {item.statusText}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No open actions"
                  detail="Open deadlines and Growth follow-ups appear here by due date."
                  action={{
                    label: "Add deadline",
                    onClick: () => navigate("tasks", { type: "newTask" }),
                  }}
                />
              )}
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Spodni Bento rada: Crypto Tracker + Recent Activity */}
      {layout.crypto || layout.activity ? (
        <div
          className={
            "bento-grid bento-grid--bottom" +
            (layout.crypto && layout.activity ? " has-both" : "")
          }
        >
          {layout.crypto ? (
            <section className="bento-card bento-crypto" aria-labelledby="crypto-title">
              <div className="bento-card__head">
                <div>
                  <span className="bento-eyebrow">Live Markets</span>
                  <h2 id="crypto-title" className="bento-title">
                    Crypto Tracker
                  </h2>
                </div>
                <div className="bento-networth__actions">
                  <button
                    type="button"
                    className="bento-link-pill"
                    onClick={() => navigate("markets")}
                  >
                    <span>Markets</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="bento-link-pill"
                    onClick={() => navigate("portfolio")}
                  >
                    <span>Portfolio</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <CryptoRow
                coins={rates}
                loading={ratesLoading}
                error={ratesProblem}
                onRetry={refreshRates}
              />
            </section>
          ) : null}

          {layout.activity ? (
            <section className="bento-card bento-activity" aria-labelledby="activity-title">
              <div className="bento-card__head">
                <div>
                  <span className="bento-eyebrow">Timeline</span>
                  <h2 id="activity-title" className="bento-title">
                    Recent Activity
                  </h2>
                </div>
                <button
                  type="button"
                  className="bento-link-pill"
                  onClick={() => navigate("activity")}
                >
                  <span>Timeline</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>

              {aktivita.length > 0 ? (
                <div className="bento-list">
                  {aktivita.map((p) => (
                    <button
                      type="button"
                      className="bento-list-row"
                      key={p.id}
                      onClick={() =>
                        p.typ === "Job"
                          ? navigate("jobs", { type: "openJob", jobId: p.rawId })
                          : navigate("tasks", { type: "openTask", taskId: p.rawId })
                      }
                    >
                      <span className="bento-list-row__main">
                        <span className="app-label">{p.typ}</span>
                        <span className="bento-list-row__title">{p.titul}</span>
                      </span>
                      <span className="app-list-value">{p.datum}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No activity yet"
                  detail="Scheduled jobs and tasks with a due date will appear here."
                />
              )}
            </section>
          ) : null}

          {layout.streak ? (
            <section className="bento-card bento-streak" aria-labelledby="streak-title">
              <div className="bento-card__head">
                <div>
                  <span className="bento-eyebrow">Consistency</span>
                  <h2 id="streak-title" className="bento-title">
                    Work Streak
                  </h2>
                </div>
              </div>
              <div className="bento-streak__body">
                <div className="bento-streak__count">
                  <span className="bento-streak__number">{streakData.streak.count}</span>
                  <span className="app-kpi-hint">
                    {streakData.streak.count === 1 ? "day" : "days"} in a row
                  </span>
                </div>
                <div
                  className="bento-streak__heat"
                  role="img"
                  aria-label={
                    "Activity over the last 28 days: " +
                    streakData.days.filter((d) => d.active).length +
                    " active days"
                  }
                >
                  {streakData.days.map((d) => (
                    <span
                      key={d.date}
                      className={
                        "bento-streak__cell" + (d.active ? " bento-streak__cell--active" : "")
                      }
                      title={d.date + (d.active ? " - active" : "")}
                    />
                  ))}
                </div>
                <span className="app-kpi-hint">
                  Notes and focus sessions count. Log work daily to keep the streak.
                </span>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
