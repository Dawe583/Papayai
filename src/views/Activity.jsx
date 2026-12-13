/* D95 - Activity prehled bez odkazu na odstranene Capture.
   Vsechna data vychazeji vyhradne ze store.data, zadna vymyslena data.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { ArrowRight, BriefcaseBusiness, CalendarClock, CheckSquare } from "lucide-react";
import { useStore } from "../data/store";
import { datumDokonceniZakazky } from "../data/report";
import { cisloFaze } from "../data/financeCore";
import BigNumber from "../components/BigNumber";
import Sparkline from "../components/Sparkline";
import EmptyState from "../components/EmptyState";

// Pole z kontextu muze byt nedefinovane, vzdy vratime pole.
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

// Smazane zaznamy se nepocitaji, vsechny tabulky maji smazano.
function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

// Datum z db je RRRR-MM-DD nebo ISO timestamp, prvnich 10 znaku staci.
function den(hodnota) {
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

// Klic dne z Date objektu v mistnim case, format RRRR-MM-DD.
function klicDne(d) {
  const r = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const denMesice = String(d.getDate()).padStart(2, "0");
  return r + "-" + m + "-" + denMesice;
}

// Dnes v mistnim case.
function dnes() {
  return klicDne(new Date());
}

// Zacatek okna poslednich dni vcetne dnes, jako RRRR-MM-DD.
function zacatekOkna(dni) {
  const n = new Date();
  const z = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  z.setDate(z.getDate() - (dni - 1));
  return klicDne(z);
}

// Supabase vraci ceske sloupce, anglicke klice jsou fallbackem.
function prvni(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}


// Poslednich pocet dnu od nejstarsiho po dnes, kazdy jako RRRR-MM-DD.
function posledniDny(pocet) {
  const n = new Date();
  const zaklad = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const vysledek = [];
  for (let i = pocet - 1; i >= 0; i--) {
    const d = new Date(zaklad);
    d.setDate(d.getDate() - i);
    vysledek.push(klicDne(d));
  }
  return vysledek;
}

// Denni pocty z kazdeho realneho data; dny bez zaznamu zustavaji nula.
function denniAktivita(jobs, deadlines, promises, dny, activities) {
  const index = {};
  dny.forEach((klic, i) => {
    index[klic] = i;
  });
  const hodnoty = new Array(dny.length).fill(0);
  function pricist(hodnota) {
    const i = index[den(hodnota)];
    if (i !== undefined) hodnoty[i] += 1;
  }
  for (const j of jobs) pricist(j && j.termin);
  for (const u of deadlines) pricist(u && u.deadline);
  for (const p of promises) pricist(p && (p.termin || p.datum || p.deadline));
  // Audit fix: activities kolekce (invoice created, payment received) se do
  // trendu zapocitava podle sveho data - drive byla ignorovana.
  for (const a of seznam(activities)) pricist(a && (a.datum || a.kdy || a.zmeneno));
  return hodnoty;
}

// Vsechny datovane zaznamy serazene sestupne.
function casovaOsa(jobs, deadlines, promises, activities) {
  const polozky = [];
  /* Fallback key bez id: datum samo kolizuje pro dva zaznamy ve stejny den,
     proto se prida pozice v seznamu - vzdy unikatni React key (review views). */
  jobs.forEach((j, i) => {
    const datum = den(j && j.termin);
    const cas = Date.parse(datum);
    if (!datum || !Number.isFinite(cas)) return;
    polozky.push({
      id: "job-" + (j && j.id ? String(j.id) : datum + "-" + i),
      datum,
      label: String(prvni(j, "nazev", "title", "name") || "Untitled job"),
      source: "Job",
      cas,
    });
  });
  deadlines.forEach((u, i) => {
    const datum = den(u && u.deadline);
    const cas = Date.parse(datum);
    if (!datum || !Number.isFinite(cas)) return;
    polozky.push({
      id: "task-" + (u && u.id ? String(u.id) : datum + "-" + i),
      datum,
      label: String(prvni(u, "nazev", "text", "title", "ukol") || "Untitled task"),
      source: "Task",
      cas,
    });
  });
  promises.forEach((p, i) => {
    const datum = den(p && (p.termin || p.datum || p.deadline));
    const cas = Date.parse(datum);
    if (!datum || !Number.isFinite(cas)) return;
    polozky.push({
      id: "promise-" + (p && p.id ? String(p.id) : datum + "-" + i),
      datum,
      label: String(prvni(p, "co", "text", "title", "nazev") || "Untitled promise"),
      source: "Promise",
      cas,
    });
  });
  /* Audit fix: activities kolekce (invoice_created, payment_received, ...) se
     zapoji do unified timeline. Label z textu/popisu, zdroj z typu zaznamu. */
  seznam(activities).forEach((a, i) => {
    const raw = a && (a.datum || a.kdy || a.zmeneno);
    const datum = den(raw);
    const cas = Date.parse(String(raw || ""));
    if (!datum || !Number.isFinite(cas)) return;
    const typ = String((a && (a.typ || a.druh)) || "activity").toLowerCase();
    const source =
      typ.indexOf("invoice") >= 0 ? "Invoice"
      : typ.indexOf("payment") >= 0 ? "Payment"
      : typ.indexOf("job") >= 0 ? "Job"
      : typ.indexOf("note") >= 0 ? "Note"
      : "Activity";
    polozky.push({
      id: "act-" + (a && a.id ? String(a.id) : datum + "-" + i),
      datum,
      label: String(prvni(a, "text", "popis", "nazev") || "Activity"),
      source,
      cas,
    });
  });
  polozky.sort((a, b) => b.cas - a.cas);
  return polozky.slice(0, 20);
}

