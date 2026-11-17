/* Sada datovych komponent nad MUI Material. Vychodisko: MUI Dashboard blueprint
   (docs/32-react-mui-rebuild.md:63-72), anatomie tabulky a grafu
   (19-table-chart-anatomy.md:46-47, :90-96), HIG 2.8 az 2.11
   (02-apple-hig-requirements.md:272-275, :299-308, :320-325, :337-354).
   Z Highcharts a Framer bereme jen vzory do vlastni kreslici vrstvy,
   zadny kod neprevodime (17b-motion-charts.md:166-181). Licencni klauzule
   o AI v Highcharts je duvodem, proc se sem nic z ni neimportuje.

   Vsechny repry maji stabilni data-ui klic, aby je brany mohly najit bez
   vazby na MUI tridy. UI text je anglicky, komentare cesky.
   Zakazane glyphy U+2010-U+2015 a U+2212 se v souboru nevyskytuji.

   Vlna 5 (uzel V5-35) prochazi sdilene primitive podle auditu 192 bodu 5,
   196 G1/G2/G8 a 200 G5 podle D73-D78 z docs/rebuild/decisions.md. MUI je
   jediny system, zadna nova zavislost, latky se nepovoluji. Kontrastni
   oprava akce prazdneho stavu je zmerena v data.css:359-373 a zustava
   netknuta. Zadny vychozi text ani data-ui hack se nemeni, protoze brany
   prazdno (empty-state title/detail), vzhled a shoda z nich cti. Nove ARIA
   atributy jsou ciste doplnujici a nemeni viditelne DOM ani rozvrzeni. */

