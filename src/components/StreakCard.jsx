/* D87 - streak karta. Pocet dnu je odvozen vyhradne z dat vlastnich poznimek. */
import React from "react";
import { Flame } from "lucide-react";

/* V datech neexistuji zadne socialni udaje: zadne avatary, zadne zebricky,
   zadne hodnoceni ani takzvan socialni dukaz. Karta proto ukazuje jen
   skutecny pocet po sob jdoucich dnu, ktere si uzivatel zapsal sam. */

/* Sestaveni lokalniho kalendarniho dne ve formatu RRRR-MM-DD. */
function denKlice(r, m, d) {
  return r + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}

/* Datum z db je bud RRRR-MM-DD, nebo ISO timestamp. Cisty datum bereme jako
   lokalni den, timestamp prevedeme na lokalni den podle strojoveho casu. */
function denZaznamu(hodnota) {
  if (typeof hodnota !== "string") return "";
  const cast = /^(\d{4})-(\d{2})-(\d{2})/.exec(hodnota);
  if (!cast) return "";
  const r = Number(cast[1]);
  const m = Number(cast[2]);
  const d = Number(cast[3]);
  if (!r || !m || !d) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(hodnota)) return denKlice(r, m, d);
  const datum = new Date(hodnota);
  if (Number.isNaN(datum.getTime())) return "";
  return denKlice(datum.getFullYear(), datum.getMonth() + 1, datum.getDate());
}

/* Streak musi koncit dnes, nebo vcera. Starsi posledni zaznam znamena 0. */
function vypocitejStreak(notes) {
  const dny = new Set();
  for (const n of notes) {
    const klic = denZaznamu(n && n.cas);
    if (klic) dny.add(klic);
  }
  if (dny.size === 0) return 0;

  const dnes = new Date();
  const dnesKlic = denKlice(dnes.getFullYear(), dnes.getMonth() + 1, dnes.getDate());
  const vcera = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate() - 1);
  const vceraKlic = denKlice(vcera.getFullYear(), vcera.getMonth() + 1, vcera.getDate());

  let kotevni;
  if (dny.has(dnesKlic)) kotevni = dnes;
  else if (dny.has(vceraKlic)) kotevni = vcera;
  else return 0;

  let pocet = 0;
  const kurzor = new Date(kotevni.getFullYear(), kotevni.getMonth(), kotevni.getDate());
  while (dny.has(denKlice(kurzor.getFullYear(), kurzor.getMonth() + 1, kurzor.getDate()))) {
    pocet += 1;
    kurzor.setDate(kurzor.getDate() - 1);
  }
  return pocet;
}

export default function StreakCard({ notes }) {
  const seznam = Array.isArray(notes) ? notes : [];
  const streak = vypocitejStreak(seznam);
  const popisek = streak === 1 ? "Day streak" : "Days";

  if (streak === 0) {
    return (
      <div className="streak-card" aria-label="No active streak">
        <Flame
          className="streak-card__icon"
          size={28}
          style={{ color: "var(--accent-lime)" }}
          aria-hidden="true"
        />
        <div className="streak-card__body">
          <div className="streak-card__label">Start a streak by capturing a thought</div>
        </div>
      </div>
    );
  }

  return (
    <div className="streak-card" aria-label={streak + " day streak"}>
      <Flame
        className="streak-card__icon"
        size={28}
        style={{ color: "var(--accent-lime)" }}
        aria-hidden="true"
      />
      <div className="streak-card__body">
        <div className="streak-card__number">{streak}</div>
        <div className="streak-card__label">{popisek}</div>
      </div>
    </div>
  );
}