export default function Activity() {
  const { data } = useStore();

  const jobs = aktivni(data && data.jobs);
  const deadlines = aktivni(data && data.deadlines);
  const promises = aktivni(data && data.promises);
  const activities = aktivni(data && data.activities);
  const tydnyZacatek = zacatekOkna(7);
  const dnesniKlic = dnes();
  // Hotova prace: faze >= 5 a datum dokonceni spada do poslednich sedmi dni.
  // Pouzivame datumDokonceniZakazky z report.js (dokonceno/completedAt/zmeneno
  // s fallbackem), ne termin - termin je plan, ne dokonceni (review live).
  const hotoveJobs = jobs.filter((j) => {
    if (cisloFaze(j) < 5) return false;
    const datum = datumDokonceniZakazky(j);
    return Boolean(datum) && datum >= tydnyZacatek && datum <= dnesniKlic;
  }).length;
  const hotoveUkoly = deadlines.filter((u) => Boolean(u && u.hotovo)).length;
  const splneneSliby = promises.filter((p) => Boolean(p && p.splneno)).length;

  const dny = posledniDny(14);
  const trend = denniAktivita(jobs, deadlines, promises, dny, activities);
  const osa = casovaOsa(jobs, deadlines, promises, activities);

  const celkemZaznamu = jobs.length + deadlines.length + promises.length + activities.length;
  const prazdno = celkemZaznamu === 0;

  if (prazdno) {
    return (
      <section className="app-section">
        <div className="app-empty app-empty--cta">
          <h2 className="app-empty-title">No activity yet</h2>
          <p className="app-empty-detail">
            Schedule a client job or add a deadline in Tasks to build your 14-day timeline.
          </p>
          <div className="app-empty-actions">
            <button
              type="button"
              className="app-cta-btn app-cta-btn--primary"
              onClick={() => {
                window.location.hash = "#jobs";
              }}
            >
              <span>Add Job</span>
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
    );
  }

  return (
    <>
      <section className="app-section mt-0" aria-label="Activity overview">
        <div className="app-grid g-auto-grid">
          <BigNumber
            icon={BriefcaseBusiness}
            label="Recently delivered jobs"
            value={hotoveJobs}
            hint="Phase 5+, completed or updated in the last 7 days"
            tone="blue"
          />
          <BigNumber
            icon={CalendarClock}
            label="Tasks done"
            value={hotoveUkoly}
            hint="Marked as done"
            tone="cyan"
          />
          <BigNumber
            icon={CheckSquare}
            label="Promises kept"
            value={splneneSliby}
            hint="Fulfilled commitments"
            tone="violet"
          />
        </div>
      </section>

      <section className="app-section" aria-label="Daily activity">
        <div className="app-section-head">
          <h2>Last 14 days</h2>
        </div>
        <div className="app-sparkline-slot">
          <Sparkline values={trend} color="var(--accent)" height={64} />
        </div>
        {/* Titulek osy: rozsah a soucet, jinak linka nema zadny kontext. */}
        <div className="activity-spark-caption">
          <span>{dny[0] + " - " + dny[dny.length - 1]}</span>
          <span>{trend.reduce((a, b) => a + b, 0) + " dated items"}</span>
        </div>
        {/* Audit fix: x-axis day labels - prvni/prostredni/posledni den, aby
            slo precist ke kterym dnum bumpy na lince patri. */}
        <div className="activity-spark-ticks" aria-hidden="true">
          <span>{dny[0].slice(5)}</span>
          <span>{dny[Math.floor(dny.length / 2)].slice(5)}</span>
          <span>{dny[dny.length - 1].slice(5)}</span>
        </div>
      </section>

      <section className="app-section" aria-label="Timeline">
        <div className="app-section-head">
          <h2>Timeline</h2>
        </div>
        {osa.length ? (
          <div className="app-list">
            {osa.map((p) => (
              <div className="app-list-item" key={p.id} style={{ minHeight: "var(--touch)" }}>
                <span
                  className={
                    "activity-source-chip activity-source-chip--" + p.source.toLowerCase()
                  }
                >
                  {p.source}
                </span>
                <span
                  className="app-list-main"
                  style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                >
                  {p.label}
                </span>
                <span className="app-list-value activity-row-date">{p.datum}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No dated milestones yet"
            detail="Jobs, tasks, and promises with a due date will appear here."
          />
        )}
      </section>
    </>
  );
}
