import { useEffect, useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Button } from "../components/Controls.jsx";
import { EmptyState, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

/* Kasa-rok. Plachta s rokem a predpovedi. S3 Money uz je v trunku, proto tady
   cerpame sdilene komponenty z Data.jsx a rozvrh z money.css (audit 189 G2).
   Castky cteme z hotovych vypoctu D.rok(), D.obratRok(), D.odtok() a
   D.predpoved(); zadny mesic ani castka se nevymysli a prazdny rok i prazdna
   predpoved se rikaji slovy. Vsechny data-p hacky predchozi vlny zustavaji
   na puvodnich prvcich, anglicky UI a ceske komentare se nemeni. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai year cash data is unavailable");
  return D;
}

function readModel() {
  const D = data();
  const mesice = typeof D.rok === "function" ? D.rok() : [];
  const predpoved = typeof D.predpoved === "function" ? D.predpoved() : [];
  const obrat = typeof D.obratRok === "function" ? D.obratRok() : null;
  const odtok = typeof D.odtok === "function" ? D.odtok() : null;
  const prijem = mesice.reduce((a, m) => a + (Number(m.castka) || 0), 0);
  const jiste = predpoved.reduce((a, m) => a + (Number(m.jiste) || 0), 0);
  const vazene = predpoved.reduce((a, m) => a + (Number(m.vazene) || 0), 0);
  const maximum = mesice.reduce((a, m) => Math.max(a, Number(m.castka) || 0), 0);
  const najlepsi = mesice.reduce((a, m) => ((Number(m.castka) || 0) > (Number(a?.castka) || 0) ? m : a), null);
  return {
    mesice, predpoved, obrat, odtok, prijem, jiste, vazene, maximum, najlepsi,
    pausal: typeof D.pausalniPrijem === "function" ? D.pausalniPrijem() : 0,
  };
}

function castka(hodnota) {
  return `${data().cislo(Number(hodnota) || 0)} Kc`;
}

/* cislo() zamerne vraci "0" (data.js:2414-2420), takze castka(0) da "0 Kc".
   Prazdne sekce data-p=prazdno-roku a prazdno-predpovedi ale mluvi slovy
   a hlavicka souboru to slibuje. Bez guardu by vrchni metriky tvrdily cislo
   a spodni sekce slovo na teze obrazovce. Guard zavedla vlna 4, tato vlna
   jej zachovava beze zmeny. */
function castkaNeboSlovo(hodnota, prazdneSlovo) {
  return Number(hodnota) > 0 ? castka(hodnota) : prazdneSlovo;
}

function sirka(hodnota, maximum) {
  return maximum > 0 ? `${Math.max(2, Math.round((Number(hodnota) || 0) / maximum * 100))}%` : "0%";
}

/* Sdilena MetricCard z data.css nevyctuje data-p na popisku a na hodnote,
   pritom oba hacky (soucetPopis, soucet) jsou casti kontraktu obrazovky.
   Proto pouzivame jeji DOM a tridy, ale komponujeme je lokalne: zadny hack
   se neztratil a vzhled zustava sdileny s ostatnimi money workspaces. */
function Metric({ label, value, labelHook, valueHook, hint }) {
  return (
    <Box component="section" className="pap-data-metric" data-ui="metric-card"
      aria-label={`${label}: ${value}`}>
      <div className="pap-data-metric__row">
        <Typography component="h3" className="pap-data-metric__label"
          data-ui="metric-card-label" data-p={labelHook} color="inherit">
          {label}
        </Typography>
      </div>
      <p className="pap-data-metric__value" data-ui="metric-card-value">
        <span data-p={valueHook}>{value}</span>
      </p>
      {hint && (
        <Typography component="p" className="pap-data-metric__hint"
          data-ui="metric-card-hint" color="inherit">{hint}</Typography>
      )}
    </Box>
  );
}

/* Puvodni s5-card z missing-routes.css nahrazuje tokenovy povrch pres --apa-*.
   Dve sekce sdileji stejny inkoust v obou kuzich a brana stul je najde pres
   rodicovsky .money-workspace (stul.js:730-732). */
function Panel({ hook, children }) {
  return (
    <Box component="section" className="money-section money-panel" data-p={hook}
      sx={{
        minWidth: 0,
        padding: "var(--s3)",
        border: "1px solid var(--apa-separator)",
        borderRadius: "var(--apa-radius-control)",
        background: "var(--apa-surface)",
      }}>
      {children}
    </Box>
  );
}

/* Dekorativni pruh: castka stoji v textu vedle nej, proto aria-hidden a
   focusable=false. Vlastni kreslici vrstva bez nove zavislosti; barvy beru
   z tokenu --apa-, zadna raw hodnota se do buildu nedostava. */
function Bar({ hodnota, maximum }) {
  return (
    <Box component="span" aria-hidden="true" focusable="false" data-ui="year-cash-bar"
      sx={{
        display: "block",
        flex: "1 1 96px",
        maxWidth: "120px",
        minWidth: "48px",
        height: "8px",
        borderRadius: "var(--apa-radius-capsule)",
        background: "var(--apa-separator)",
        overflow: "hidden",
      }}>
      <Box component="span" sx={{
        display: "block",
        height: "100%",
        background: "var(--apa-accent)",
        width: sirka(hodnota, maximum),
      }} />
    </Box>
  );
}

export function YearCashWorkspace() {
  const [verze, setVerze] = useState(0);
  const model = useMemo(readModel, [verze]);

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const otevri = (view) => window.Etalon?.app?.jdi?.(view);

  /* Predchozi s5-workspace mel focus ring v missing-routes.css. Po prechodu
     na money.css jej drzime zde pres --apa-* tokeny, aby klavesovy fokus
     zustal videt i na prvcich mimo sdilene ui-control a pap-data tridy. */
  return (
    <Box component="main" className="money-workspace money-kasa-rok"
      data-view="kasa-rok" data-p="kasa-rok" data-ui="year-cash-workspace"
      sx={{
        "& :focus-visible": {
          outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
          outlineOffset: "var(--apa-focus-offset, 2px)",
        },
      }}>
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, year and forecast
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Year and forecast</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            Twelve months paid, then six months of committed and weighted income ahead.
          </Typography>
        </div>
      </header>

      {/* money.css drzi rozstup na .money-metrics, MetricRow pouziva tridu
          z data.css. Vlastni margin vradi stejnych 24 bodu jako puvodni
          s5-workspace, aby se metriky nelepily na prvni sekci. */}
      <MetricRow data-p="prehled" sx={{ marginBottom: "var(--s3)" }}>
        <Metric label="Last twelve months" labelHook="soucetPopis" valueHook="soucet"
          value={model.mesice.length ? castka(model.prijem) : "No paid invoices"}
          hint="Paid invoices dated in the last twelve months" />
        <Metric label="Monthly burn" valueHook="odtok"
          value={castkaNeboSlovo(model.odtok?.celkem, "Not recorded")}
          hint="Recorded outflow per month" />
        <Metric label="Retainer" valueHook="pausal"
          value={castkaNeboSlovo(model.pausal, "Not recorded")}
          hint="Recurring monthly income" />
      </MetricRow>

      <Panel hook="rok">
        <div className="money-section-head">
          <Typography component="h2" variant="h5">Paid by month</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Amounts in Kc. Paid invoices grouped by month.
          </Typography>
        </div>
        {model.mesice.length ? (
          <ul className="money-list" data-p="mesice" aria-label="Paid invoices by month">
            {model.mesice.map((m, i) => (
              <li className="money-row" key={`${m.nazev}-${i}`} data-p="radek-mesice" data-mesic={m.popisek}>
                {/* money.css: .money-row-main neni sloupec (na rozdil od
                    puvodniho .s5-row-main), proto ho zde drzime pohromade. */}
                <Box component="span" className="money-row-main"
                  sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <strong>{m.popisek}</strong>
                  <Typography component="span" variant="body2" color="text.secondary" className="money-caption">
                    {castka(m.castka)}
                  </Typography>
                </Box>
                <Bar hodnota={m.castka} maximum={model.maximum} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState data-p="prazdno-roku" icon="wallet" live
            title="The year is empty so far."
            detail="No paid invoice yet. The bars show up as soon as the first month adds up." />
        )}
        {model.najlepsi && (
          <Typography component="p" className="money-note" data-p="nejlepsi">
            {model.najlepsi.popisek} was the strongest month.
          </Typography>
        )}
        {model.obrat && (
          <Typography component="p" className="money-note" data-p="dph">
            Turnover {castka(model.obrat.obrat)} of {castka(model.obrat.limit)} VAT threshold. {castka(model.obrat.zbyva)} left.
          </Typography>
        )}
      </Panel>

      <Panel hook="predpoved">
        <div className="money-section-head">
          <Typography component="h2" variant="h5">Forecast, six months</Typography>
        </div>
        <Typography component="p" className="money-note" data-p="predpoved-soucet">
          {model.jiste > 0 ? `Committed ${castka(model.jiste)}` : "nothing committed"}
        </Typography>
        {/* Byla to numericka hodnota length v podmince; booleanska forma
            nemeni vypis, ale brani renderu cisla 0 pri prazdnem seznamu. */}
        {model.predpoved.length > 0 && (model.jiste > 0 || model.vazene > 0) ? (
          <ul className="money-list" data-p="seznam-predpovedi" aria-label="Forecast by month">
            {model.predpoved.map((m, i) => (
              <li className="money-row" key={`${m.nazev || m.mesic}-${i}`} data-p="radek-predpovedi">
                <Box component="span" className="money-row-main"
                  sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <strong>{m.nazev || (m.mesic ? data().datumKratce(m.mesic) : "Month")}</strong>
                  <Typography component="span" variant="body2" color="text.secondary" className="money-caption">
                    {castka(m.jiste)}{m.vazene > 0 ? ` · ${castka(m.vazene)} weighted` : ""}
                  </Typography>
                </Box>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState data-p="prazdno-predpovedi" icon="info" live
            title="Nothing expected."
            detail="No issued invoice and no live job. The forecast is then zero and the runway shortens by itself." />
        )}
        <Typography component="p" className="money-note" data-p="poznama">
          Weighted is an estimate by phase, it is not added up.
        </Typography>
      </Panel>

      <Box className="money-workspace-actions" data-ui="year-cash-actions"
        sx={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
        <Button variant="secondary" data-akce="otevriKasu"
          onClick={() => otevri("kasa")}>Open cash</Button>
        <Button variant="secondary" data-akce="otevriVyhled"
          onClick={() => otevri("vyhled")}>Open runway</Button>
      </Box>
    </Box>
  );
}

export default YearCashWorkspace;
