import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { EmptyState, MetricRow, MetricCard, Table, ChartFrame } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

// S3: Runway pocita z D.vyhled(), tedy ze stejne simulace jako Scenarios.
// Zadny novy vzorec, zadny ulozeny odhad. Bez zustatku se zavira pouze
// hodnoty, ne vymysleny runway (data.js:3635-3696). D.vyhled() vraci
// mesice i tak, ale zustatek a datum pruseciku jsou null, takze se
// tyto dve hodnoty nesmi nikdy ukazat jako cislo.

const MONTH_FORMATTER = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Runway data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function monthLabel(value) {
  return MONTH_FORMATTER.format(value);
}

function readModel() {
  const D = data();
  const forecast = D.vyhled();
  const openingBalance = Number(D.db.nastaveni?.zustatek) || 0;
  let scale = 1;
  forecast.mesice.forEach((month) => {
    scale = Math.max(scale, Number(month.prijem) || 0, Number(month.odtok) || 0);
  });
  return { forecast, openingBalance, scale };
}

function runwayLabel(forecast) {
  if (!forecast.maZustatek) return "Set opening balance";
  if (forecast.runwayDnu === null) return "Beyond 12 months";
  return `${forecast.runwayDnu} days`;
}

/* D79: jeden vizualni slovnik pro celou obrazovku. money.css je sdilena
   petic money pracovnich prostoru a vlastni ji cizi uzel, proto se vse,
   co je specificke pro Runway, resi zde pres --apa-* tokeny z tokens.css.
   Zadna nova barva, zadny odstup mimo zebrik, zadny Liquid Glass v
   obsahove vrstve (HIG materials: sklo patri na navigaci, ne na kartu).
   Typografie 11/13/15/20/28 px a vahy 400/500/600 (tokens.css:97-108).
   44 px cil a kruh fokusu uz nesou sdilene komponenty: Controls.jsx drzi
   --apa-touch na tlacitku, data.css:618-625 da kruh vsem datovym castem
   vcetne summary. Tady se proto zadny novy fokusni prepis nepridava. */
