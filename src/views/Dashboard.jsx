/* D86 - Prehled vseho: KPI z Supabase + crypto tracker. UI anglicky, komentare cesky. */
import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BriefcaseBusiness,
  CalendarClock,
  CircleAlert,
  FileText,
  Handshake,
  NotebookPen,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { fetchCrypto, money } from "../data/crypto";

// Pole z kontextu muze byt kdykoli nedefinovane, radsi vzdy vratim pole.
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

// Smazane zaznamy se v prehledu nepocitaji (vsechny tabulky maji smazano).
function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

// Datum z db je YYYY-MM-DD nebo ISO timestamp, porovnani retezcem staci.
function den(hodnota) {
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

// Dnes v mistnim case, ve formatu YYYY-MM-DD.
function dnes() {
  const n = new Date();
  const m = String(n.getMonth() + 1).padStart(2, "0");
  const d = String(n.getDate()).padStart(2, "0");
  return n.getFullYear() + "-" + m + "-" + d;
}

// Soucet castky zaznamu, jejichz datum spada do aktualniho mesice.
function mesicniSoucet(rady, pole) {
  const mesic = dnes().slice(0, 7);
  return seznam(rady).reduce((s, r) => {
    const datum = den(r && r[pole]);
    if (datum.slice(0, 7) !== mesic) return s;
    const castka = Number(r.castka != null ? r.castka : r.amount);
    return Number.isFinite(castka) ? s + castka : s;
  }, 0);
}

// KPI karta. data-ui je hacha pro pripadne smoke testy, styl je z app.css.
function Kpi({ icon: Icon, label, value, hint, accent }) {
  return (
    <div className={accent ? "app-card accent" : "app-card"} data-ui="metric-card">
      <span className="app-kpi-label">
        <Icon size={20} aria-hidden="true" /> {label}
      </span>
      <strong className="app-kpi-value">{value}</strong>
      <span className="app-kpi-hint">{hint}</span>
    </div>
  );
}

// Sipka a cislo jsou primarni signal, barva je jen doplnek (token z design systemu).
function Zmena({ value }) {
  const cislo = Number(value);
  if (value == null || !Number.isFinite(cislo)) {
    return <span>24h change not available</span>;
  }
  const roste = cislo >= 0;
  const Icon = roste ? ArrowUp : ArrowDown;
  const text = (roste ? "+" : "") + cislo.toFixed(2) + "%";
  return (
    <span style={{ color: roste ? "var(--success)" : "var(--danger)" }}>
      <Icon size={16} aria-hidden="true" /> 24h {text}
    </span>
  );
}

// Crypto blok: jedno nacteni pri mountu, pak kazdych 60 s, stop pri unmountu.
function CryptoBlock() {
  const [rates, setRates] = useState(null);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;

    async function nacti() {
      // Skryta karta netazi API s limitem.
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const data = await fetchCrypto();
        if (!alive) return;
        setRates(data);
        setProblem("");
      } catch {
        if (alive) setProblem("Rates unavailable");
      }
    }

    function priNaviditelneni() {
      if (!document.hidden) nacti();
    }

    nacti();
    const timer = window.setInterval(nacti, 60000);
    document.addEventListener("visibilitychange", priNaviditelneni);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", priNaviditelneni);
    };
  }, [attempt]);

  if (problem) {
    return (
      <div className="app-empty" role="alert">
        <CircleAlert size={28} aria-hidden="true" />
        <p className="app-empty-title">Rates unavailable</p>
        <p className="app-empty-detail">Live rates could not be loaded. Please try again.</p>
        <button
          type="button"
          className="app-nav-btn"
          onClick={() => setAttempt((n) => n + 1)}
        >
          <RefreshCw size={18} aria-hidden="true" /> Retry
        </button>
      </div>
    );
  }

  if (!rates) {
    return (
      <div className="app-grid app-grid-2" aria-busy="true" aria-label="Loading rates">
        {[0, 1, 2].map((i) => (
          <div className="app-card" key={i}>
            <div className="app-skeleton" />
            <div className="app-skeleton" />
            <div className="app-skeleton" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="app-grid app-grid-2">
      {rates.map((coin) => (
        <div className="app-card" key={coin.id}>
          <span className="app-kpi-label">
            {coin.name} ({coin.symbol})
          </span>
          <strong className="app-kpi-value">{money(coin.czk, "CZK")}</strong>
          <span className="app-kpi-hint">
            {money(coin.usd, "USD")} <Zmena value={coin.change} />
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { data, configured } = useStore();

  const jobs = aktivni(data && data.jobs);
  const invoices = aktivni(data && data.invoices);
  const payments = aktivni(data && data.payments);
  const clients = aktivni(data && data.clients);
  const promises = aktivni(data && data.promises);
  const deadlines = aktivni(data && data.deadlines);
  const notes = aktivni(data && data.notes);

  const today = dnes();
  // Faze 5 (handover) a dalsi je podle slovniku hotova prace, active je pred ni.
  const aktivniZakazky = jobs.filter((z) => {
    const faze = Number(z.faze);
    return !Number.isFinite(faze) || faze < 5;
  });
  const dnesniZakazky = aktivniZakazky.filter((z) => den(z.termin) === today).length;

  const platby = payments.concat(invoices);
  const zaplacenoMesic = mesicniSoucet(platby, "zaplaceno");
  const fakturovanoMesic = mesicniSoucet(platby, "vystaveno");

  const noviKlienti = clients.filter((k) => den(k.prvni).slice(0, 7) === today.slice(0, 7)).length;
  const nesplneneSliby = promises.filter((s) => !s.splneno).length;

  // Otevrene terminy: bez data hotovo, dnes a po splatnosti.
  const otevreneTerminy = deadlines.filter((u) => !u.hotovo && den(u.deadline));
  const dnesniTerminy = otevreneTerminy.filter((u) => den(u.deadline) === today).length;
  const pozdleTerminy = otevreneTerminy.filter((u) => den(u.deadline) < today).length;

  // Poslednich 7 dnu podle casu zaznamu.
  const od = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const nedavnePoznamky = notes.filter((n) => {
    const cas = Date.parse(n.cas);
    return Number.isFinite(cas) && cas >= od;
  }).length;

  const celkemZaznamu =
    jobs.length + invoices.length + payments.length + clients.length +
    promises.length + deadlines.length + notes.length;
  const prazdno = !configured || celkemZaznamu === 0;

  return (
    <>
      <div className="app-grid app-grid-2">
        <Kpi
          icon={BriefcaseBusiness}
          label="Active jobs"
          value={aktivniZakazky.length}
          hint={"Due today: " + dnesniZakazky}
          accent
        />
        <Kpi
          icon={Wallet}
          label="Paid this month"
          value={money(zaplacenoMesic)}
          hint="Recorded payments"
        />
        <Kpi
          icon={FileText}
          label="Invoiced this month"
          value={money(fakturovanoMesic)}
          hint="Recorded invoices"
        />
        <Kpi
          icon={Users}
          label="Clients"
          value={clients.length}
          hint={"New this month: " + noviKlienti}
        />
        <Kpi
          icon={Handshake}
          label="Promises outstanding"
          value={nesplneneSliby}
          hint="Not marked fulfilled"
        />
        <Kpi
          icon={CalendarClock}
          label="Deadlines"
          value={dnesniTerminy + pozdleTerminy}
          hint={"Overdue: " + pozdleTerminy + " / Today: " + dnesniTerminy}
        />
        <Kpi
          icon={NotebookPen}
          label="Recent notes"
          value={nedavnePoznamky}
          hint="Last 7 days"
        />
      </div>

      <section className="app-section" aria-labelledby="crypto-title">
        <div className="app-section-head">
          <h2 id="crypto-title">Crypto tracker</h2>
        </div>
        <CryptoBlock />
      </section>

      {prazdno ? (
        <section className="app-section">
          <div className="app-empty" role="status">
            <CircleAlert size={28} aria-hidden="true" />
            <p className="app-empty-title">No data yet</p>
            <p className="app-empty-detail">No data yet. Connect Supabase to see your dashboard.</p>
          </div>
        </section>
      ) : null}
    </>
  );
}
