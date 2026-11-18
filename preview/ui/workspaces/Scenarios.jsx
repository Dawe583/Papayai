import { useEffect, useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
// V5-23: ikona obnoveni dava tlacitku Clear levers vizualni vyznam, aby
// nebylo mozne akci prehlednout jen podle textu (HIG 2.1, 2.4). Ikona je
// dekorativni, popisek nese text a pristupne jmeno zaroven.
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { MetricRow, MetricCard, Table, ChartFrame } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./money.css";

// S3: Scenarios je myslenkovy pokus. Zmeny ziji jen v React state a nic
// se neuklada (data.js:3747-3766). D.scenar() pocita tu samou simulaci
// jako Runway, takze se odpovedi nemohou rozejit. Zadna zakazka ani
// klient se zde nevytvari: vsechno cte z existujicich dat.

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Scenarios data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function number(value) {
  return data().cislo(Number(value) || 0);
}

// D79 N06: null neni "over a year", ale "model to nespocital". Kdyz chybi
// zustatek, data.js:3966-3970 runway vypne a duvod rika proc; tvrdit pres rok
// by byl vymysleny udaj. Stejne slovo cte i ChartFrame empty (N04 nize).
function weeks(value) {
  if (value === null || value === undefined) return "Beyond the model";
  return data().kusy(value, "week");
}

function parseAmount(value) {
  return Number(String(value || "").replace(/\s/g, "").replace(",", "."));
}

// Klienti, u kterych ma ztrata co ubrat. Vystavene faktury se
// nezapocitavaji: za odvedenou praci se plati i po odchodu, presne
// tak jako v D.scenar().
function atRiskClients() {
  const D = data();
  const names = {};
  D.pipeline().forEach((item) => {
    if (item.druh !== "faktura" && item.klient) names[item.klient] = true;
  });
  return (D.db.klienti || []).filter((client) => client && names[client.jmeno]);
}

// Vlastni SVG, staticky, zadna animace ani cizi graficky kod. D79 N03:
// barva pruhu prichazi z tokenu pres root sx, zadny raw hex v komponente.
// Oprava 245/38 U1-1 a U1-2: scale je explicitni referencni hodnota od
// volajiciho, ne maximum jedne rady. Jednohodnotova rada by se jinak
// normalizovala sama na sebe (100 Kc i 500 000 Kc = plny pruh). Nulova
// hodnota dostava jednopixelovou znacku na zakladne, aby nebyla neviditelna.
function Bars({ values, muted = [], scale }) {
  const width = Math.max(values.length, 1) * 48;
  const top = Number.isFinite(scale) && scale > 0
    ? scale
    : Math.max(1, ...values.map((value) => Math.abs(Number(value) || 0)));
  return (
    <svg className="money-bars" viewBox={`0 0 ${width} 120`}
      preserveAspectRatio="none" aria-hidden="true" focusable="false" data-s3-scenario-bars>
      {values.map((value, index) => {
        const raw = Math.abs(Number(value) || 0);
        const height = Math.max(raw ? 4 : 0, Math.min(100, raw / top * 100));
        const drawHeight = raw ? height : 1;
        return (
          <rect key={index} x={index * 48 + 10} y={110 - drawHeight} width={28} height={drawHeight} rx={raw ? 2 : 0}
            className={muted[index] ? "money-bars-muted" : undefined} />
        );
      })}
    </svg>
  );
}

export function ScenariosWorkspace() {
  const [version, setVersion] = useState(0);
  const [levers, setLevers] = useState({ jobAmount: "", jobStart: "", clientId: "", retainer: "", weeks: "" });

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);

  const model = useMemo(() => {
    const D = data();
    const clients = atRiskClients();
    const changes = [];
    const jobAmount = parseAmount(levers.jobAmount);
    if (Number.isFinite(jobAmount) && jobAmount > 0) {
      changes.push({ co: "zakazka", cena: Math.round(jobAmount), odKdy: levers.jobStart || D.den(D.dnes()) });
    }
    if (levers.clientId) changes.push({ co: "ztrataKlienta", klient: levers.clientId });
    const retainer = parseAmount(levers.retainer);
    if (Number.isFinite(retainer) && retainer > 0) {
      changes.push({ co: "pausal", castka: Math.round(retainer) });
    }
    const timeOff = parseAmount(levers.weeks);
    if (Number.isFinite(timeOff) && timeOff > 0) {
      changes.push({ co: "volno", tydnu: timeOff });
    }
    return {
      clients,
      changes,
      result: D.scenar(changes),
      retainerMonthly: D.pausalniPrijem(),
    };
  }, [levers, version]);

  const { result, changes, clients } = model;
  const hasBalance = !result.duvod;
  const pulled = changes.length > 0;
  const beforeWeeks = result.pred.tydnu;
  const afterWeeks = result.po.tydnu;
  // F5: null tydnu znamena "mimo model", ne nulovy runway. Audit 191 bod 4
  // z puvodnich :102-103 a :183 meri 4bodovy pruh, ktery klamne tvrdi
  // "zadny runway". ChartFrame empty misto cisla, zadna vymyslena hodnota.
  const runwayUncertain = beforeWeeks == null || afterWeeks == null;
  // Oprava 245/38 U1-2: jedna referencni hodnota pro oba pruhy runwaye,
  // ne samonormovani. Presne cislo cte uzivatel v popisku pod pruhem.
  const runwayScale = Math.max(1, Number(beforeWeeks) || 0, Number(afterWeeks) || 0);

  const reset = () => setLevers({ jobAmount: "", jobStart: "", clientId: "", retainer: "", weeks: "" });

  const leverColumns = [
    { key: "name", label: "Lever", rowHeader: true },
    { key: "value", label: "Value", numeric: true, render: (row) => row.value },
    { key: "unit", label: "Unit" },
  ];
  const leverRows = [];
  if (parseAmount(levers.jobAmount) > 0) {
    leverRows.push({ name: "Take a job", value: number(Math.round(parseAmount(levers.jobAmount))), unit: "Kč" });
  }
  if (levers.clientId) {
    const client = clients.find((item) => item.id === levers.clientId);
    leverRows.push({ name: "Lose a client", value: client ? client.jmeno : "unknown", unit: "client" });
  }
  if (parseAmount(levers.retainer) > 0) {
    leverRows.push({ name: "Agree a retainer", value: number(Math.round(parseAmount(levers.retainer))), unit: "Kč a month" });
  }
  if (parseAmount(levers.weeks) > 0) {
    leverRows.push({ name: "Take time off", value: number(parseAmount(levers.weeks)), unit: "weeks" });
  }

  return (
    <Box component="main" className="money-workspace money-scenarios"
      /* D79 N01-N04: jeden korenovy sx mapuje tento workspace na jediny
         slovnik --apa-* z tokens.css, stejne jako Today.jsx:242-272. Zadny
         novy hex, zadna nova zavislost, zadny glass na obsahove vrstve
         (tokens.css:149-156). Barvy pruhu a focus kruhu jsou jedine vizualni
         zmeny; oba se odviji z existujicich tokenu a jsou flag pro ZNOVU. */
      sx={{
        '& .money-eyebrow': { color: 'var(--apa-text-tertiary)' },
        '& .money-intro, & .money-note, & .money-caption': { color: 'var(--apa-text-secondary)' },
        // money.css:125 kresli rect pres currentColor; barevny zdroj tedy
        // sedi do tokenu zde, ne do dalsiho CSS souboru ciziho vlastnika.
        '& .money-bars': { color: 'var(--apa-accent)' },
        // Summary v ChartFrame neni .ui-control, proto ho pokryje tento
        // kruh. Jeho 44 px uz drzi sdilena data.css:575-583, zde se nic
        // neprepisuje. Obrys je mimo tok, zadna nova geometrie.
        '& :focus-visible': {
          outline: 'var(--apa-focus-width) solid var(--apa-focus)',
          outlineOffset: 'var(--apa-focus-offset)',
        },
      }}
      data-view="scenarios" data-p="scenarios" data-ui="scenarios-workspace">
      <header className="money-header">
        <div className="money-header-copy">
          <Typography className="money-eyebrow" component="p" variant="caption" color="text.secondary">
            Money, what if
          </Typography>
          <Typography className="money-title" component="h1" variant="h4">Scenarios</Typography>
          <Typography className="money-intro" component="p" variant="body2" color="text.secondary">
            Pull a lever and compare runway with and without it. Nothing here is saved.
          </Typography>
        </div>
        {/* V5-23: ikona odlisuje akci od ostatnich tlacitek. Zamerne se
            nedavaria aria-label: viditelny text "Clear levers" uz je dobre
            jmeno a odlisny aria-label by porusil WCAG 2.5.3 (jmeno musi
            obsahovat viditelny text). Sdilena Button nese 44 bodu, data-ui,
            data-state a focus-visible pres ui-control (controls.css:18). */}
        {/* D79 N05: explicitni 44 px cil z --apa-touch (tokens.css:36).
            Sdilena Controls.css uz stejnou hodnotu drzi, token ji zde dela
            viditelnou a nemeri se zadna nova geometrie. Text, ikona, hook
            a disabled stav zustavaji. */}
        <Button variant="secondary" onClick={reset} disabled={!pulled}
          sx={{ minHeight: "var(--apa-touch)" }}
          startIcon={<RestartAltIcon />}>Clear levers</Button>
      </header>

      {/* A4: duvod, proc model nema zustatek, je chyba, ne info (audit
          195 :144). G6: inline oznam neni uzivatelsky vyzadana akce,
          proto status a polite misto assertivniho alertu (audit 191 bod 6). */}
      {!hasBalance && (
        <UiAlert severity="error" urgency="status" className="money-error">
          {result.duvod}
        </UiAlert>
      )}

      {/* D79 N04: rada metrik je pojmenovana skupina. Bez jmena cte ctenarka
          pet cisel bez souvislosti; data-ui="metric-row" z Data.jsx zustava. */}
      <MetricRow role="group" aria-label="Scenario comparison">
        <Box data-p="predTydnu">
          <MetricCard label="Runway today" value={weeks(beforeWeeks)} hint="Without any change" />
        </Box>
        <Box data-p="poTydnu">
          {/* V5-23: bez jezdcu neexistuje "scenario" od ktereho by se dalo
              odlisovat. Puvodni staly popisek tvrdil "With the pulled levers",
              i kdyz zadny nebyl; textova hodnota se ridi stejnym pulled jako
              tlacitko Clear levers (viz nize). */}
          <MetricCard label="In this scenario" value={weeks(afterWeeks)}
            hint={pulled ? "With the pulled levers" : "No lever pulled, same as today"} />
        </Box>
        <Box data-p="rozdil">
          <MetricCard label="Difference" value={result.rozdilTydnu === null ? "Unknown" : weeks(result.rozdilTydnu)}
            /* D79 N06: bez zustatku neni duvodem "beyond the model", ale
               "runway se vypocita az po zustatku" (data.js:3969). */
            hint={!hasBalance
              ? "Runway needs an opening balance"
              : result.rozdilTydnu === null
                ? "One runway sits beyond the model"
                : "Change in runway"} />
        </Box>
        <Box data-p="dopad">
          {/* G5: jednotka Kc zustava v unit, cislo nese jen hodnotu. Puvodni
              money() + unit="Kc" psalo "10 000 Kc Kc" (audit 191 bod 5). */}
          <MetricCard label="Within a year" value={number(Math.abs(result.dopadKc))} unit="Kč"
            hint={result.dopadKc > 0 ? "more income" : result.dopadKc < 0 ? "less income" : "no lever pulled"} />
        </Box>
        <Box data-p="bokProtiTelo">
          {/* V5-23: "1 clients" byla gramaticka vada anglickeho UI. Misto
              lokalniho ternary pouzivame sdilenou kusy() z data.js:2468,
              kde je anglicky mnozny tvar na jednom miste pro celou appku. */}
          <MetricCard label="Retainers in care" value={number(model.retainerMonthly)} unit="Kč a month"
            hint={`${data().kusy(clients.length, "client")} with future work`} />
        </Box>
      </MetricRow>

      <Box className="money-charts">
        <Box className="money-chart" data-p="mira">
          <ChartFrame title="Runway before and after" caption="Weeks until the account reaches zero"
            units="weeks"
            empty={runwayUncertain}
            /* D79 N04/N06: prazdny graf zustava pro null runway netknuty.
               Rozlisujeme jen duvod: bez zustatku se runway vubec nepocita,
               za obzorem je odhad. Oba texty jsou anglicke a bez fikce. */
            emptyText={hasBalance
              ? "A runway extends beyond the model."
              : "A runway needs an opening balance. Set one in the Runway workspace."}
            series={[{ key: "weeks", label: "Runway" }]}
            points={[
              { label: "Today", weeks: weeks(beforeWeeks) },
              { label: "Scenario", weeks: weeks(afterWeeks) },
            ]}
            textAlternative={`Runway today is ${weeks(beforeWeeks)}. With the pulled levers it is ${weeks(afterWeeks)}. ${
              result.rozdilTydnu === null
                ? hasBalance
                  ? "The difference is not counted because one runway sits beyond the model."
                  : "The difference is not counted because runway needs an opening balance."
                : `Difference: ${weeks(result.rozdilTydnu)}.`
            }`}>
            <div className="money-plot-body">
              <Bars values={[beforeWeeks, afterWeeks]} muted={[true, false]} scale={runwayScale} />
              <div className="money-labels">
                {/* Oprava 245/38 U1-2: hodnota u pruhu dava vysce meritko;
                    jednotka zustava jen v units="weeks" nahore, ne dvakrat. */}
                <span className="money-label">Today: {number(beforeWeeks)}</span>
                <span className="money-label">Scenario: {number(afterWeeks)}</span>
              </div>
            </div>
          </ChartFrame>
        </Box>
        <Box className="money-chart" data-p="dopadCislo">
          <ChartFrame title="Income impact within a year" caption="Difference over the twelve month horizon"
            units="Kč" series={[{ key: "impact", label: "Impact" }]}
            points={[{ label: "Impact", impact: number(result.dopadKc) }]}
            /* N09: aktivni jezdec muze mit nulovy dopad (volno pred prusecikem,
               data.js:3954). Rict "change by 0 Kc" protireci viditelnemu
               "No change"; textova alternativa rika to same slovem. */
            textAlternative={result.dopadKc === 0
              ? pulled
                ? "The pulled levers do not change income within a year."
                : "No lever is pulled, so the income impact is zero."
              : `The pulled levers change income within a year by ${money(result.dopadKc)}.`}>
            {/* V5-23: sloupec kresli absolutni castku, takze by ztrata
                vypadala jako zisk. HIG 2.10 zakazuje, aby smer hodnoty nesla
                jen skryta tabulka pod details; pridavame viditelny popisek
                se znaminkem a slovem. Barva ani pruhlednost nejsou jedinym
                nositelem vyznamu a textova alternativa zustava. */}
            <div className="money-plot-body">
              {/* Oprava 245/38 U1-1: jediny sloupec nema vzhledem k cemukoliv
                  meritko, proto se samonormovana kresba rusi. Smer i castku
                  nese popisek; Kc zustava jednou v units nahore, ne dvakrat. */}
              <div className="money-labels">
                <span className="money-label">
                  {result.dopadKc < 0 ? "Less income" : result.dopadKc > 0 ? "More income" : "No change"}: {number(Math.abs(result.dopadKc))}
                </span>
              </div>
            </div>
          </ChartFrame>
        </Box>
      </Box>

      <Box className="money-columns">
        <Box className="money-column money-section" data-p="pristroj">
          <Typography component="h2" variant="h5" gutterBottom>Pull a lever</Typography>
          {/* D79 N04: ctyri jezdce jsou pojmenovana skupina; role=group neni
              ovladaci prvek, brana ji jako bezJmena nepocita. Vsechny input
              hooky, nativni select a helperTexty zustavaji nedotceny. */}
          <div className="money-form" role="group" aria-label="Scenario levers">
            <div className="money-form-grid">
              <TextField label="New job price, Kč" inputMode="decimal" value={levers.jobAmount}
                inputProps={{ "data-s3-scenario-job": true }}
                onChange={(event) => setLevers({ ...levers, jobAmount: event.target.value })}
                helperText="Counted as certain income over four weeks." />
              {/* V5-23: nativni datum nerika, co znamena prazdne pole.
                 Doplnujici helperText to rika a zaroven vyrovnava vysku
                 obou policek v mrice. */}
              <TextField label="Starts" type="date" value={levers.jobStart} InputLabelProps={{ shrink: true }}
                onChange={(event) => setLevers({ ...levers, jobStart: event.target.value })}
                helperText="Leave empty to start today." />
            </div>
            {/* A2: nativni select vystavi skutecny <select> v AX storme.
                MUI MenuItem vklada skryty input s aria-hidden (audit 195
                G1, puvodni :215), ktery brana povazuje za ovladac, ctenar
                ho vsak ignoruje. inputProps nese jmeno a data hooky
                sdileneho TextField, zustavaji i value a onChange. */}
            {/* V5-23: prazdny vyber nesmel zustat bez vysvetleni. Sdilena
                TextField pres aria-describedby (controls.css:199) cte
                helperText ctecce, takze duvod neni jen vizualni. Text se
                objevi jen kdyz neni koho ztratit, bez vymyslenych dat. */}
            <TextField select label="Lose a client" value={levers.clientId}
              SelectProps={{ native: true }}
              inputProps={{ "aria-label": "Lose a client" }}
              helperText={clients.length === 0
                ? "No client with future work is recorded, so there is no one to lose here."
                : undefined}
              onChange={(event) => setLevers({ ...levers, clientId: event.target.value })}>
              <option value="">Nobody</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>{client.jmeno}</option>
              ))}
            </TextField>
            <div className="money-form-grid">
              {/* N08: "until signed" rikal opak toho, co model dela. data.js:3900
                  pocita pausal jako jisty prijem jeste pred podpisem a varuje
                  v seznamu varovani. Pomocny text je tedy strucny a pravdivy,
                  riziko nese az warning; castka a hook se nemeni. */}
              <TextField label="Retainer, Kč a month" inputMode="decimal" value={levers.retainer}
                onChange={(event) => setLevers({ ...levers, retainer: event.target.value })}
                helperText="Treated as certain income in this scenario." />
              <TextField label="Time off, weeks" inputMode="decimal" value={levers.weeks}
                onChange={(event) => setLevers({ ...levers, weeks: event.target.value })} />
            </div>
          </div>
        </Box>

        <Box className="money-column money-section" data-p="bokProti">
          <Typography component="h2" variant="h5" gutterBottom>Pulled levers</Typography>
          <Table caption="Current lever values, amounts in Kč" columns={leverColumns}
            rows={leverRows} rowKey="name" emptyText="No lever is pulled. This is the unchanged forecast." />
          {/* G6: kazde varovani je inline status, ne vyzadana akce (audit
              191 bod 6). Assertivni alert u kazdeho radku by prerusil
              ctenare, role status a polite to resi. */}
          {result.varovani.length > 0 && (
            <Box>
              {/* V5-23: seznam varovani byl div s radou alertu, ktere maji
                  stejne vychozi jmeno "Status" (Overlays.jsx:530). Ul/li da
                  ctenarce pocet polozek a label pojmenuje kazdy status.
                  money-list uz v money.css:205 resetuje list-style. */}
              <Box component="ul" className="money-list" aria-label="Scenario warnings">
                {result.varovani.map((item, index) => (
                  <Box component="li" key={`${item.druh}-${index}`}>
                    {/* N08: kazdy alert mel stejne pristupne jmeno. Poradi
                        dava ctenarce orientaci v seznamu, urgency="status"
                        a viditelny text varovani zustavaji netknute. */}
                    <UiAlert severity="warning" urgency="status"
                      label={`Scenario warning ${index + 1} of ${result.varovani.length}`}
                      className="money-error">{item.text}</UiAlert>
                  </Box>
                ))}
              </Box>
              {/* V5-23: barva z --apa-text-secondary zustava v soukladu s
                  obema kuzemi i increased contrast (tokens.css:86, :117,
                  :141). Vysvetleni znameni, ze varovani nemeni cisla nahore. */}
              <Typography component="p" variant="caption" className="money-note"
                sx={{ color: "var(--apa-text-secondary)" }}>
                Warnings explain what the model left out. The numbers above stay as calculated.
              </Typography>
            </Box>
          )}
          <Typography component="p" variant="body2" color="text.secondary" className="money-note">
            A scenario is a thought, not a decision. Levers live only in this screen and are never written to data.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default ScenariosWorkspace;
