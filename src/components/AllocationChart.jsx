/* D89 - donut graf alokace portfolia. Vykresli jen predane rady s kladnou
   hodnotou, zadne vymyslene udaje. UI anglicky, komentare cesky. Zadne
   zakazane pomlcky ani CJK. Barvy jen z design tokenu. */
import { compact, percent } from "../data/format";
import EmptyState from "./EmptyState";

/* Paleta Apple tokenu bez zelene, kazdy usek ma odlisny odstin. */
const PALETA = [
  "var(--accent)",
  "var(--accent-violet)",
  "var(--accent-cyan)",
  "var(--warning)",
  "var(--danger)",
];

/* Souradnice kruhu ve viewBoxu 120x120. Vnitrenti polomer dela z kruhu
   donut, do jehoz diry se vejde celkova hodnota. */
const STRED = 60;
const VNEJSI = 50;
const VNITRNI = 32;
const POLOMER = (VNEJSI + VNITRNI) / 2;
const OBVOD = 2 * Math.PI * POLOMER;

/* Z pole radek vybereme jen ty s konecnou kladnou hodnotou. Chybejici
   symbol nahradime otaznikem, aby legenda zustala ctena. */
function platneRady(rows) {
  if (!Array.isArray(rows)) return [];
  const vysledek = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const value = Number(row.value);
    if (!Number.isFinite(value) || value <= 0) continue;
    const symbol = row.symbol == null || row.symbol === "" ? "?" : String(row.symbol);
    vysledek.push({ symbol, value });
  }
  return vysledek;
}

export default function AllocationChart({ rows }) {
  const rady = platneRady(rows);

  /* Bez pouzitelnych dat zadny graf ani legenda, jen stavovy text. */
  if (rady.length === 0) {
    return (
      <EmptyState
        title="No allocation data."
        detail="Holdings with a positive value will appear here."
      />
    );
  }

  const total = rady.reduce((suma, r) => suma + r.value, 0);

  /* Podil kazdeho radku a kumulativni zacatek pro posun useku na obvodu. */
  let zacatek = 0;
  const casti = rady.map((r, i) => {
    const pct = (r.value / total) * 100;
    const cast = { ...r, pct, zacatek, barva: PALETA[i % PALETA.length] };
    zacatek += pct;
    return cast;
  });

  /* Popisek pro asistivni techniku vsechne radky i celkem. */
  const popis = "Allocation: " + casti.map((c) => c.symbol + " " + percent(c.pct, 1)).join(", ") + ". Total " + compact(total) + ".";

  /* Textovy souhrn: nejvetsi pozice a celkova hodnota. */
  const nejvetsi = casti.reduce((a, b) => (b.pct > a.pct ? b : a), casti[0]);
  const souhrn =
    "Allocation summary: " +
    casti.length +
    " holdings, largest " +
    nejvetsi.symbol +
    " at " +
    percent(nejvetsi.pct, 1) +
    ", total " +
    compact(total) +
    ".";

  return (
    <div
      className="allocation-chart ac-legend"
    >
      <svg
        viewBox={`0 0 ${STRED * 2} ${STRED * 2}`}
        width="160"
        height="160"
        role="img"
        aria-label={popis}
        className="ac-fixed"
      >
        {/* Otoceni o -90 stupnu zacina prvni usek nahoru. */}
        <g transform={`rotate(-90 ${STRED} ${STRED})`}>
          {casti.map((c, i) => {
            /* Mezera 2.5 jednotky mezi useky - oddelene segmenty ctou lip
               nez souvisly prstenec. Ochrana proti zapornym delkam u malych
               podilu, kde by mezera prekryla cely usek. */
            const plna = (c.pct / 100) * OBVOD;
            const mezera = casti.length > 1 ? 2.5 : 0;
            const delka = Math.max(plna - mezera, plna > 1.5 ? 0.8 : 0);
            return (
              <circle
                key={c.symbol + "-" + i}
                cx={STRED}
                cy={STRED}
                r={POLOMER}
                fill="none"
                stroke={c.barva}
                strokeWidth={VNEJSI - VNITRNI}
                strokeDasharray={`${delka} ${OBVOD - delka}`}
                strokeDashoffset={-((c.zacatek / 100) * OBVOD - mezera / 2)}
              />
            );
          })}
        </g>
        <text
          x={STRED}
          y={STRED - 4}
          textAnchor="middle"
          className="ac-axis"
        >
          Total
        </text>
        <text
          x={STRED}
          y={STRED + 14}
          textAnchor="middle"
          className="ac-label"
        >
          {compact(total)}
        </text>
      </svg>
      <div className="ac-list">
        {casti.map((c, i) => (
          <div key={c.symbol + "-" + i} className="ac-item">
            <span
              aria-hidden="true"
              style={{ width: 10, height: 10, borderRadius: 2, background: c.barva, flex: "0 0 auto" }}
            />
            <span>{c.symbol}</span>
            <span className="ac-pct">{percent(c.pct, 1)}</span>
          </div>
        ))}
      </div>
      {/* Textova alternativa grafu pro ctecky a export. */}
      <p className="sr-only">{souhrn}</p>
      <table className="sr-only">
        <caption>Portfolio allocation by symbol</caption>
        <thead>
          <tr><th scope="col">Symbol</th><th scope="col">Value</th><th scope="col">Share</th></tr>
        </thead>
        <tbody>
          {casti.map((c, i) => (
            <tr key={c.symbol + "-" + i}>
              <th scope="row">{c.symbol}</th>
              <td>{compact(c.value)}</td>
              <td>{percent(c.pct, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