import { useId } from "react";
import {
  Box,
  List as MuiList,
  ListItem,
  Skeleton as MuiSkeleton,
  Table as MuiTable,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import "./data.css";

/* ------------------------------------------------------------------
   Pomocne funkce
   ------------------------------------------------------------------ */

function radkySloupcu(sloupce) {
  return (sloupce || []).map((polozka, index) => {
    const sl = typeof polozka === "string" ? { key: polozka, label: polozka } : polozka || {};
    return {
      key: String(sl.key ?? index),
      label: sl.label ?? String(sl.key ?? index),
      numeric: Boolean(sl.numeric),
      sortable: Boolean(sl.sortable),
      rowHeader: sl.rowHeader === true || (sl.rowHeader !== false && index === 0),
      render: sl.render,
      format: sl.format,
    };
  });
}

function hodnotaBunky(sloupec, radek, index) {
  if (!radek) return "";
  const surova = sloupec.render ? sloupec.render(radek, index) : radek[sloupec.key];
  /* format se pouzije jen bez renderu, jinak by se vlastni kresba prepsala.
     Audit 200: do rendered textu nesmi protecit NaN ani undefined; nula je
     vedoma konvence (data.js cislo()), takze kontrola `== null` ji ponecha. */
  const hodnota = sloupec.format && !sloupec.render ? sloupec.format(surova, radek) : surova;
  if (hodnota == null || (typeof hodnota === "number" && Number.isNaN(hodnota))) return "";
  return hodnota;
}

function klicRadku(radek, index, rowKey) {
  if (typeof rowKey === "function") return String(rowKey(radek, index));
  if (rowKey && radek && radek[rowKey] != null) return String(radek[rowKey]);
  return radek && radek.id != null ? String(radek.id) : String(index);
}

/* ------------------------------------------------------------------
   TABULKA: popisky sloupcu, cisla vpravo, lehce oddelene rady,
   lipnuti hlavicky a kompaktni seznam pod 768 px (HIG 2.8).
   ------------------------------------------------------------------ */

export function Table({
  caption,
  title,
  intro,
  columns = [],
  rows = [],
  rowKey,
  sort,
  onSort,
  loading = false,
  emptyText = "Nothing to show yet.",
  skeletonRows = 4,
}) {
  const sloupce = radkySloupcu(columns);
  const captionId = useId();
  const jePrazdno = !loading && rows.length === 0;
  const pocetKostrum = Math.max(1, Math.min(skeletonRows, 12));

  const hlavicka = (sloupec) => {
    const razeni = sort && sort.key === sloupec.key ? sort.direction : undefined;
    const obsah = sloupec.sortable ? (
      <TableSortLabel
        className="pap-data-table__sort"
        data-ui="data-table-sort"
        active={Boolean(razeni)}
        direction={razeni || "asc"}
        onClick={() => onSort && onSort(sloupec.key)}
      >
        {sloupec.label}
      </TableSortLabel>
    ) : (
      sloupec.label
    );
    return (
      <TableCell
        component="th"
        scope="col"
        className={`pap-data-table__head-cell${sloupec.numeric ? " pap-data-table__head-cell--numeric" : ""}`}
        data-ui="data-table-head-cell"
        data-ui-col={sloupec.key}
        data-ui-kind={sloupec.numeric ? "numeric" : "text"}
        aria-sort={razeni ? (razeni === "asc" ? "ascending" : "descending") : sloupec.sortable ? "none" : undefined}
        key={sloupec.key}
      >
        {obsah}
      </TableCell>
    );
  };

  const telo = (radek, index) => {
    const id = klicRadku(radek, index, rowKey);
    return (
      <TableRow
        className="pap-data-table__row"
        data-ui="data-table-row"
        data-ui-row={id}
        key={id}
      >
        {sloupce.map((sloupec) => {
          const obsah = hodnotaBunky(sloupec, radek, index);
          return (
            <TableCell
              component={sloupec.rowHeader ? "th" : "td"}
              scope={sloupec.rowHeader ? "row" : undefined}
              className={`pap-data-table__cell${sloupec.numeric ? " pap-data-table__numeric" : ""}`}
              data-ui={sloupec.rowHeader ? "data-table-row-header" : "data-table-cell"}
              data-ui-col={sloupec.key}
              data-ui-kind={sloupec.numeric ? "numeric" : "text"}
              key={sloupec.key}
            >
              {obsah}
            </TableCell>
          );
        })}
      </TableRow>
    );
  };

  const kostra = (index) => (
    <TableRow className="pap-data-table__row" data-ui="data-table-loading" key={`loading-${index}`}>
      {sloupce.map((sloupec) => (
        <TableCell className="pap-data-table__cell" data-ui-col={sloupec.key} key={sloupec.key}>
          <MuiSkeleton variant="text" className="pap-data-skeleton__line" data-ui="skeleton-line" />
        </TableCell>
      ))}
    </TableRow>
  );

  /* Audit 184 bod 4 a 196 G5: sekce i mrizka mely jmeno jen pres caption.
     Kdyz volajici da title bez caption, dostava tabulka ARIA jmeno z title;
     z kodu se nemeni zadny text, uzel ani data-ui hack. aria-busy jen
     oznamuje probihajici skeleton, nove prvky nevznikaji. */
  return (
    <Box
      component="section"
      className="pap-data-table"
      data-ui="data-table"
      aria-labelledby={caption ? captionId : undefined}
      aria-label={!caption && title ? title : undefined}
    >
      {title && (
        <Typography component="h2" className="pap-data-table__heading" data-ui="data-table-title" color="inherit">
          {title}
        </Typography>
      )}
      {intro && (
        <Typography component="p" className="pap-data-table__intro" data-ui="data-table-intro" color="inherit">
          {intro}
        </Typography>
      )}

      <div className="pap-data-table__scroll" data-ui="data-table-scroll">
        <MuiTable
          className="pap-data-table__grid"
          data-ui="data-table-grid"
          aria-labelledby={caption ? captionId : undefined}
          aria-label={!caption && title ? title : undefined}
          aria-busy={loading ? "true" : undefined}
        >
          {caption && (
            <caption className="pap-data-table__caption" id={captionId} data-ui="data-table-caption">
              {caption}
            </caption>
          )}
          <TableHead className="pap-data-table__head" data-ui="data-table-head">
            <TableRow className="pap-data-table__row" data-ui="data-table-head-row">
              {sloupce.map(hlavicka)}
            </TableRow>
          </TableHead>
          <TableBody className="pap-data-table__body" data-ui="data-table-body">
            {loading
              ? Array.from({ length: pocetKostrum }, (_, index) => kostra(index))
              : jePrazdno
                ? (
                  <TableRow className="pap-data-table__row" data-ui="data-table-empty-row">
                    <TableCell className="pap-data-table__empty" colSpan={Math.max(sloupce.length, 1)} data-ui="data-table-empty">
                      {emptyText}
                    </TableCell>
                  </TableRow>
                )
                : rows.map(telo)}
          </TableBody>
        </MuiTable>
      </div>

      {/* Kompaktni zpusob je v DOM stale, css ho vymeni pod 768 px. */}
      <MuiList className="pap-data-table__list" data-ui="data-table-list" aria-label={caption || title || "Data"}>
        {loading
          ? Array.from({ length: pocetKostrum }, (_, index) => (
              <ListItem className="pap-data-table__list-item" data-ui="data-table-list-loading" key={`list-loading-${index}`}>
                <MuiSkeleton variant="text" className="pap-data-skeleton__line" data-ui="skeleton-line" />
              </ListItem>
            ))
          : jePrazdno
            ? (
              <ListItem className="pap-data-table__list-item pap-data-table__empty" data-ui="data-table-list-empty">
                {emptyText}
              </ListItem>
            )
            : rows.map((radek, index) => {
                const id = klicRadku(radek, index, rowKey);
                const hints = sloupce.filter((sloupec) => !sloupec.rowHeader);
                return (
                  <ListItem className="pap-data-table__list-item" data-ui="data-table-list-item" data-ui-row={id} key={id}>
                    <div>
                      <p className="pap-data-table__list-title" data-ui="data-table-list-title">
                        {hodnotaBunky(sloupce.find((sloupec) => sloupec.rowHeader) || sloupce[0] || { key: "", label: "" }, radek, index)}
                      </p>
                      <dl className="pap-data-table__list-facts">
                        {hints.map((sloupec) => (
                          <div className="pap-data-table__list-fact" data-ui="data-table-list-fact" data-ui-col={sloupec.key} key={sloupec.key}>
                            <dt>{sloupec.label}</dt>
                            <dd data-ui={sloupec.numeric ? "data-table-list-numeric" : "data-table-list-fact-value"}>
                              {hodnotaBunky(sloupec, radek, index)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </ListItem>
                );
              })}
      </MuiList>
    </Box>
  );
}

/* Alias pro volajici, kteri ocekavaji nazev Table. */
export const DataTable = Table;

/* ------------------------------------------------------------------
   SEZNAM: popisek, stridlive oddelovace, volitelna ciselna hodnota.
   ------------------------------------------------------------------ */

export function List({
  caption,
  intro,
  items = [],
  rowKey,
  renderItem,
  loading = false,
  emptyText = "Nothing to show yet.",
  skeletonRows = 3,
}) {
  const pocetKostrum = Math.max(1, Math.min(skeletonRows, 12));
  return (
    <Box component="section" className="pap-data-list-wrap" data-ui="data-list" aria-label={caption || "List"}>
      {caption && (
        <Typography component="h2" className="pap-data-table__heading" data-ui="data-list-caption" color="inherit">
          {caption}
        </Typography>
      )}
      {intro && (
        <Typography component="p" className="pap-data-table__intro" data-ui="data-list-intro" color="inherit">
          {intro}
        </Typography>
      )}
      {/* Audit 196 G2: kostra seznamu nemela zpusob, jak ctecce oznamen
          probihajici nahravani. aria-busy je doplnujici atribut, zadny text
          ani uzel se nemeni. */}
      <MuiList className="pap-data-list" data-ui="data-list-items" aria-busy={loading ? "true" : undefined}>
        {loading
          ? Array.from({ length: pocetKostrum }, (_, index) => (
              <ListItem className="pap-data-list__item" data-ui="data-list-loading" key={`loading-${index}`}>
                <MuiSkeleton variant="text" className="pap-data-skeleton__line" data-ui="skeleton-line" />
              </ListItem>
            ))
          : items.length === 0
            ? (
              <ListItem className="pap-data-list__item pap-data-table__empty" data-ui="data-list-empty">
                {emptyText}
              </ListItem>
            )
            : items.map((item, index) => {
                const id = klicRadku(item, index, rowKey);
                return (
                  <ListItem className="pap-data-list__item" data-ui="data-list-item" data-ui-row={id} key={id}>
                    {renderItem ? (
                      renderItem(item, index)
                    ) : (
                      <div className="pap-data-list__row">
                        <div>
                          <p className="pap-data-list__title" data-ui="data-list-item-title">{item.title ?? ""}</p>
                          {item.detail && (
                            <p className="pap-data-list__detail" data-ui="data-list-item-detail">{item.detail}</p>
                          )}
                        </div>
                        {item.value != null && (
                          <span className="pap-data-list__value" data-ui="data-list-item-value" data-ui-label={item.valueLabel || "Value"}>
                            {item.value}
                          </span>
                        )}
                      </div>
                    )}
                  </ListItem>
                );
              })}
      </MuiList>
    </Box>
  );
}

/* ------------------------------------------------------------------
   METRIKA: cislo s popiskem, jednotkou a slovnim trendem.
   ------------------------------------------------------------------ */

export function MetricCard({
  label,
  value,
  unit,
  trend,
  trendLabel,
  hint,
  loading = false,
}) {
  const popisek = label || "Metric";
  /* Audit 196 G2: skeleton mel jen vizualni pulz, bez oznameni pro ctecku.
     Pristupny nazev se schvalne nemeni (shoda a vzhled ho cti), pridava se
     jen aria-busy. Stejny token --apa-s1 jako v theme.jsx, legacy --s1 je
     zdokumentovana zaloha se stejnou hodnotou 8 px. */
  return (
    <Box
      component="section"
      className="pap-data-metric"
      data-ui="metric-card"
      aria-label={`${popisek}: ${value ?? ""}${unit ? ` ${unit}` : ""}`}
      aria-busy={loading ? "true" : undefined}
    >
      <div className="pap-data-metric__row">
        <Typography component="h3" className="pap-data-metric__label" data-ui="metric-card-label" color="inherit">
          {popisek}
        </Typography>
        {trendLabel && (
          <span className="pap-data-metric__trend" data-ui="metric-card-trend" data-ui-trend={trend || "neutral"}>
            {trendLabel}
          </span>
        )}
      </div>
      {loading ? (
        <MuiSkeleton variant="text" className="pap-data-skeleton__line" data-ui="skeleton-line" sx={{ mt: "var(--apa-s1, var(--s1, 8px))" }} />
      ) : (
        <p className="pap-data-metric__value" data-ui="metric-card-value">
          <span>{value ?? ""}</span>
          {unit && (
            <span className="pap-data-metric__unit" data-ui="metric-card-unit">{unit}</span>
          )}
        </p>
      )}
      {hint && (
        <Typography component="p" className="pap-data-metric__hint" data-ui="metric-card-hint" color="inherit">
          {hint}
        </Typography>
      )}
    </Box>
  );
}

/* Rada metrik. Zamer je `data-ui="metric-row"`. */
export function MetricRow({ children, ...rest }) {
  return (
    <Box component="div" className="pap-data-metric-row" data-ui="metric-row" {...rest}>
      {children}
    </Box>
  );
}

/* ------------------------------------------------------------------
   PRAZDNY STAV: ticho, bez vystraznych barev, duvod a pripadna akce.
   ------------------------------------------------------------------ */

/* Volitelny icon je jmeno z ikony.js. Kresli tlumeny symbol nad textem jako
   v lokalnich empty statech; bez nej zustava vystup ciste textovy a existujici
   volajici se nemeni. Audit 196 / W13: cca 25 lokalnich variant duplikuje
   tento symbol, sdilenou EmptyState pouziva 10 souboru bez ikony.
   Audit 192 bod 2 a 196 G8: symbol je dekorativni, vyznam nese nadpis, proto
   ma wrapper aria-hidden. --apa-text-tertiary ma 5,07:1 v Dni a 8,16:1 v Noci
   (tokens.css:87, :118), legacy --neu-ink-2 slouzi jako zaloha. */
export function EmptyState({
  title = "Nothing here yet",
  detail,
  action,
  icon = null,
  live = false,
  role,
  compact = false,
  ...rest
}) {
  return (
    <Box
      component="div"
      className={`pap-data-empty${compact ? " pap-data-empty--compact" : ""}`}
      data-ui="empty-state"
      role={role || (live ? "status" : undefined)}
      {...rest}
    >
      {icon && (
        <div className="pap-data-empty__icon" data-ui="empty-state-icon" aria-hidden="true">
          <AppIcon name={icon} size={32} barva="var(--apa-text-tertiary, var(--neu-ink-2, currentColor))" />
        </div>
      )}
      <Typography component="p" className="pap-data-empty__title" data-ui="empty-state-title" color="inherit">
        {title}
      </Typography>
      {detail && (
        <Typography component="p" className="pap-data-empty__detail" data-ui="empty-state-detail" color="inherit">
          {detail}
        </Typography>
      )}
      {action && (
        <div className="pap-data-empty__action" data-ui="empty-state-action">{action}</div>
      )}
    </Box>
  );
}

/* ------------------------------------------------------------------
   KOSTRA: loading stav s textovym ekvivalentem pro ctecky obrazovky.
   ------------------------------------------------------------------ */

export function Skeleton({
  lines = 3,
  widths,
  label = "Loading",
  role = "status",
  ...rest
}) {
  const pocet = Math.max(1, Math.min(lines, 12));
  return (
    <Box
      component="div"
      className="pap-data-skeleton"
      data-ui="skeleton"
      role={role}
      aria-label={label}
      aria-busy="true"
      {...rest}
    >
      {Array.from({ length: pocet }, (_, index) => (
        <MuiSkeleton
          variant="text"
          className="pap-data-skeleton__line"
          data-ui="skeleton-line"
          key={index}
          sx={{ width: (widths && widths[index]) || "100%" }}
        />
      ))}
    </Box>
  );
}

/* ------------------------------------------------------------------
   RAM GRAFU: popisek, jednotky, legenda s tvarovou odlisnosti a
   textova alternativa ve skutecne tabulce. Kreslici vrstva dodava
   SVG jako children; ram zadny Highcharts kod neobsahuje.
   ------------------------------------------------------------------ */

const TVARY = ["circle", "square", "triangle", "diamond", "bar"];
const CARKY = [undefined, "4 2", "1 2", "6 2 1 2", "2 3"];

function SeriesMarker({ index, shape }) {
  const tvar = shape || TVARY[index % TVARY.length];
  const carka = CARKY[index % CARKY.length];
  return (
    <svg
      className="pap-data-chart__marker"
      viewBox="0 0 24 12"
      aria-hidden="true"
      focusable="false"
      data-ui="chart-frame-series-marker"
      data-ui-shape={tvar}
    >
      <line x1="1" y1="6" x2="23" y2="6" stroke="currentColor" strokeWidth="2" strokeDasharray={carka} />
      {tvar === "circle" && <circle cx="12" cy="6" r="3" fill="currentColor" />}
      {tvar === "square" && <rect x="9" y="3" width="6" height="6" fill="currentColor" />}
      {tvar === "triangle" && <path d="M12 2 L16 10 L8 10 Z" fill="currentColor" />}
      {tvar === "diamond" && <path d="M12 2 L17 6 L12 10 L7 6 Z" fill="currentColor" />}
      {tvar === "bar" && <rect x="10" y="2" width="4" height="8" fill="currentColor" />}
    </svg>
  );
}

function hodnotaRadku(radek, klic) {
  const surova = radek && radek.values ? radek.values[klic] : radek && radek[klic];
  return surova == null ? "" : String(surova);
}

export function ChartFrame({
  title = "Chart",
  caption,
  units,
  series = [],
  points = [],
  textAlternative,
  loading = false,
  empty = false,
  emptyText = "No values to chart yet.",
  children,
  ...rest
}) {
  const rady = (series || []).map((polozka, index) => (
    typeof polozka === "string" ? { key: polozka, label: polozka, index } : { ...polozka, index }
  ));
  const popisek = textAlternative || `${title}. ${units ? `Values in ${units}. ` : ""}See the data table for exact figures.`;

  /* Audit 196 G2 a 200 G5: legenda byla nepojmenovana, skeleton grafu nemel
     busy signal. Pridava se jen ARIA, zadny text, hook ani rozvrzeni se nemeni.
     Vychozi titulek "No chart data" zustava, brana prazdno ho hleda. */
  return (
    <Box component="section" className="pap-data-chart" data-ui="chart-frame" aria-label={title} aria-busy={loading ? "true" : undefined} {...rest}>
      <Typography component="h2" className="pap-data-chart__title" data-ui="chart-frame-title" color="inherit">
        {title}
      </Typography>
      <div className="pap-data-chart__meta">
        {caption && (
          <p className="pap-data-chart__caption" data-ui="chart-frame-caption">{caption}</p>
        )}
        {units && (
          <p className="pap-data-chart__units" data-ui="chart-frame-units">{units}</p>
        )}
      </div>

      {loading ? (
        <div className="pap-data-chart__plot" data-ui="chart-frame-loading">
          <Skeleton lines={4} label={`Loading ${title}`} />
        </div>
      ) : empty ? (
        <div className="pap-data-chart__plot" data-ui="chart-frame-empty">
          <EmptyState title="No chart data" detail={emptyText} live compact />
        </div>
      ) : (
        <div
          className="pap-data-chart__plot"
          data-ui="chart-frame-plot"
          role="img"
          aria-label={popisek}
          data-ui-text-alternative={popisek}
        >
          {children}
        </div>
      )}

      {rady.length > 0 && (
        <ul className="pap-data-chart__legend" data-ui="chart-frame-legend" aria-label="Chart series">
          {rady.map((rada) => (
            <li className="pap-data-chart__series" data-ui="chart-frame-series" data-ui-series={rada.key} key={rada.key ?? rada.index}>
              <SeriesMarker index={rada.index} shape={rada.shape} />
              <span>{rada.label ?? rada.key}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Skutecna data tabulka: detail na pozadani, bez zvukove sonifikace. */}
      <details className="pap-data-chart__alt">
        <summary>View data as a table</summary>
        <table data-ui="chart-frame-text-alt">
          <caption data-ui="chart-frame-text-alt-caption">
            {title}{units ? `, values in ${units}` : ""}
          </caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              {rady.map((rada) => (
                <th scope="col" data-ui="chart-frame-text-alt-series" key={rada.key ?? rada.index}>
                  {rada.label ?? rada.key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(points || []).map((radek, index) => (
              <tr data-ui="chart-frame-text-alt-row" key={`${radek && radek.label != null ? String(radek.label) : "row"}-${index}`}>
                <th scope="row">{radek && radek.label != null ? radek.label : String(index)}</th>
                {rady.map((rada) => (
                  <td data-ui="chart-frame-text-alt-value" key={rada.key ?? rada.index}>
                    {hodnotaRadku(radek, rada.key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Box>
  );
}

/* Alias pro volajici, kteri ocekavaji kratsi nazev. */
export const Chart = ChartFrame;
