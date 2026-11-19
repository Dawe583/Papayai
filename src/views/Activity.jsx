/* D87 - Activity/Strain detail inspirovany Whoop. Vsechny hodnoty a data jen
   ze store.data, zadna vymyslena data. UI anglicky, komentare cesky. Zakazane
   pomlcky U+2010 az U+2015 a U+2212 ani CJK se do souboru nedostanou. */
import React from "react";
import { BriefcaseBusiness, CalendarClock, StickyNote } from "lucide-react";
import { useStore } from "../data/store";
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

// Datum z db je RRRR-MM-DD nebo ISO timestamp, prvních 10 znaku staci.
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

// Faze muze chybet nebo byt retezcem, bezpecny prevod.
function cisloFaze(job) {
  const f = Number(job && job.faze);
  return Number.isFinite(f) ? f : 0;
}

// Poslednich 'pocet' dnu od nejstarsiho po dnes, kazdy jako RRRR-MM-DD.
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
function denniAktivita(jobs, notes, deadlines, dny) {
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
  for (const n of notes) pricist(n && n.cas);
  for (const u of deadlines) pricist(u && u.deadline);
  return hodnoty;
}

// Vsechny datovane zaznamy serazene sestupne; zdroj radku je take vystupem.
function casovaOsa(jobs, notes, deadlines) {
  const polozky = [];
  for (const n of notes) {
    const cas = Date.parse(n && n.cas);
    if (!Number.isFinite(cas)) continue;
    polozky.push({
      id: "note-" + String((n && n.id) || cas),
      datum: den(n.cas),
      label: String(
        prvni(n, "text", "poznamka", "note", "content", "prepis") || "Untitled note"
      ),
      source: "Note",
      cas,
    });
  }
  for (const j of jobs) {
    const datum = den(j && j.termin);
    const cas = Date.parse(datum);
    if (!datum || !Number.isFinite(cas)) continue;
    polozky.push({
      id: "job-" + String((j && j.id) || datum),
      datum,
      label: String(prvni(j, "nazev", "title", "name") || "Untitled job"),
      source: "Job",
      cas,
    });
  }
  for (const u of deadlines) {
    const datum = den(u && u.deadline);
    const cas = Date.parse(datum);
    if (!datum || !Number.isFinite(cas)) continue;
    polozky.push({
      id: "task-" + String((u && u.id) || datum),
      datum,
      label: String(prvni(u, "nazev", "text", "title", "ukol") || "Untitled task"),
      source: "Task",
      cas,
    });
  }
  polozky.sort((a, b) => b.cas - a.cas);
  return polozky.slice(0, 20);
}

export default function Activity() {
  const { data, configured } = useStore();

  const jobs = aktivni(data && data.jobs);
  const notes = aktivni(data && data.notes);
  const deadlines = aktivni(data && data.deadlines);

  const tydnyZacatek = zacatekOkna(7);
  const dnesniKlic = dnes();
  // Hotova prace: faze >= 5 a datum spada do poslednich sedmi dni.
  const hotoveJobs = jobs.filter((j) => {
    if (cisloFaze(j) < 5) return false;
    const datum = den(j.termin);
    return Boolean(datum) && datum >= tydnyZacatek && datum <= dnesniKlic;
  }).length;
  const hotoveUkoly = deadlines.filter((u) => Boolean(u && u.hotovo)).length;
  const pocetPoznamek = notes.length;

  const dny = posledniDny(14);
  const trend = denniAktivita(jobs, notes, deadlines, dny);
  const osa = casovaOsa(jobs, notes, deadlines);

  const celkemZaznamu = jobs.length + notes.length + deadlines.length;
  const prazdno = !configured || celkemZaznamu === 0;

  if (prazdno) {
    return (
      <section className="app-section">
        <EmptyState
          title="No activity yet."
          detail="Connect Supabase or capture a note, job, or task to see your activity."
        />
      </section>
    );
  }

  return (
    <>
      <section className="app-section" aria-label="Activity overview">
        <div className="app-hero">
          <BigNumber
            icon={BriefcaseBusiness}
            label="Jobs finished this week"
            value={hotoveJobs}
            hint="Phase 5 and later"
            tone="lime"
          />
          <BigNumber
            icon={CalendarClock}
            label="Tasks done"
            value={hotoveUkoly}
            hint="Marked as done"
            tone="cyan"
          />
          <BigNumber
            icon={StickyNote}
            label="Notes captured"
            value={pocetPoznamek}
            hint="All recorded notes"
            tone="violet"
          />
        </div>
      </section>

      <section className="app-section" aria-label="Daily activity">
        <div className="app-section-head">
          <h2>Last 14 days</h2>
        </div>
        <div className="app-sparkline-slot">
          <Sparkline values={trend} color="var(--accent-lime)" height={64} />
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
                <span className="app-label">{p.source}</span>
                <span
                  className="app-list-main"
                  style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                >
                  {p.label}
                </span>
                <span className="app-list-value">{p.datum}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No activity yet."
            detail="Dated notes, jobs, and tasks will appear here."
          />
        )}
      </section>
    </>
  );
}
