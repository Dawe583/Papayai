/* D88 - kompaktni dlazdice statistiky. Vykresli jen predana data, nic nevymysli.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */

/* Odstin dlazdice podle metriky. */
const TONE_CLASS = {
  lime: "stat-tile--lime",
  blue: "stat-tile--lime",
  cyan: "stat-tile--cyan",
  violet: "stat-tile--violet",
  amber: "stat-tile--amber",
};

export default function StatTile({ label, value, hint, tone }) {
  const toneClass = TONE_CLASS[tone] || "";
  const tileClass = ["stat-tile", toneClass].filter(Boolean).join(" ");

  return (
    <div className={tileClass}>
      <div className="stat-tile__label app-label">{label}</div>
      <div className="stat-tile__value app-kpi-value">{value}</div>
      {hint ? <div className="stat-tile__hint app-kpi-hint">{hint}</div> : null}
    </div>
  );
}