const STILY = {
  minWidth: 0,
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",

  // Mikronapis drzi 11 px/600 v akcentu. Uppercase a letter-spacing
  // ponechavame z money.css:38-44: zmena sirky by posunula zmerene snimky
  // D78 a vyvolala by ZNOVU, ne rucni prepis latky.
  "& .money-eyebrow": {
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .money-title": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .money-intro": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },

  // Horizont: cislo i slovo nese akcent, vedlejsi udaje jsou sekundarni.
  // Vsechny MUI Typography maji vlastni font-family, proto ji zapisujeme
  // vyslovne, ne spoleham na dedeni z korenu.
  "& .money-horizon-label, & .money-crossing, & .money-caption": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },
  // Hlavni odpoved nesmi byt mensi nez duplikat v metricce (ta ma 28 px
  // z data.css:328). 28 px je token xl, slovo se zalomi misto pretani.
  "& .money-value": {
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  // line-height:1 je mechanika valce (pohyb.css:490-505), ne sazba:
  // translateY(-N em) by se pri jinem prokladu sesypal.
  "& .money-horizon": {
    color: "var(--apa-accent)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: 1,
  },
  "& .money-horizon-limit": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-medium)",
    lineHeight: "var(--apa-line-tight)",
  },

  /* D80: pretek nasel 4 radky tridy A ve vyhledu, vsechny "From Settings"
     (.pap-data-metric__hint) na 402 ve dvou kuzich a obou stavech. Em-box
     hintu stoji na okraji okna (y 873 proti 874), .app jej orezava a 91 %
     pismu zustava pod ryskou. Pouzivame stejny zpusob zkraceni jako
     k-chip-label (Calendar.jsx:198-203): minWidth 0, overflow hidden,
     ellipsis a nowrap. Text ma 99 bodu a do 304 se vejde, takze se nic
     nezmizi; data-p="zustatek" i odometr zustavaji netknute. */
  '& [data-p="zustatek"] .pap-data-metric__hint': {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  // Grafy: prijem a kumulovana hotovost jsou akcent, odtok a popisky
  // sekundarni barva. Zadny raw hex, zadny gradient, zadny stin.
  "& .money-bars rect:not(.money-bars-muted)": { fill: "var(--apa-accent)" },
  // 0,7 je minimum, pri nemz je odtokova cast jeste nad 3:1 vuci plose
  // (den cca 3,8:1, noc cca 5,6:1); puvodnich 0,45 melo 2,6:1 v dni.
  "& .money-bars .money-bars-muted": { fill: "var(--apa-text-secondary)", opacity: 0.7 },
  "& .money-line polyline": { fill: "none", stroke: "var(--apa-accent)", strokeWidth: 2 },
  "& .money-line .money-line-muted": { fill: "var(--apa-accent)", opacity: 0.12 },
  /* D80-navrat: pretek zaznamenal 24 nove klice tridy A na vyhledu: popisky
     mesicu v SVG <text class="money-label"> sedely na spodni hrane .app
     (zmereno y 1023 proti 1024 pri sirce 768, 87 % pismu pod ryskou). SVG
     text neumoznuje CSS ellipsis, proto se popisky vraceji do HTML rady pod
     pruhy. Kazdy mesic ma bunu se stejnou sirkou jako krok osy (flex 1 1 0),
     takze sedi pod svym sloupcem. minWidth 0, overflow hidden, ellipsis a
     nowrap jsou schvaleny zpusob zkraceni (pretek.js:335,375); vsech dvanact
     nazvu zustava v DOM, zadny se neskriva ani nemizi. */
  "& .money-labels": {
    display: "flex",
    flexWrap: "nowrap",
    gap: 0,
    minWidth: 0,
    overflow: "hidden",
  },
  "& .money-label": {
    color: "var(--apa-text-secondary)",
    fill: "var(--apa-text-secondary)",
    flex: "1 1 0",
    fontSize: "var(--apa-font-size-xs)",
    fontVariantNumeric: "tabular-nums",
    lineHeight: "var(--apa-line-tight)",
    minWidth: 0,
    overflow: "hidden",
    textAlign: "center",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  // Sekce a poznamka: hierarchie 20/15/13 px misto puvodnich MUI h5/body2.
  "& .money-section-title": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .money-section-intro": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },
  "& .money-note": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },

  // Pevny kontrakt s branou vzhled a projdi: odometr drzi data-odo a kola
  // .col, table zustava v DOM i na telefonu a sest sloupcu se smi posouvat.
  // Tento blok je puvodni oprava preteku 311 -> 0 px na 390 bodech (viz
  // komentar u navratu nize); zadne z techto peti hodnot se nemeni.
  "& .pap-data-table": { overflow: "visible" },
  "& .pap-data-table__scroll": {
    display: "block",
    maxHeight: "none",
    overflowX: "auto",
    overflowY: "visible",
  },
  "& .pap-data-table__list": { display: "none" },

  // 402 az 1920: text se zalamuje misto pretani, horizon row se na telefonu
  // rozklada do dvou radku. money.css uz ridi sloupce metrik a grafu.
  "@media (max-width: 599.95px)": {
    "& .money-header-actions": { alignItems: "flex-start" },
    "& .money-horizon-row": { flexWrap: "wrap" },
  },
};

// Brana vzhled cte [data-p="tydnu"] a pocita .col: odometr drzi cil v
// dataset.odo, stejne jako Pohyb.odometr (pohyb.js:216). Stavime tento DOM
// z D.vyhled() bez animace, aby React pri prekresleni nerozbil kola. Kdyz
// prusecik neexistuje, ukazeme slovo, ne vymysleny pocet tydnu.
// Bez zustatku neni "Over a year" pravdivy udaj, ale odhad: simulace by
// vypadala jako dlouhy horizont, i kdyz data.js:3623-3628 vypocet vypnul.
// Bez zustatku proto stoji vlastni slovo a odometr zustava slovni i nadale.
// Kolecka maji dvanact cislic na sloupec: bez role img by je ctecka cetla
// jako 12 cisel misto jednoho poctu tydnu. .col a data-odo zustavaji pro
// vzhled-test.js:1100-1111 netknute.
const ODO_REEL = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

