import { useEffect, useMemo, useState } from "react";
import { Box, Button, Card, Typography } from "@mui/material";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Kasa-rok. Plachta s rokem a predpovedi. S3 Money zatim neni v trunku,
   proto tady zadny soubor z Money neimportuji a ctu jen hotove vypocty
   D.rok(), D.obratRok(), D.odtok() a D.predpoved(). Zadny mesic ani
   castka se nevymysli: prazdny rok i prazdna predpoved se rikaji slovy. */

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
   a spodni sekce slovo na teze obrazovce. */
function castkaNeboSlovo(hodnota, prazdneSlovo) {
  return Number(hodnota) > 0 ? castka(hodnota) : prazdneSlovo;
}

function sirka(hodnota, maximum) {
  return maximum > 0 ? `${Math.max(2, Math.round((Number(hodnota) || 0) / maximum * 100))}%` : "0%";
}

export function YearCashWorkspace() {
  const [verze, setVerze] = useState(0);
  const model = useMemo(readModel, [verze]);

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const otevri = (view) => window.Etalon?.app?.jdi?.(view);

  return (
    <Box component="main" className="s5-workspace s5-kasa-rok" data-view="kasa-rok" data-p="kasa-rok" data-ui="year-cash-workspace">
      <header className="s5-head">
        <p className="s5-eyebrow">Money · year and forecast</p>
        <Typography className="s5-title" component="h1" variant="h4">Year and forecast</Typography>
        <p className="s5-intro">Twelve months paid, then six months of committed and weighted income ahead.</p>
      </header>

      <div className="s5-metrics" data-p="prehled">
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label" data-p="soucetPopis">Last twelve months</span>
          <strong className="s5-metric-value" data-p="soucet">{model.mesice.length ? castka(model.prijem) : "No paid invoices"}</strong>
        </Card>
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">Monthly burn</span>
          <strong className="s5-metric-value" data-p="odtok">{castkaNeboSlovo(model.odtok?.celkem, "Not recorded")}</strong>
        </Card>
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">Retainer</span>
          <strong className="s5-metric-value" data-p="pausal">{castkaNeboSlovo(model.pausal, "Not recorded")}</strong>
        </Card>
      </div>

      <Card className="s5-card" data-p="rok">
        <h2 className="s5-card-title">Paid by month</h2>
        {model.mesice.length ? (
          <ul className="s5-list" data-p="mesice">
            {model.mesice.map((m, i) => (
              <li className="s5-row" key={`${m.nazev}-${i}`} data-p="radek-mesice" data-mesic={m.popisek}>
                <span className="s5-row-main">
                  <strong>{m.popisek}</strong>
                  <span className="s5-row-sub">{castka(m.castka)}</span>
                </span>
                <span className="s5-bar" aria-hidden="true">
                  <span className="s5-bar-fill" style={{ width: sirka(m.castka, model.maximum) }} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="s5-empty" data-p="prazdno-roku">
            <p className="s5-empty-title">The year is empty so far.</p>
            <p className="s5-empty-copy">No paid invoice yet. The bars show up as soon as the first month adds up.</p>
          </div>
        )}
        {model.najlepsi && (
          <p className="s5-note" data-p="nejlepsi">{model.najlepsi.popisek} was the strongest month.</p>
        )}
        {model.obrat && (
          <p className="s5-note" data-p="dph">
            Turnover {castka(model.obrat.obrat)} of {castka(model.obrat.limit)} VAT threshold. {castka(model.obrat.zbyva)} left.
          </p>
        )}
      </Card>

      <Card className="s5-card" data-p="predpoved">
        <h2 className="s5-card-title">Forecast, six months</h2>
        <p className="s5-note" data-p="predpoved-soucet">
          {model.jiste > 0 ? `Committed ${castka(model.jiste)}` : "nothing committed"}
        </p>
        {model.predpoved.length && (model.jiste > 0 || model.vazene > 0) ? (
          <ul className="s5-list" data-p="seznam-predpovedi">
            {model.predpoved.map((m, i) => (
              <li className="s5-row" key={`${m.nazev || m.mesic}-${i}`} data-p="radek-predpovedi">
                <span className="s5-row-main">
                  <strong>{m.nazev || (m.mesic ? data().datumKratce(m.mesic) : "Month")}</strong>
                  <span className="s5-row-sub">
                    {castka(m.jiste)}{m.vazene > 0 ? ` · ${castka(m.vazene)} weighted` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="s5-empty" data-p="prazdno-predpovedi">
            <p className="s5-empty-title">Nothing expected.</p>
            <p className="s5-empty-copy">No issued invoice and no live job. The forecast is then zero and the runway shortens by itself.</p>
          </div>
        )}
        <p className="s5-note" data-p="poznama">Weighted is an estimate by phase, it is not added up.</p>
      </Card>

      <div className="s5-actions">
        <Button className="s5-hit" variant="outlined" data-akce="otevriKasu"
          onClick={() => otevri("kasa")} sx={{ minHeight: 44 }}>Open cash</Button>
        <Button className="s5-hit" variant="outlined" data-akce="otevriVyhled"
          onClick={() => otevri("vyhled")} sx={{ minHeight: 44 }}>Open runway</Button>
      </div>
    </Box>
  );
}

export default YearCashWorkspace;
