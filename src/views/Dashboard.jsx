/* D95 - Prehled vseho bez Capture a StreakCard, lokalni i cloudovy rezim.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { fetchCrypto, money } from "../data/crypto";
import { deriveMetrics } from "../data/metrics";
import Gauge from "../components/Gauge";
import BigNumber from "../components/BigNumber";
import CryptoRow from "../components/CryptoRow";
import EmptyState from "../components/EmptyState";

// Pole z kontextu muze byt kdykoli nedefinovane, vzdy vratime pole.
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

// Smazane zaznamy se v prehledu nepocitaji.
function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

// Datum z db je RRRR-MM-DD nebo ISO timestamp, porovnani retezcem staci.
function den(hodnota) {
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

// Dnes v mistnim case, ve formatu RRRR-MM-DD.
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

// Supabase vraci ceske sloupce, anglicke klice jsou fallbackem.
function prvni(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

// Poslednich pet zaznamu ze zakazek a terminu, kazdy se skutecnym datem.
function nedavnaAktivita(jobs, deadlines) {
  const polozky = [];
  for (const j of jobs) {
    const datum = den(j.termin);
    if (!datum) continue;
    const cas = Date.parse(datum);
    if (!Number.isFinite(cas)) continue;
    polozky.push({
      id: "job-" + String(j.id || datum),
      typ: "Job",
      titul: String(prvni(j, "nazev", "title", "name") || "Untitled job"),
      datum,
      cas,
    });
  }
  for (const u of deadlines) {
    const datum = den(u.deadline);
    if (!datum) continue;
    const cas = Date.parse(datum);
    if (!Number.isFinite(cas)) continue;
    polozky.push({
      id: "task-" + String(u.id || datum),
      typ: "Task",
      titul: String(prvni(u, "nazev", "text", "title", "ukol") || "Untitled task"),
      datum,
      cas,
    });
  }
  polozky.sort((a, b) => b.cas - a.cas);
  return polozky.slice(0, 5);
}

// Crypto blok: jedno nacteni pri mountu, pak kazdych 60 s, stop pri unmountu.
function CryptoBlock() {
  const [rates, setRates] = useState(null);
  const [problem, setProblem] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;

    async function nacti() {
      // Skryta karta nedotazuje verejne API.
      if (typeof document !== "undefined" && document.hidden) return;
      setLoading(true);
      try {
        const data = await fetchCrypto();
        if (!alive) return;
        setRates(data);
        setProblem(false);
      } catch {
        if (alive) setProblem(true);
      } finally {
        if (alive) setLoading(false);
      }
    }

    function priZviditelneni() {
      if (!document.hidden) nacti();
    }

    nacti();
    const timer = window.setInterval(nacti, 60000);
    document.addEventListener("visibilitychange", priZviditelneni);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", priZviditelneni);
    };
  }, [attempt]);

  return (
    <CryptoRow
      coins={rates}
      loading={loading}
      error={problem}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

export default function Dashboard() {
  const { data } = useStore();

  const jobs = aktivni(data && data.jobs);
  const invoices = aktivni(data && data.invoices);
  const payments = aktivni(data && data.payments);
  const clients = aktivni(data && data.clients);
  const promises = aktivni(data && data.promises);
  const deadlines = aktivni(data && data.deadlines);

  const today = dnes();
  // Faze 5 (handover) a dalsi je hotova prace, aktivni je pred ni.
  const aktivniZakazky = jobs.filter((z) => {
    const faze = Number(z.faze);
    return !Number.isFinite(faze) || faze < 5;
  });
  const dnesniZakazky = aktivniZakazky.filter((z) => den(z.termin) === today).length;

  const platby = payments.concat(invoices);
  const zaplacenoMesic = mesicniSoucet(platby, "zaplaceno");
  const noviKlienti = clients.filter(
    (k) => den(prvni(k, "prvni", "created_at")).slice(0, 7) === today.slice(0, 7)
  ).length;

  // Otevrene terminy: bez data hotovo, dnes a po splatnosti.
  const otevreneTerminy = deadlines.filter((u) => !u.hotovo && den(u.deadline));
  const pozdniTerminy = otevreneTerminy.filter((u) => den(u.deadline) < today).length;

  // Vsechny tri ringy berou hotove metriky z datoveho modulu.
  const metriky = deriveMetrics(data);

  // Posledni aktivita vychazi vyhradne z realnych zaznamu s datem.
  const aktivita = nedavnaAktivita(jobs, deadlines);

  const celkemZaznamu =
    jobs.length + invoices.length + payments.length + clients.length +
    promises.length + deadlines.length;
  const prazdno = celkemZaznamu === 0;

  return (
    <>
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

      {prazdno ? (
        <section className="app-section">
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
                onClick={() => {
                  window.location.hash = "#jobs";
                }}
              >
                <span>Open Jobs</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="app-cta-btn app-cta-btn--secondary"
                onClick={() => {
                  window.location.hash = "#tasks";
                }}
              >
                <span>Open Tasks</span>
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="app-section" aria-label="Key figures">
        <div className="app-grid">
          <BigNumber
            icon={BriefcaseBusiness}
            label="Active jobs"
            value={aktivniZakazky.length}
            hint={"Due today: " + dnesniZakazky}
            tone="blue"
          />
          <BigNumber
            icon={Wallet}
            label="Paid this month"
            value={money(zaplacenoMesic)}
            hint="Recorded payments"
            tone="cyan"
          />
          <BigNumber
            icon={Users}
            label="Clients"
            value={clients.length}
            hint={"New this month: " + noviKlienti}
            tone="violet"
          />
          <BigNumber
            icon={CalendarClock}
            label="Overdue deadlines"
            value={pozdniTerminy}
            hint="Past due date"
            tone="amber"
          />
        </div>
      </section>

      <section className="app-section" aria-labelledby="crypto-title">
        <div className="app-section-head">
          <h2 id="crypto-title">Crypto tracker</h2>
        </div>
        <CryptoBlock />
      </section>

      <section className="app-section" aria-labelledby="activity-title">
        <div className="app-section-head">
          <h2 id="activity-title">Recent activity</h2>
        </div>
        {aktivita.length ? (
          <div className="app-list">
            {aktivita.map((p) => (
              <div className="app-list-item" key={p.id}>
                <div className="app-list-main">
                  <span className="app-label">{p.typ}</span>
                  <span>{p.titul}</span>
                </div>
                <span className="app-list-value">{p.datum}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No activity yet"
            detail="Scheduled jobs and tasks with a due date will appear here."
          />
        )}
      </section>
    </>
  );
}
