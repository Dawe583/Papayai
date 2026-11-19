/* D87 - Insights/Trends obrazovka inspirovana Whoop a Fomo. Vsechna cisla
   vychazeji vyhradne ze store.data, zadna vymyslena hodnota. UI anglicky,
   komentare cesky, v souboru jsou jen ASCII znaky (zadne zakazane pomlcky CJK). */
import React from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { useStore } from "../data/store";
import { deriveMetrics } from "../data/metrics";
import Gauge from "../components/Gauge";
import Sparkline from "../components/Sparkline";
import EmptyState from "../components/EmptyState";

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

/* Castka se jen cte z dat, nikdy se nevymysli. */
function castka(rad) {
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
  const hodnota = pole(job, "created_at", "vytvoreno", "datum", "date", "termin");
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

/* Faze muze chybet nebo byt retezcem, bezpecny prevod jako v Jobs.jsx. */
function cisloFaze(job) {
  const f = Number(job && job.faze);
  return Number.isFinite(f) ? f : 0;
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
  const { data } = useStore();

  /* Tri ringy berou hotove metriky z datoveho modulu, zadny prepocet ve view. */
  const metriky = deriveMetrics(data);

  const platby = aktivni(data && data.payments);
  const jobs = aktivni(data && data.jobs);

  const zustatky = denniZustatek(platby);
  const noveJobs = denniNoveJobs(jobs);
  const noveCelkem = noveJobs.reduce((s, n) => s + n, 0);
  const rozdeleni = fazoveRozdeleni(jobs);

  /* Bez dat je i kazdy ring null, staci overit zdroje a metriky. */
  const maData =
    platby.length > 0 ||
    jobs.length > 0 ||
    metriky.focus.value !== null ||
    metriky.strain.value !== null ||
    metriky.runway.value !== null;

  return (
    <div>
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
            title="No insights yet."
            detail="Record payments or jobs to see trends and breakdowns."
          />
        </section>
      ) : (
        <>
          <section className="app-section" aria-labelledby="insights-trends-title">
            <div className="app-section-head">
              <h2 id="insights-trends-title">
                <TrendingUp size={20} aria-hidden="true" /> Trends
              </h2>
            </div>
            <div className="app-grid">
              <div className="app-card">
                <h3>Cash balance</h3>
                <Sparkline values={zustatky} color="var(--accent-lime)" />
                <span className="app-kpi-hint">Running balance over the last 30 days</span>
              </div>
              <div className="app-card">
                <h3>Jobs created</h3>
                <Sparkline values={noveJobs} color="var(--accent-cyan)" />
                <span className="app-kpi-hint">
                  {noveCelkem} created in the last 30 days
                </span>
              </div>
            </div>
          </section>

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
        </>
      )}
    </div>
  );
}
