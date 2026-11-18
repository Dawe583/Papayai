/* D87 - Prehled vseho inspirovany Whoop a Fomo. UI anglicky, komentare cesky. */
import React, { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarClock,
  CircleAlert,
  Users,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { fetchCrypto, money } from "../data/crypto";
import { deriveMetrics } from "../data/metrics";
import Gauge from "../components/Gauge";
import StreakCard from "../components/StreakCard";
import BigNumber from "../components/BigNumber";
import CryptoRow from "../components/CryptoRow";
import EmptyState from "../components/EmptyState";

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

// Supabase vraci ceske sloupce, anglicke klice jsou fallbackem.
function prvni(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

// Poslednich pet zaznamu z poznimek a zakazek, kazdy jen se svym skutecnym datem.
function nedavnaAktivita(notes, jobs) {
  const polozky = [];
  for (const n of notes) {
    const cas = Date.parse(n.cas);
    if (!Number.isFinite(cas)) continue;
    polozky.push({
      id: "note-" + String(n.id || cas),
      typ: "Note",
      titul: String(prvni(n, "text", "poznamka", "note", "content", "prepis") || "Untitled note"),
      datum: den(n.cas),
      cas,
    });
  }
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
      // Skryta karta netazi API s limitem.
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
  const noviKlienti = clients.filter(
    (k) => den(prvni(k, "prvni", "created_at")).slice(0, 7) === today.slice(0, 7)
  ).length;

  // Otevrene terminy: bez data hotovo, dnes a po splatnosti.
  const otevreneTerminy = deadlines.filter((u) => !u.hotovo && den(u.deadline));
  const pozdniTerminy = otevreneTerminy.filter((u) => den(u.deadline) < today).length;

  // Vsechny tri ringy berou hotove metriky z datoveho modulu, zadny prepocet ve view.
  const metriky = deriveMetrics(data);

  // Posledni aktivita vychazi vyhradne z dat, ktera maji skutecne datum.
  const aktivita = nedavnaAktivita(notes, jobs);

  const celkemZaznamu =
    jobs.length + invoices.length + payments.length + clients.length +
    promises.length + deadlines.length + notes.length;
  const prazdno = !configured || celkemZaznamu === 0;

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
          <EmptyState
            icon={CircleAlert}
            title="No data yet"
            detail="No data yet. Connect Supabase to see your dashboard."
          />
        </section>
      ) : null}

      <div className="app-streak-row">
        <StreakCard notes={notes} />
      </div>

      <section className="app-section" aria-label="Key figures">
        <div className="app-grid">
          <BigNumber
            icon={BriefcaseBusiness}
            label="Active jobs"
            value={aktivniZakazky.length}
            hint={"Due today: " + dnesniZakazky}
            tone="lime"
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
            tone="lime"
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
            detail="Notes and jobs with a date will appear here."
          />
        )}
      </section>
    </>
  );
}