function HorizonOdometer({ weeks, noBalance = false }) {
  if (noBalance) {
    return <span className="money-horizon-limit" data-p="tydnu">Balance needed</span>;
  }
  if (weeks === null || weeks === undefined || !Number.isFinite(Number(weeks))) {
    return <span className="money-horizon-limit" data-p="tydnu">Over a year</span>;
  }
  const text = String(weeks);
  return (
    <span className="odo money-horizon" data-p="tydnu" data-odo={text}
      role="img" aria-label={`${text} weeks to zero`}>
      {text.split("").map((char, index) => /\d/.test(char) ? (
        <span className="d" key={index} data-p={Number(char) + 1} aria-hidden="true">
          <span className="col" style={{ transform: `translateY(-${Number(char) + 1}em)` }}>
            {ODO_REEL.map((digit, slot) => <i key={slot}>{digit}</i>)}
          </span>
        </span>
      ) : (
        <span className="d sep" key={index} aria-hidden="true">{char}</span>
      ))}
    </span>
  );
}

/* Audit 245/35 V2 a V3: puvodni viewBox 480 x 120 se pri CSS sirce 100 %
   a preserveAspectRatio none roztahoval jinak v ose X a jinak v ose Y.
   Merna sirka SVG dava viewBox 1:1 s CSS pixelovym prostorem, takze rx=2
   zustava kruhove a strokeWidth=2 ma stejnou tloustku na 402 i 1440.
   Popisky ziji v HTML rade pod SVG a jejich bunky maji stejnou sirku jako
   krok osy (flex 1 1 0), proto sedi pod svym sloupcem a SVG zustava bez textu.
   ResizeObserver cte jen CSS sirku svg (width:100 %),
   zpetna vazba neexistuje, useLayoutEffect zabrani natazenemu prvnimu
   snimku. Fallback 480 je puvodni sirka viewBoxu, ne vymysleny udaj. */
function usePlotWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(480);
  useLayoutEffect(() => {
    const svg = ref.current;
    if (!svg || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect?.width || 0);
      if (next > 0) setWidth(next);
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// Dve series v jednom sloupci: prijem a odtok. Vlastni SVG, zadny
// Highcharts kod (17b-motion-charts.md:166-181). Bez animace. Barvy
// resi STILY vyse pres --apa-* tokeny, DOM a data-s3-forecast-bars zustava.
const BAR_WIDTH = 10;

function PairedBars({ months, scale, plotRef, plotWidth }) {
  const step = plotWidth / Math.max(months.length, 1);
  return (
    <svg ref={plotRef} className="money-bars" viewBox={`0 0 ${plotWidth} 120`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true" focusable="false" data-s3-forecast-bars>
      {months.map((month, index) => {
        const income = Math.max(0, Number(month.prijem) || 0);
        const outflow = Math.max(0, Number(month.odtok) || 0);
        const incomeHeight = Math.max(income ? 3 : 0, income / scale * 90);
        const outflowHeight = Math.max(outflow ? 3 : 0, outflow / scale * 90);
        const center = index * step + step / 2;
        return (
          <g key={`${month.mesic.getFullYear()}-${month.mesic.getMonth()}`}>
            <rect x={center - BAR_WIDTH - 1} y={100 - incomeHeight} width={BAR_WIDTH} height={incomeHeight} rx={2} />
            <rect x={center + 1} y={100 - outflowHeight} width={BAR_WIDTH} height={outflowHeight} rx={2}
              className="money-bars-muted" />
          </g>
        );
      })}
    </svg>
  );
}

function ClosingLine({ months, plotRef, plotWidth }) {
  const body = months.filter((month) => month.zustatek !== null && month.zustatek !== undefined);
  if (!body.length) {
    // Sdilena EmptyState drzi stejny tichy symbol a roli status jako zbytek
    // appky (Data.jsx:416-452). Puvodni volny Typography nemel ikonu ani roli.
    // Vetu ponechavame doslovne, zadne nove obchodni data nevznikaji.
    return (
      <EmptyState icon="wallet" live compact
        title="Set an opening balance to draw the closing cash line." />
    );
  }
  const values = body.map((month) => Number(month.zustatek) || 0);
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const span = max - min || 1;
  const step = plotWidth / Math.max(months.length, 1);
  const points = body.map((month, index) => {
    const y = 100 - (Number(month.zustatek) - min) / span * 90;
    return `${index * step + step / 2},${y}`;
  }).join(" ");
  return (
    <svg ref={plotRef} className="money-line" viewBox={`0 0 ${plotWidth} 120`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true" focusable="false" data-s3-closing-line>
      <polygon points={`${step / 2},100 ${points} ${(body.length - 1) * step + step / 2},100`} className="money-line-muted" />
      <polyline points={points} />
    </svg>
  );
}

export function RunwayWorkspace() {
  const [model, setModel] = useState(readModel);
  const [barsRef, barsWidth] = usePlotWidth();
  const [lineRef, lineWidth] = usePlotWidth();
  const [balanceDraft, setBalanceDraft] = useState(() => String(Number(data().db.nastaveni?.zustatek) || ""));
  const [error, setError] = useState("");

  useEffect(() => subscribeDataChanged(() => {
    const next = readModel();
    setModel(next);
    setBalanceDraft(String(next.openingBalance || ""));
  }), []);

  const saveBalance = (event) => {
    event.preventDefault();
    const amount = Number(String(balanceDraft).replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a positive balance. Zero means no opening balance in the forecast.");
      return;
    }
    data().nastav("zustatek", Math.round(amount));
    const next = readModel();
    setModel(next);
    setBalanceDraft(String(next.openingBalance));
    setError("");
  };

  const { forecast } = model;
  const crossing = forecast.maZustatek && forecast.doKdy
    ? `${data().datum(data().den(forecast.doKdy))}`
    : "";
  const deficitMonths = forecast.mesice.filter((month) => month.podOdtokem).length;

  const monthColumns = [
    { key: "label", label: "Month", rowHeader: true },
    { key: "income", label: "Income (Kč)", numeric: true, render: (row) => money(row.prijem) },
    { key: "certain", label: "Committed (Kč)", numeric: true, render: (row) => money(row.jiste) },
    { key: "weighted", label: "Weighted (Kč)", numeric: true, render: (row) => money(row.vazene) },
    { key: "outflow", label: "Outflow (Kč)", numeric: true, render: (row) => money(row.odtok) },
    {
      key: "closing", label: "Closing (Kč)", numeric: true,
      render: (row) => row.zustatek === null ? "Not calculated" : money(row.zustatek),
    },
  ];

  // shoda 402 proti 1440: Table v Data.jsx drží v DOM tabulku i kompaktní
  // seznam; stejné CSS display už drží tentýž DOM a viditelnost na obou
  // šířkách. Ořez max-height:420px ponechával vidět jen 8 řádků tabulky
  // proti 11 na 1440 (změřeno 17. 11. 2026), proto max-height:none.
  // Šest sloupců však měří 652 px a původní overflow:visible z kontejneru
  // odstranil i vodorovné ohraničení: při 390 bodech tabulka přetékala
  // pracovní prostor o 311 px (scratchpad 171). overflow-x:auto vrací
  // vodorovný posun, max-height:none nadále drží všech 12 řádků viditelných
  // (změřeno 311 na 0 px, 13 řádků v rámečku); data a částky zůstávají.
  // Audit 245/35 V1: AppShell drzi jediny main (AppShell.jsx:439-446),
  // koren workspace nesmi byt dalsi. div s role=region a jmenem kopiruje
  // vzor Growth.jsx:60-61, Github.jsx:75 a Onboarding.jsx:17. data-view,
  // data-p, data-ui i data-runway-opening-balance zustavaji netknute.
  return (
    <Box component="div" role="region" aria-label="Runway" className="money-workspace money-runway"
      sx={STILY}
      data-view="vyhled" data-p="vyhled" data-ui="runway-workspace"
      data-runway-opening-balance={model.openingBalance}>
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, forward forecast
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Runway</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            A month by month projection from current cash, expected receipts, recurring costs, tax and VAT.
          </Typography>
        </div>
        <Box className="money-header-actions" data-p="runway">
          <Typography component="span" variant="body2" color="text.secondary"
            className="money-horizon-label">
            {forecast.maZustatek ? "Estimated time to zero" : "Opening balance required"}
          </Typography>
          {/* Slovo se meni po ulozeni zustatku. aria-live ho oznami samostatne,
              aby ctecka necetla cely odometr pri kazdem prepoctu. */}
          <Typography component="strong" className="money-value" variant="h5"
            aria-live="polite" aria-atomic="true">
            {runwayLabel(forecast)}
          </Typography>
          <div className="money-horizon-row">
            <HorizonOdometer weeks={forecast.runwayTydnu} noBalance={!forecast.maZustatek} />
            {forecast.runwayTydnu !== null && forecast.runwayTydnu !== undefined && (
              // Popisek je pro zrak; ctecka uz cte celou vetu z aria-label
              // odometru, bez toho by slysela "N weeks weeks to zero".
              <Typography component="span" variant="caption" color="text.secondary" className="money-caption" aria-hidden="true">weeks to zero</Typography>
            )}
          </div>
          {crossing && (
            <Typography component="span" variant="caption" color="text.secondary" className="money-crossing">
              Estimated crossing date: {crossing}
            </Typography>
          )}
        </Box>
      </header>

      {/* Pojmenovany formular: bez nazvu je pro ctecku jen soubor poli. */}
      <Box component="form" className="money-section" onSubmit={saveBalance} data-p="vyzva"
        aria-label="Opening balance for the forecast">
        <div className="money-form-grid">
          {/* Chyba patri k poli, ne do oddeleneho alertu: Controls.TextField
              ji pres aria-describedby a aria-invalid spoji se vstupem
              (Controls.jsx:197-227). Pri oprave textu chyba zmizi hned. */}
          <TextField label="Current account balance" inputMode="decimal" value={balanceDraft}
            error={error || undefined}
            onChange={(event) => {
              setBalanceDraft(event.target.value);
              if (error) setError("");
            }}
            helperText="The forecast starts here. It does not change recorded cash or invoices."
            inputProps={{ "data-runway-balance-input": true }} />
          <Box className="money-header-actions">
            {/* --apa-touch = 44 px (tokens.css:36). Sdileny Controls uz cil drzi
                pres svou CSS, token drzi stejnou hodnotu na jednom miste. */}
            <Button type="submit" data-runway-update-balance
              sx={{ minHeight: "var(--apa-touch)" }}>Update forecast</Button>
          </Box>
        </div>
        {/* Informace neni chyba: polite misto assertive, aby ctecka neprerusila
            cteni. Scenarios.jsx:149 uz stejny urgenty pouziva. */}
        {!forecast.maZustatek && (
          <UiAlert severity="info" urgency="status" className="money-error">
            No opening balance is recorded. Income and outflow stay visible, but projected cash and a runway date are withheld.
          </UiAlert>
        )}
      </Box>

      <MetricRow>
        <Box data-p="runwayDnu">
          <MetricCard label="Runway" value={runwayLabel(forecast)}
            hint={forecast.runwayTydnu === null ? "No crossing inside the model" : `${forecast.runwayTydnu} weeks`} />
        </Box>
        <Box data-p="zustatek">
          <MetricCard label="Opening balance" value={model.openingBalance ? money(model.openingBalance) : "Not recorded"}
            unit={model.openingBalance ? "Kč" : undefined} hint="From Settings" />
        </Box>
        <Box data-p="jiste">
          <MetricCard label="Committed" value={money(forecast.jisteCelkem)} unit="Kč"
            hint="Certain income in the pipeline" />
        </Box>
        <Box data-p="vazene">
          <MetricCard label="Weighted" value={money(forecast.vazeneCelkem)} unit="Kč"
            hint="Probability weighted pipeline" />
        </Box>
        <Box data-p="odtok">
          <MetricCard label="Monthly outflow" value={money(forecast.odtok.celkem)} unit="Kč"
            hint="Costs, drawings, tax and VAT" />
        </Box>
      </MetricRow>

      <Box className="money-charts">
        <Box className="money-chart" data-p="pruh">
          <ChartFrame title="Income against outflow"
            caption="Twelve month horizon, first bar is the current month"
            units="Kč"
            series={[{ key: "income", label: "Forecast income" }, { key: "outflow", label: "Outflow" }]}
            points={forecast.mesice.map((month) => ({
              label: monthLabel(month.mesic),
              income: money(month.prijem),
              outflow: money(month.odtok),
            }))}
            textAlternative={`Forecast income is compared with monthly outflow in each of the next twelve months. ${deficitMonths} months have income below outflow. Exact amounts are in the table below.`}>
            <div className="money-plot-body">
              <PairedBars months={forecast.mesice} scale={model.scale}
                plotRef={barsRef} plotWidth={barsWidth} />
              <div className="money-labels">
                {forecast.mesice.map((month) => (
                  <span className="money-label" key={`${month.mesic.getFullYear()}-${month.mesic.getMonth()}`}>
                    {month.popisek}
                  </span>
                ))}
              </div>
            </div>
          </ChartFrame>
        </Box>
        <Box className="money-chart" data-p="dira">
          <ChartFrame title="Projected closing cash"
            caption="Simulated balance at the end of each month"
            units="Kč" series={[{ key: "closing", label: "Closing cash" }]}
            empty={!forecast.maZustatek}
            emptyText="Set an opening balance in the form above to draw this chart."
            points={forecast.mesice.map((month) => ({
              label: monthLabel(month.mesic),
              closing: month.zustatek === null ? "Not calculated" : money(month.zustatek),
            }))}
            textAlternative={forecast.maZustatek
              ? `The simulated account balance starts at ${money(model.openingBalance)} and crosses zero ${
                forecast.runwayDnu === null ? "after the twelve month horizon" : `in ${forecast.runwayDnu} days`
              }. Exact monthly balances are in the table below.`
              : "No closing cash is drawn because no opening balance is recorded."}>
            <ClosingLine months={forecast.mesice} plotRef={lineRef} plotWidth={lineWidth} />
          </ChartFrame>
        </Box>
      </Box>

      <Box className="money-section" data-p="pipeline">
        <div className="money-section-head">
          <Typography component="h2" variant="h5" className="money-section-title">Monthly forecast</Typography>
          <Typography component="p" variant="body2" color="text.secondary" className="money-section-intro">
            Amounts in Kč. Committed and weighted are parts of income, not extra money.
          </Typography>
        </div>
        <Table caption="Twelve month forecast with amounts in Kč" columns={monthColumns}
          rows={forecast.mesice.map((month) => ({
            ...month,
            label: monthLabel(month.mesic),
          }))}
          rowKey={(row) => `${row.mesic.getFullYear()}-${row.mesic.getMonth()}`}
          emptyText="No forecast months." />
      </Box>

      <Typography component="p" variant="body2" color="text.secondary" className="money-note">
        Forecast, not a bank balance. Receipts come from issued invoices and the live job pipeline.
        Recurring outflow and tax use the shared data model. Actual records stay in Cash.
      </Typography>
    </Box>
  );
}

export default RunwayWorkspace;
