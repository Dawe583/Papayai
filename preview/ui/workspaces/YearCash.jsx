import { useEffect, useId, useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
import { Button } from "../components/Controls.jsx";
import { EmptyState, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

/* Kasa-rok. Plachta s rokem a predpovedi. D79: jednotny vizual pres --apa-*
   tokeny z preview/ui/tokens.css, zadna nova datová hodnota a zadna nova
   runtime zavislost. Castky cteme z hotovych vypoctu D.rok(), D.obratRok(),
   D.odtok() a D.predpoved(); zadny mesic ani castka se nevymysli a prazdny
   rok i prazdna predpoved se rikaji slovy. Vsechny data-p hacky predchozich
   vln zustavaji na puvodnich prvcich, anglicky UI a ceske komentare se nemeni.
   money.css dale drzi mrizku a responsivitu; barvy a rozestupy jdou z --apa-*,
   geometrii dekorativniho pruhu drzime lokalne, protoze neni krokem stupnice. */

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

/* Sjednuti s Cash.jsx: ta pouziva "Kč" s diakritikou (money() v Cash.jsx:31),
   tato obrazovka mela "Kc" bez ni. Mena je v data.js:2377 rozhodnuti, takze
   spravny glyf je soucasti mikrocopy, ne nova data. */
function castka(hodnota) {
  return `${data().cislo(Number(hodnota) || 0)} Kč`;
}

/* cislo() zamerne vraci "0" (data.js:2414-2420), takze castka(0) da nulu,
   ne prazdno. Prazdne sekce data-p=prazdno-roku a prazdno-predpovedi mluvi slovy
   a hlavicka souboru to slibuje. Bez guardu by vrchni metriky tvrdily cislo
   a spodni sekce slovo na teze obrazovce. Guard zavedla vlna 4, tato vlna
   jej zachovava beze zmeny. */
function castkaNeboSlovo(hodnota, prazdneSlovo) {
  return Number(hodnota) > 0 ? castka(hodnota) : prazdneSlovo;
}

/* Audit 245/34 U1.2: nulovy mesic nesmi mit 2 % pruh. D.rok() vraci vzdy
   12 mesicu i s nulovymi castkami (data.js:2742-2758), takze puvodni
   Math.max(2, ...) kreslil nulovym mesicum maly usek, ktery je na teto
   financni obrazovce nerozlisitelny od maleho realneho prijmu. Minimum 2 %
   zustava jen pro kladne hodnoty, aby se male realne prijmy neztratily. */
function sirka(hodnota, maximum) {
  const castkaMesice = Number(hodnota) || 0;
  if (castkaMesice <= 0 || maximum <= 0) return "0%";
  return `${Math.max(2, Math.round(castkaMesice / maximum * 100))}%`;
}

/* Sdilena MetricCard z data.css nevyctuje data-p na popisku a na hodnote,
   pritom oba hacky (soucetPopis, soucet) jsou casti kontraktu obrazovky.
   Proto pouzivame jeji DOM a tridy, ale komponujeme je lokalne: zadny hack
   se neztratil a vzhled zustava sdileny s ostatnimi money workspaces.
   D79: prvni karta nese summary=true, cili je to vyrazny rocni souhrn.
   Zvyrazneni neni zalozeno jen na barve: popisek "Last twelve months" rika
   vyznam slovy, hrana a souhrnna plocha jsou jen doplnek (HIG color).
   Hrana bere --apa-text-tertiary, ne akcent: akcent ma v noci na zvednute
   plose 3,82:1, coz je nad 3:1 pro ne-text, ale pod 4,5:1 pro text, a D28
   drzi kuze monochromatickou. Terciarni inkoust ma 4,66:1 ve dne a 6,61:1
   v noci, tedy prochazi i prisnejsi hranici. */
/* Audit 245/34 U1.1: hrana souhrnne karty nesmi rist s fokusnim tokenem.
   --apa-focus-width je 2 px v zakladu (tokens.css:46), ale 3 px ve vetvi
   prefers-contrast: more (tokens.css:210). Puvodni zapsani tokenu by v
   kontrastnim rezimu ztloustlo hranu o 1 px a zmenilo geometrii karty.
   Drzime literalni 2 px jako jinde v tomto souboru (gap 2 px u radku,
   YearCash.jsx:232 a :273); barva zustava --apa-text-tertiary. */
function Metric({ label, value, labelHook, valueHook, hint, summary = false }) {
  return (
    <Box component="section" className="pap-data-metric" data-ui="metric-card"
      data-ui-kind={summary ? "year-summary" : undefined}
      aria-label={`${label}: ${value}`}
      sx={{
        minWidth: 0,
        ...(summary ? {
          backgroundColor: "var(--apa-surface-2)",
          borderColor: "var(--apa-text-tertiary)",
          borderWidth: "2px",
          borderRadius: "var(--apa-radius-card)",
        } : {}),
      }}>
      <div className="pap-data-metric__row">
        <Typography component="h3" className="pap-data-metric__label"
          data-ui="metric-card-label" data-p={labelHook} color="inherit">
          {label}
        </Typography>
      </div>
      <Box component="p" className="pap-data-metric__value" data-ui="metric-card-value"
        sx={summary ? {
          fontSize: "var(--apa-font-size-hero)",
          lineHeight: "var(--apa-line-tight)",
        } : undefined}>
        <span data-p={valueHook}>{value}</span>
      </Box>
      {hint && (
        <Typography component="p" className="pap-data-metric__hint"
          data-ui="metric-card-hint" color="inherit">{hint}</Typography>
      )}
    </Box>
  );
}

/* Puvodni s5-card z missing-routes.css nahrazuje tokenovy povrch pres --apa-*.
   Dve sekce sdileji stejny inkoust v obou kuzich a brana stul je najde pres
   rodicovsky .money-workspace (stul.js:730-732). Polomer obsahove karty je
   --apa-radius-card (12), ne --apa-radius-control (8): control patri tlacitkum. */
function Panel({ hook, titleId, children }) {
  return (
    <Box component="section" className="money-section money-panel" data-p={hook}
      aria-labelledby={titleId}
      sx={{
        minWidth: 0,
        padding: "var(--apa-s3)",
        border: "1px solid var(--apa-separator)",
        borderRadius: "var(--apa-radius-card)",
        background: "var(--apa-surface)",
        color: "var(--apa-text)",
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
        height: "var(--apa-s1)",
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
  const titleId = useId();
  const paidId = useId();
  const forecastId = useId();

  /* D.rok() (data.js:2742-2758) vraci vzdy 12 mesicu, i kdyz jsou vsechny
     nulove. Puvodni podminka `mesice.length` proto nikdy neukazala prazdny
     stav a nulovy soucet se tvrdil jako cislo, zatimco nizsi sekce mluvily
     slovy. Voditko je soucet, ne delka pole; zadny mesic se nevyhazuje,
     jen se v prazdnem roce zobrazi slovo misto nuly. */
  const maPrijem = Number(model.prijem) > 0;

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const otevri = (view) => window.Etalon?.app?.jdi?.(view);

  /* Predchozi s5-workspace mel focus ring v missing-routes.css. Po prechodu
      na money.css jej drzime zde pres --apa-* tokeny, aby klavesovy fokus
      zustal videt i na prvcich mimo sdilene ui-control a pap-data tridy.
      --apa-focus-width roste na 3 ve vetvi prefers-contrast: more.
      Bezpecna oblast se pricita k existujicimu spodnimu padu money.css:
      na desktopu env() vraci 0, takze se geometrie 768 az 1920 nehne. */
  return (
    <Box component="main" className="money-workspace money-kasa-rok"
      data-view="kasa-rok" data-p="kasa-rok" data-ui="year-cash-workspace"
      aria-labelledby={titleId}
      sx={{
        paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom, 0px))",
        "& :focus-visible": {
          outline: "var(--apa-focus-width) solid var(--apa-focus)",
          outlineOffset: "var(--apa-focus-offset)",
        },
      }}>
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, year and forecast
          </Typography>
          <Typography className="money-title" component="h1" variant="h4" id={titleId}>Year and forecast</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            Twelve months paid, then six months of committed and weighted income ahead.
          </Typography>
        </div>
      </header>

      {/* money.css drzi rozstup na .money-metrics, MetricRow pouziva tridu
          z data.css. Vlastni margin vradi stejnych 24 bodu jako puvodni
          s5-workspace, aby se metriky nelepily na prvni sekci. Token --apa-s3
          ma stejnou hodnotu jako legacy --s3 (24), takze se nic neposune. */}
      <MetricRow data-p="prehled" sx={{ marginBottom: "var(--apa-s3)" }}>
        <Metric label="Last twelve months" labelHook="soucetPopis" valueHook="soucet" summary
          value={castkaNeboSlovo(model.prijem, "No paid invoices")}
          hint="Paid invoices dated in the last twelve months" />
        <Metric label="Monthly burn" valueHook="odtok"
          value={castkaNeboSlovo(model.odtok?.celkem, "Not recorded")}
          hint="Recorded outflow per month" />
        <Metric label="Retainer" valueHook="pausal"
          value={castkaNeboSlovo(model.pausal, "Not recorded")}
          hint="Recurring monthly income" />
      </MetricRow>

      <Panel hook="rok" titleId={paidId}>
        <div className="money-section-head">
          <Typography component="h2" variant="h5" id={paidId}>Paid by month</Typography>
          <Typography component="p" variant="body2" color="text.secondary">
            Amounts in Kč. Paid invoices grouped by month.
          </Typography>
        </div>
        {maPrijem ? (
          <ul className="money-list" data-p="mesice" aria-label="Paid invoices by month">
            {model.mesice.map((m, i) => (
              <li className="money-row" key={`${m.nazev}-${i}`} data-p="radek-mesice" data-mesic={m.popisek}>
                {/* money.css: .money-row-main neni sloupec (na rozdil od
                    puvodniho .s5-row-main), proto ho zde drzime pohromade.
                    Dva body mezi nadpisem a castkou jsou vedeni radku v ramci
                    jedne textove skupiny, ne krok rozvrhove stupnice D20. */}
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
            detail="No paid invoice yet. Monthly totals appear here as soon as one is recorded." />
        )}
        {maPrijem && model.najlepsi && (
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

      <Panel hook="predpoved" titleId={forecastId}>
        <div className="money-section-head">
          <Typography component="h2" variant="h5" id={forecastId}>Forecast, six months</Typography>
        </div>
        <Typography component="p" className="money-note" data-p="predpoved-soucet">
          {model.jiste > 0 ? `Committed ${castka(model.jiste)}` : "Nothing committed."}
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
                    {castkaNeboSlovo(m.jiste, "nothing")}{m.vazene > 0 ? ` · ${castka(m.vazene)} weighted` : ""}
                  </Typography>
                </Box>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState data-p="prazdno-predpovedi" icon="info" live
            title="Nothing expected."
            detail="No issued invoice and no live job yet. The forecast stays at zero until one is recorded." />
        )}
        <Typography component="p" className="money-note" data-p="poznama">
          Weighted is an estimate by phase, it is not added up.
        </Typography>
      </Panel>

      <Box className="money-workspace-actions" data-ui="year-cash-actions"
        sx={{ display: "flex", flexWrap: "wrap", gap: "var(--apa-s2)" }}>
        <Button variant="secondary" data-akce="otevriKasu"
          onClick={() => otevri("kasa")}>Open cash</Button>
        <Button variant="secondary" data-akce="otevriVyhled"
          onClick={() => otevri("vyhled")}>Open runway</Button>
      </Box>
    </Box>
  );
}

export default YearCashWorkspace;
