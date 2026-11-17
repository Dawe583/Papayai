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
      sx={{
        '& .pap-data-table': { overflow: 'visible' },
        '& .pap-data-table__scroll': { display: 'block', maxHeight: 'none', overflow: 'visible' },
        '& .pap-data-table__list': { display: 'none' },
      }}
      data-view="report" data-p="report" data-ui="report-workspace">
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Report, {ob.nazev}
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Report</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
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
        <Typography component="p" variant="body2" color="text.secondary" className="money-note"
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
        <EmptyState title="Nothing happened in this period"
          detail="No stage moves, promises, invoices, commits or money were recorded for this selection."
          compact />
      ) : (
        <div className="papir">
          <MetricRow>
            <Box data-p="faze">
              <MetricCard label="Stage moves" value={count(stageMoves)} hint="Work that actually moved" />
            </Box>
            <Box data-p="sliby">
              <MetricCard label="Promises kept" value={count(keptPromises)} hint="Recorded as done" />
            </Box>
            <Box data-p="faktura">
              <MetricCard label="Invoices issued" value={count(issued)} unit="items"
                hint={money(r.fakturovano)} />
            </Box>
            <Box data-p="penize">
              {/* money() uz pripojuje " Kč", unit by z toho udelal "Kč Kč".
                  Do value patri jen cislo, jednotku resi MetricCard (Data.jsx:344-348). */}
              <MetricCard label="Paid revenue" value={count(obrat.obrat)} unit="Kč"
                hint={`${count(obrat.faktur)} paid invoices`} />
            </Box>
            <Box data-p="naklady">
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
                <Bars values={[stageMoves, keptPromises, issued, commits, reviews]} />
              </ChartFrame>
            </Box>
            <Box className="money-chart" data-p="graf">
              <ChartFrame title="Money in the period" caption={range} units="Kč"
                series={[{ key: "amount", label: "Amount" }]}
                points={[
                  { label: "Invoiced", amount: money(r.fakturovano) },
                  { label: "Paid", amount: money(obrat.obrat) },
                  { label: "Costs", amount: money(costs.celkem) },
                ]}
                textAlternative={`In ${range}, ${money(r.fakturovano)} was invoiced, ${money(obrat.obrat)} was paid and ${money(costs.celkem)} of costs were recorded. Exact values are in the cards above.`}>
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
              </ChartFrame>
            </Box>
          </Box>

          <Box className="money-section" data-p="lide"
            sx={{ '& .pap-data-table__sort': VYSKA_CILU }}>
            <div className="money-section-head">
              <Typography component="h2" variant="h5">People</Typography>
              <Typography component="p" variant="body2" color="text.secondary">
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
            <Typography component="h2" variant="h5" gutterBottom>Text alternative</Typography>
            <Typography component="p" variant="body2" className="money-note">
              {`For ${ob.nazev.toLowerCase()} (${range}), ${count(stageMoves)} stage moves, ${count(keptPromises)} kept promises and ${count(issued)} invoices were recorded. Invoiced ${money(r.fakturovano)}, paid ${money(obrat.obrat)}, costs ${money(costs.celkem)}. GitHub shows ${count(commits)} commits and ${count(reviews)} reviews, if the activity file is present.`}
            </Typography>
          </Box>
        </div>
      )}
    </Box>
  );
}

export default ReportWorkspace;
