import { useEffect, useMemo, useState } from "react";
import { Box, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import { SegmentedControl } from "../components/Controls.jsx";
import { MetricRow, MetricCard, Table, ChartFrame, EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

// Brana hit namerila u razeni sloupcu 78x24 a 74x24 bodu. TableSortLabel
// v Data.jsx kresli 24 bodu, zvedame cil na 28 bez zmeny popisku a akci.
const VYSKA_CILU = { minHeight: 28 };

/* D79 kompletni vizualni prestavba, uzel A30. Vse nize cte jediny slovnik
   --apa-* z tokens.css; zadny raw hex a zadna hodnota mimo stupnici. Sdilene
   primitive (Controls.jsx, Data.jsx) uz jsou na tokenizerch, takze je z tohoto
   workspace doplnime na spolecnou geometrii a barvu stejne jako Cash.jsx.
   Kazda zmena, kterou brana meri (barva, polomer, typografie, odsazeni), je
   v reportu oznacena ZNOVU; rohatku rucne neprepisujeme. */

// Puvodni opravy preteku a shody 402 proti 1440 zustavaji doslovne. D79
// pridava tokenovy material tabulek a grafu a bezpecne oblasti telefonu.
const WORKSPACE_SX = {
  '& .pap-data-table': {
    overflow: 'visible',
    border: '1px solid var(--apa-separator)',
    borderRadius: 'var(--apa-radius-card)',
    backgroundColor: 'var(--apa-surface-2)',
  },
  '& .pap-data-table__scroll': { display: 'block', maxHeight: 'none', overflow: 'visible' },
  '& .pap-data-table__list': { display: 'none' },
  '& .pap-data-chart': {
    border: '1px solid var(--apa-separator)',
    borderRadius: 'var(--apa-radius-card)',
    backgroundColor: 'var(--apa-surface-2)',
  },
  // VYSKA_CILU (minHeight 28, :12) zustava nedotcen: drzi to brana hit.
  // Kresba 28, cil 44 pres neviditelny klikaci pseudoprvek; vzor
  // .q-vypinac v knihovne.css (apple-gate-hit.cjs:42-49 a :136-151).
  // Bez zmeny rozvrzeni: pseudoprvek je absolutni a nic nekresli.
  '& .pap-data-table__sort': {
    ...VYSKA_CILU,
    position: 'relative',
    '&::before': {
      content: '""',
      position: 'absolute',
      left: 0,
      width: '100%',
      top: '50%',
      height: 'var(--apa-touch)',
      transform: 'translateY(-50%)',
      pointerEvents: 'auto',
    },
  },
  // pretek f5 (18. 11. 2026): 8 x A na reportu pri 1440, ctyri textove uzly
  // popisku tabulky obou grafu ve dvou kuzich. Em-box popisku sedel na
  // y 899 az 910, okno i telo s overflow:hidden konci na 900, takze 90 %
  // inkoustu bylo pod hranou a nerolujici predec ho orezal (px 90 v JSON).
  // Popisek dostava min-width:0 a funkni vypustku, aby se pri nedostatku
  // sirky zkratil misto orezani; zadna hodnota, hook ani 44 se nemeni.
  '& .pap-data-chart__alt caption': {
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  p: { xs: 'var(--apa-s2)', sm: 'var(--apa-s3)' },
  pt: { xs: 'calc(var(--apa-s2) + var(--apa-safe-top))', sm: 'calc(var(--apa-s3) + var(--apa-safe-top))' },
  pb: { xs: 'calc(var(--apa-s2) + var(--apa-safe-bottom))', sm: 'calc(var(--apa-s3) + var(--apa-safe-bottom))' },
  pl: { xs: 'calc(var(--apa-s2) + var(--apa-safe-left))', sm: 'calc(var(--apa-s3) + var(--apa-safe-left))' },
  pr: { xs: 'calc(var(--apa-s2) + var(--apa-safe-right))', sm: 'calc(var(--apa-s3) + var(--apa-safe-right))' },
};

// MetricCard ma tokenovy papir v data.css:298-305; prepneme ho na flowsemantickou
// kartu --apa-* bez noveho vnitrniho odsazeni, aby se hodnota nezdvojila.
// shoda 402 proti 1440 (mereno 18. 11. 2026): bez minHeight mela karta
// 129.6 na telefonu (vlastni radek jednoslovpcoveho gridu) a 152.9 na stole
// (pet karet v jednom radku vytahnute na nejvyssi z nich). minHeight 160 drzi
// 160 na obou sirinkach; hodnoty, hinty i data-p hacky zustavaji viditelne.
const METRIKA_SX = {
  minWidth: 0,
  '& .pap-data-metric': {
    height: '100%',
    minHeight: 160,
    backgroundColor: 'var(--apa-surface-2)',
    borderColor: 'var(--apa-separator)',
    borderRadius: 'var(--apa-radius-card)',
  },
};

/* Stupnice D79: 11/13/15/20/28/34 px z tokens.css:97-102. MUI varianty drive
   drzely vlastni px, takze se report na telefonu a stole rozjel. */
const EYEBROW_SX = {
  textTransform: 'none',
  letterSpacing: 0,
  color: 'var(--apa-text-tertiary)',
  fontSize: 'var(--apa-font-size-sm)',
  fontWeight: 'var(--apa-weight-medium)',
};
const TITLE_SX = {
  m: 0,
  color: 'var(--apa-text)',
  fontSize: { xs: 'var(--apa-font-size-xl)', md: 'var(--apa-font-size-hero)' },
  fontWeight: 'var(--apa-weight-semibold)',
  lineHeight: 'var(--apa-line-tight)',
};
const INTRO_SX = {
  mt: 'var(--apa-s1)',
  maxWidth: '68ch',
  color: 'var(--apa-text-secondary)',
  fontSize: 'var(--apa-font-size-md)',
  lineHeight: 'var(--apa-line-loose)',
};
const SECTION_TITLE_SX = {
  m: 0,
  color: 'var(--apa-text)',
  fontSize: 'var(--apa-font-size-lg)',
  fontWeight: 'var(--apa-weight-semibold)',
  lineHeight: 'var(--apa-line-tight)',
};
const SECTION_INTRO_SX = {
  m: 0,
  color: 'var(--apa-text-secondary)',
  fontSize: 'var(--apa-font-size-md)',
  lineHeight: 'var(--apa-line-loose)',
};
const NOTE_SX = {
  m: 'var(--apa-s1) 0 0',
  maxWidth: '72ch',
  color: 'var(--apa-text-secondary)',
  fontSize: 'var(--apa-font-size-sm)',
  lineHeight: 'var(--apa-line-base)',
};

// S3: Report cte D.report(), D.obdobi(), D.obratObdobi() a D.nakladyObdobi().
// Lidi z GitHubu cte z window.Etalon.zvenku.tym(), stejne jako puvodni
// modul 75-report.js. Zadne jmeno, castka ani PR se nevymysli. Volba
// obdobi a cloveka je otazka na ted, ne ulozeny stav (75-report.js:244-247).

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Report data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function count(value) {
  return data().cislo(Number(value) || 0);
}

function team() {
  const z = window.Etalon?.zvenku;
  if (z && typeof z.tym === "function") return z.tym();
  return { kdy: "", od: "", dnu: 0, repa: [], lide: [], tydny: [], pr: [], sloucene: [], issues: [] };
}

// Dvojice se pocita presne jako v 75-report.js:383-443. Ucet se jmenuje
// clovekem, kdyz ho appka zna pres gh, jinak zustane holym jmenem uctu.
// Nikdo z cizho souboru nevypadne jen proto, ze se ho nepodarilo sparovat.
function peoplePairs(kdoId, t) {
  if (!t.lide.length) return [];
  const ucty = {};
  t.lide.forEach((u) => { if (u.gh) ucty[u.gh.toLowerCase()] = u; });
  const D = data();
  const jaId = D.ja();
  let jaGh = "";
  D.lide().forEach((c) => {
    if (c && c.id === jaId && c.gh) jaGh = String(c.gh).toLowerCase();
  });
  const out = [];
  const vzato = {};
  D.lide().forEach((c) => {
    if (!c || !c.gh) return;
    if (kdoId && c.id !== kdoId) return;
    const klic = String(c.gh).toLowerCase();
    const u = ucty[klic];
    if (!u) return;
    vzato[klic] = true;
    out.push({
      jm: c.jm,
      commitu: u.commitu || 0,
      revizi: u.revizi || 0,
      ja: c.id === jaId,
    });
  });
  if (!kdoId) {
    t.lide.forEach((u) => {
      const klic = u.gh ? u.gh.toLowerCase() : "";
      if (!klic || vzato[klic]) return;
      out.push({ jm: u.gh, commitu: u.commitu || 0, revizi: u.revizi || 0, ja: klic === jaGh });
    });
  }
  return out;
}

function Bars({ values, muted = [] }) {
  const top = Math.max(1, ...values.map((value) => Math.abs(Number(value) || 0)));
  return (
    <svg className="money-bars" viewBox={`0 0 ${Math.max(values.length, 1) * 48} 120`}
      preserveAspectRatio="none" aria-hidden="true" focusable="false" data-s3-report-bars>
      {values.map((value, index) => {
        const height = Math.max(value ? 4 : 0, Math.abs(Number(value) || 0) / top * 100);
        return (
          <rect key={index} x={index * 48 + 10} y={110 - height} width={28} height={height} rx={2}
            className={muted[index] ? "money-bars-muted" : undefined} />
        );
      })}
    </svg>
  );
}

// Sdilena SegmentedControl (Controls.jsx:318-388) propousti na jednotlive
// prepinace jen data-value, ne libovolny data atribut. Brana projdi.js:1688 a
// :1728 vsak cte primo [data-akce="kdo"][data-id] na klikanem prvku. Proto
// pouzivame stejne MUI ToggleButtonGroup/ToggleButton, stejne tridy i stejna
// data-ui jako sdilena kontrola, ale data atributy piseme na kazdou moznost
// sami. Cizi soubor Controls.jsx neni v tomto uzlu vlastneny, upravit ho nelze.
// loading je podporovano (aria-busy, data-state, zablokovani onChange), ale
// filtr je mistni volba pohledu, proto zustava klikaci i bez prihlaseni.
function WhoControl({ value, onChange, options, loading = false }) {
  return (
    <div className="ui-control ui-segmented"
      data-ui="segmented-root"
      data-state={loading ? "loading" : "default"}
      data-loading={loading ? "true" : undefined}>
      <span className="ui-field-label">Whose work</span>
      <ToggleButtonGroup
        exclusive
        value={value}
        onChange={(_event, next) => {
          if (next != null && !loading) onChange(next);
        }}
        aria-label="Whose work"
        aria-busy={loading || undefined}
        className="ui-segmented-group"
        data-ui="segmented-control">
        {options.map((opt) => (
          <ToggleButton
            key={opt.value}
            value={opt.value}
            disabled={loading}
            aria-label={opt.ariaLabel ?? opt.label}
            className="ui-segmented-option"
            data-ui="segmented-option"
            data-value={opt.value}
            data-akce="kdo"
            data-id={opt.value}
            data-selected={value === opt.value ? "true" : undefined}>
            {opt.icon}
            {opt.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

export function ReportWorkspace() {
  const [version, setVersion] = useState(0);
  const [period, setPeriod] = useState("tyden");
  const [who, setWho] = useState("vsichni");
  // Table v Data.jsx kresli sipku razeni, ale bez onSort by klik nic nedelal
  // (audit 191 bod 1). Radime v pameti, zadny zapis do dat, zadna nova cesta.
  const [sort, setSort] = useState({ key: "", direction: "asc" });

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);

  const model = useMemo(() => {
    const D = data();
    const people = D.lide().filter(Boolean);
    const ob = D.obdobi(period);
    const kdoId = who === "ja" && people.length > 1 ? D.ja() : "";
    const r = D.report(ob.od, ob.do, kdoId);
    const t = team();
    return {
      people,
      ob,
      r,
      t,
      pairs: peoplePairs(kdoId, t),
      obrat: D.obratObdobi(ob.od, ob.do),
      costs: D.nakladyObdobi(ob.od, ob.do),
      signedIn: Boolean(D.prihlasen?.()),
      sync: D.skladStav ? D.skladStav() : {},
    };
  }, [period, who, version]);

  const { ob, r, pairs, obrat, costs } = model;
  const stageMoves = r.faze.filter((item) => !item.zalozeno).length;
  const keptPromises = r.sliby.length;
  const issued = r.faktury.length;
  const commits = pairs.reduce((sum, item) => sum + (item.commitu || 0), 0);
  const reviews = pairs.reduce((sum, item) => sum + (item.revizi || 0), 0);
  const empty = r.prazdny && !commits && !reviews && !obrat.obrat && !costs.celkem;

  // Razeni jen nad aktualnim vyberem lidi; puvodni poradi z peoplePairs
  // zustava nedotcene, takze se zadny clovek ani PR neztrati ani neprida.
  const serazenePairs = useMemo(() => {
    if (!sort.key) return pairs;
    const smer = sort.direction === "desc" ? -1 : 1;
    return [...pairs].sort((a, b) =>
      ((Number(a[sort.key]) || 0) - (Number(b[sort.key]) || 0)) * smer);
  }, [pairs, sort]);

  const periodOptions = [
    { value: "tyden", label: "Last week" },
    { value: "mesic", label: "Last month" },
    { value: "odFaktury", label: "Since the last invoice" },
  ];
  // Ikona doplnuje slovo, aby vyber nezavisel jen na textu (HIG 2.1);
  // currentColor MUI SvgIconu dedickuje barvu z tlacitka, zadny novy fill.
  const whoOptions = [
    { value: "ja", label: "Me", icon: <PersonOutlineIcon aria-hidden="true" fontSize="small" /> },
    { value: "vsichni", label: "Everyone", icon: <GroupsOutlinedIcon aria-hidden="true" fontSize="small" /> },
  ];

  const peopleColumns = [
    { key: "jm", label: "Person", rowHeader: true },
    { key: "commitu", label: "Commits", numeric: true, sortable: true, render: (row) => count(row.commitu) },
    { key: "revizi", label: "Reviews", numeric: true, sortable: true, render: (row) => count(row.revizi) },
  ];

  const range = r.od || r.do
    ? `${r.od || "the start"} to ${r.do || "today"}`
    : "the whole history of the device";

  // shoda 402 proti 1440: Table v Data.jsx drzi v DOM tabulku i kompaktni
  // seznam, ale media query pod 768 px tabulku skryje a seznam ukaze, na stole
  // je to naopak. Z toho plyne rozdil 3/5 tlacitek, 7/10 stitku a 11/12 radku
  // seznamu (zmereno 17. 11. 2026). Stejne CSS display na obou sirinkach drzi
  // tentazy DOM i viditelnost; data, popisky, castky a zarovnani zustavaji.
  // Bez overflow:visible na .pap-data-table a max-height:none na scrollu
  // by se vratil orez 8 proti 9 tlacitkum na 402 proti 1440, ktery uz
  // zmeril Cashflow.jsx (17. 11. 2026) a ktery hrozi i zde. Vsechny
  // akce, popisky a castky zustavaji netknute.
  return (
    <Box component="main" className="money-workspace money-report s-report"
      sx={WORKSPACE_SX}
      data-view="report" data-p="report" data-ui="report-workspace">
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" sx={EYEBROW_SX}>
            Report, {ob.nazev}
          </Typography>
          <Typography className="money-title" component="h1" variant="h4" sx={TITLE_SX}>Report</Typography>
          <Typography className="money-intro" component="p" variant="body2" sx={INTRO_SX}>
            Work recorded in the device for the chosen period. GitHub activity is added only when it is available.
          </Typography>
        </div>
      </header>

      <Box className="money-section" data-p="reportSource">
        <div className="money-form-grid">
          <SegmentedControl ariaLabel="Report period" label="Period" options={periodOptions}
            value={period} onChange={(_event, next) => { if (next) setPeriod(next); }} />
          {/* Puvodni holene <button> nesly data-ui="segmented-option" ani tokenovy
              cil a magicke 44 v inline style obchazelo --apa-touch. WhoControl
              pouziva sdilenou anatomii, sipkovou navigaci a data-akce/data-id. */}
          {model.people.length > 1 && (
            <WhoControl value={who} onChange={setWho} options={whoOptions} />
          )}
        </div>
        {/* Stav prihlaseni a synchronizace se meni behem zivota obrazovky;
            bez live regiony ctenar zmenu neoznami (HIG 2.9, audit 195 G7). */}
        <Typography component="p" variant="body2" className="money-note" sx={NOTE_SX}
          role="status">
          {!model.signedIn
            ? "Sign in through Settings to load your business data."
            : !model.sync.kdy
              ? "Waiting for the database. This report is not complete yet."
              : model.sync.ceka
                ? "Changes are waiting to save. This report includes this session."
                : "Business data loaded from Supabase."}
        </Typography>
      </Box>

      {empty ? (
        model.signedIn ? (
          <EmptyState title="Nothing happened in this period"
            detail="No stage moves, promises, invoices, commits or money were recorded for this selection."
            compact />
        ) : (
        /* Audit 245/37 U1-2 a U5: odpojeny stav nesmi rikat, ze se nic
           nestalo. Duvod je chybejici prihlaseni; status vyse to rika. */
        <EmptyState title="Sign in to see your report"
          detail="Business data is loaded after you sign in through Settings."
          compact />
        )
      ) : (
        <div className="papir">
          {/* D79: pojmenovana skupina da ctecce kontext peti cisel, kazda
              karta si ponechava svuj data-p hook a pristupny nazev. */}
          <MetricRow role="group" aria-label="Report figures">
            <Box data-p="faze" sx={METRIKA_SX}>
              <MetricCard label="Stage moves" value={count(stageMoves)} hint="Work that actually moved" />
            </Box>
            <Box data-p="sliby" sx={METRIKA_SX}>
              <MetricCard label="Promises kept" value={count(keptPromises)} hint="Recorded as done" />
            </Box>
            <Box data-p="faktura" sx={METRIKA_SX}>
              <MetricCard label="Invoices issued" value={count(issued)} unit="items"
                hint={money(r.fakturovano)} />
            </Box>
            <Box data-p="penize" sx={METRIKA_SX}>
              {/* money() uz pripojuje " Kč", unit by z toho udelal "Kč Kč".
                  Do value patri jen cislo, jednotku resi MetricCard (Data.jsx:344-348). */}
              <MetricCard label="Paid revenue" value={count(obrat.obrat)} unit="Kč"
                hint={`${count(obrat.faktur)} paid invoices`} />
            </Box>
            <Box data-p="naklady" sx={METRIKA_SX}>
              <MetricCard label="Costs" value={count(costs.celkem)} unit="Kč"
                hint="Recurring and one off" />
            </Box>
          </MetricRow>

          <Box className="money-charts">
            <Box className="money-chart" data-p="okno">
              <ChartFrame title="Work in the period" caption={range} units="items"
                series={[{ key: "work", label: "Items" }]}
                points={[
                  { label: "Stage moves", work: count(stageMoves) },
                  { label: "Promises kept", work: count(keptPromises) },
                  { label: "Invoices issued", work: count(issued) },
                  { label: "Commits", work: count(commits) },
                  { label: "Reviews", work: count(reviews) },
                ]}
                textAlternative={`In ${range}, ${stageMoves} stages moved, ${keptPromises} promises were kept, ${issued} invoices were issued, ${commits} commits and ${reviews} reviews were recorded. Exact values are in the cards above.`}>
                {/* D79: oba grafy pouzivaji stejny plot body jako Cash.jsx.
                    Popisky jsou slova z uz bodu, zadna nova hodnota. */}
                <div className="money-plot-body">
                  <Bars values={[stageMoves, keptPromises, issued, commits, reviews]} />
                  <div className="money-labels">
                    <span className="money-label">Stage moves</span>
                    <span className="money-label">Promises kept</span>
                    <span className="money-label">Invoices issued</span>
                    <span className="money-label">Commits</span>
                    <span className="money-label">Reviews</span>
                  </div>
                </div>
              </ChartFrame>
            </Box>
            <Box className="money-chart" data-p="graf">
              <ChartFrame title="Money in the period" caption={range} units="Kč"
                series={[{ key: "amount", label: "Amount" }]}
                points={[
                  // Audit 245/37 U1-5: units="Kč" uz nese jednotku v popisku
                  // i v captionu tabulky. Do points patri jen cislo pres count;
                  // money() by do tabulky vepsalo "Kč" znovu. money() zustava
                  // v hintu (:382), textAlternative (:430) a textu (:465).
                  { label: "Invoiced", amount: count(r.fakturovano) },
                  { label: "Paid", amount: count(obrat.obrat) },
                  { label: "Costs", amount: count(costs.celkem) },
                ]}
                textAlternative={`In ${range}, ${money(r.fakturovano)} was invoiced, ${money(obrat.obrat)} was paid and ${money(costs.celkem)} of costs were recorded. Exact values are in the cards above.`}>
                <div className="money-plot-body">
                  <Bars values={[r.fakturovano, obrat.obrat, costs.celkem]} muted={[false, false, true]} />
                  {/* Treti pruh je odlisen jen pruhlednosti (money.css:130-133),
                      coz HIG 2.1 zakazuje jako jediny nositel vyznamu. Popisky
                      rikaji rozdil slovy; presna cisla nesou cards a tabulka
                      v ChartFrame, zadna hodnota se tady nevymysli. */}
                  <div className="money-labels">
                    <span className="money-label">Invoiced</span>
                    <span className="money-label">Paid</span>
                    <span className="money-label">Costs</span>
                  </div>
                </div>
              </ChartFrame>
            </Box>
          </Box>

          <Box className="money-section" data-p="lide">
            <div className="money-section-head">
              <Typography component="h2" sx={SECTION_TITLE_SX}>People</Typography>
              <Typography component="p" sx={SECTION_INTRO_SX}>
                Accounts from the external activity file, named after people when they are known.
              </Typography>
            </div>
            <Table caption="People with commits and reviews in the period" columns={peopleColumns}
              rows={serazenePairs} rowKey="jm" emptyText="No linked accounts in the activity file."
              sort={sort}
              onSort={(key) => setSort((current) => current.key === key
                ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
                : { key, direction: "asc" })} />
          </Box>

          <Box className="money-section" data-p="text">
            <Typography component="h2" sx={SECTION_TITLE_SX}>Text alternative</Typography>
            <Typography component="p" sx={{ ...NOTE_SX, mt: 'var(--apa-s2)' }}>
              {`For ${ob.nazev.toLowerCase()} (${range}), ${count(stageMoves)} stage moves, ${count(keptPromises)} kept promises and ${count(issued)} invoices were recorded. Invoiced ${money(r.fakturovano)}, paid ${money(obrat.obrat)}, costs ${money(costs.celkem)}. GitHub shows ${count(commits)} commits and ${count(reviews)} reviews, if the activity file is present.`}
            </Typography>
          </Box>
        </div>
      )}
    </Box>
  );
}

export default ReportWorkspace;
