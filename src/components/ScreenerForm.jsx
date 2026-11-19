/* D89 - screener formular: sest prahovych poli a tlacitko Reset.
   UI anglicky, komentare cesky bez diakritiky. Zadne zakazane pomlcky ani CJK,
   vsechny znaky jsou ASCII. Ciselna pole drzi textovy stav, aby slo psat
   zaporna a desetina cisla; do onChange jde vzdy cislo nebo null. */
import { useState } from "react";
import { SCREENER_DEFAULTS } from "../data/screener";

/* Konfigurace ciselnych poli: klic v datech a anglicky popisek v UI. */
const NUMERIC_FIELDS = [
  { key: "minCap", label: "Min market cap" },
  { key: "maxCap", label: "Max market cap" },
  { key: "minVolume", label: "Min 24h volume" },
  { key: "minChange24h", label: "Min 24h change (%)" },
  { key: "maxChange24h", label: "Max 24h change (%)" },
];

/* Zobrazeni hodnoty v poli: null a undefined se jevi jako prazdny text. */
function zobrazit(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

/* Prevod textu pole na cislo. Prazdno a neplatny vstup je null. */
function parsovat(text) {
  if (text.trim() === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/* Pocatecni textovy stav vsech ciselnych poli z predanych filtru. */
function pocatecniRaw(filters) {
  const stav = {};
  for (const pole of NUMERIC_FIELDS) {
    stav[pole.key] = zobrazit(filters ? filters[pole.key] : null);
  }
  return stav;
}

export default function ScreenerForm({ filters, onChange }) {
  /* Textovy stav je zdrojem zobrazeni, filtry v propu jsou zdrojem hodnot. */
  const [raw, setRaw] = useState(() => pocatecniRaw(filters));

  /* Zmena jednoho ciselneho pole: uprav text a emituj nove filtry. */
  const zmenitCislo = (key, text) => {
    setRaw((predchozi) => ({ ...predchozi, [key]: text }));
    onChange({ ...filters, [key]: parsovat(text) });
  };

  /* Reset vrati textova pole i emitovane filtry na vychozi hodnoty. */
  const resetovat = () => {
    setRaw(pocatecniRaw(SCREENER_DEFAULTS));
    onChange({ ...SCREENER_DEFAULTS });
  };

  const onlyPositive = !!(filters && filters.onlyPositive);

  return (
    <div className="screener-form">
      {NUMERIC_FIELDS.map((pole) => (
        <label className="screener-form__label" htmlFor={`screener-${pole.key}`} key={pole.key}>
          {pole.label}
          <input
            id={`screener-${pole.key}`}
            className="screener-form__input"
            type="number"
            step="any"
            value={raw[pole.key]}
            onChange={(event) => zmenitCislo(pole.key, event.target.value)}
          />
        </label>
      ))}

      <label className="screener-form__check" htmlFor="screener-only-positive">
        <input
          id="screener-only-positive"
          type="checkbox"
          checked={onlyPositive}
          onChange={(event) => onChange({ ...filters, onlyPositive: event.target.checked })}
        />
        Only positive 24h change
      </label>

      <button type="button" className="app-nav-btn" onClick={resetovat}>
        Reset filters
      </button>
    </div>
  );
}
