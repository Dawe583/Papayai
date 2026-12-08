/* D87 - univerzalni karta. Spolecny zaklad pro KPI a obsahove karty.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */

/* Odstin karty podle metriky. */
const TONE_CLASS = {
  lime: "stat-card--lime",
  blue: "stat-card--lime",
  cyan: "stat-card--cyan",
  violet: "stat-card--violet",
  amber: "stat-card--amber",
};

/* V2 - karta je dotazovaci kontejner: container queries uvnitr karty
   se ridi sirkou karty, ne sirkou okna. Container-name je v cards.css. */
const CQ_STYLE = { containerType: "inline-size" };

export default function Card({ title, subtitle, children, tone, icon: Icon, actions, className }) {
  const toneClass = TONE_CLASS[tone] || "";
  const cardClass = ["stat-card", "app-card", toneClass, className].filter(Boolean).join(" ");

  /* Hlavicka jen kdyz je co zobrazit: ikona, nadpis nebo akce. */
  const hasHead = Boolean(title || Icon || actions);

  return (
    <div className={cardClass} style={CQ_STYLE}>
      {hasHead ? (
        <div className="app-section-head">
          <div className="stat-card__label app-label">
            {Icon ? (
              <>
                <Icon size={14} aria-hidden="true" />{" "}
              </>
            ) : null}
            {title}
          </div>
          {actions ? <div className="app-controls">{actions}</div> : null}
        </div>
      ) : null}

      {/* Podnadpis ma sekundarni barvu textu. */}
      {subtitle ? <div className="stat-card__hint app-kpi-hint">{subtitle}</div> : null}

      {children}
    </div>
  );
}
