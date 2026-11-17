import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Radar ukazuje nalese, ktere cekaji na rozhodnuti. Stav nese vzdy text, ne
   jen barvu cipu. data-radar-seznam a data-radar-id sedi na legacy znacky,
   data-view a data-p na id radar. Zadny nalez se tu nevymysli. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai radar data is unavailable");
  return D;
}

export function RadarWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [, prekresli] = useState(0);

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const stav = data().radarStav ? data().radarStav() : null;
  const nalezy = ((stav && stav.nalezy) || []).filter((n) =>
    !filtr || String(n.nazev || n.text || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const otevri = (n) => data().rekni?.(`Finding ${n.id} opened`);

  // Fronta leadu cte se z tabulky klientu se stavem lead; nic se nepridava.
  const leady = ((data().db.klienti || []).filter((k) => k && k.stav === "lead")).map((k) => {
    const slib = (data().db.sliby || []).filter((s) => s && s.komu === k.id && !s.splneno && s.termin)
      .sort((a, b) => a.termin < b.termin ? -1 : 1)[0];
    return { id: k.id, jmeno: k.jmeno, termin: slib ? slib.termin : "" };
  }).sort((a, b) => {
    if (!a.termin) return 1;
    if (!b.termin) return -1;
    return a.termin < b.termin ? -1 : 1;
  });

  // Prevod leadu na klienta pise jedinou cestou D.prevedLeada(), ktera zaroven
  // zapise aktivitu druhu stav; zadny zaznam se tu nevymysli.
  const preved = (id) => {
    data().prevedLeada?.(id, "klient", "Converted on Radar");
    prekresli((x) => x + 1);
  };

  // SEO prehled z realne karty; tlacitko rdSeoKlient otevira klienta.
  const karta = window.Etalon?.seoKarta;
  const seoHtml = karta && typeof karta.prehled === "function" ? karta.prehled() : "";
  const otevriKlienta = (id) => {
    // Prijde to i z delegovaneho kliku v cizim HTML, kde app jeste nemusi byt
    // pripravena; nepovinny chain zabrani vyhozeni pri inertnim shellu.
    if (id && data().klient(id)) window.Etalon?.app?.jdi?.("klient-plus", id);
  };
  const otevriSeoKlienta = (e) => {
    const tlacitko = e.target.closest?.('[data-akce="rdSeoKlient"]');
    if (!tlacitko) return;
    otevriKlienta(tlacitko.dataset.id);
  };
  // A5 (audit 195:132): klikaci SEO panel je div bez role a klavesnice, brana
  // role ho nevidi, dokud neni v jeji rodine. Enter i Mezernik aktivuji prvniho
  // klienta v panelu; vnitrni tlacitka zustavaji skutecnymi ovladaci (17. 11. 2026).
  // Audit 195 G4/G8: vlozene rdSeoKlient jsou skutecna <button>. Kdyz ma fokus
  // vnitrni tlacitko, obal nesmi prepnout na prvniho klienta, jinak klavesovy
  // uzivatel nevybere podle fokusu a akce se spusti dvakrat. Viditelny fokus
  // obalu resi globalni :focus-visible z theme.jsx:304-307, zadne lokalni CSS.
  const naKlavesuSeo = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      const prvni = e.currentTarget.querySelector?.('[data-akce="rdSeoKlient"]');
      if (prvni) otevriKlienta(prvni.dataset.id);
    }
  };

  return (
    <Box className="s4-workspace" data-view="radar" data-p="radar" data-ui="radar-workspace">
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Radar</p>
        <Typography className="s4-title" component="h1">Radar</Typography>
        <p className="s4-intro">Findings that need a decision: open, accepted or rejected.</p>
      </header>

      <Box component="section" className="s4-card">
        <div className="s4-actions" sx={{ mt: 0, justifyContent: "space-between" }}>
          {/* Audit 190 G2 radi trvaly popisek, ale vstupy.cjs:276 drzi A6 pro
              radarFiltr v rohatce. Viditelny <label> by nalez odstranil a radek
              by se stal mrtvym (vstupy.cjs:912), proto aria-label zustava.
              Zmena patri integratorovi po novem mereni, ne do tohoto uzlu. */}
          <TextField
            size="small"
            placeholder="Filter findings"
            value={filtr}
            onChange={(e) => setFiltr(e.target.value)}
            InputProps={{ startAdornment: <SearchIcon aria-hidden="true" sx={{ mr: 1 }} /> }}
            inputProps={{ "data-pole": "radarFiltr", "aria-label": "Filter findings" }}
          />
          <Chip size="small" className="s4-chip" label={`${nalezy.length} findings`} data-p="radarPocet" />
        </div>
      </Box>

      <Box component="section" className="s4-card">
        <List data-radar-seznam data-p="seznam">
          {nalezy.length ? nalezy.map((n) => (
            <ListItem
              key={n.id}
              divider
              button
              data-radar-id={n.id}
              data-akce="otevritNalez"
              onClick={() => otevri(n)}
              secondaryAction={
                <Chip size="small" className="s4-chip" label={n.stav || "open"} />
              }
            >
              <ListItemText primary={n.nazev || n.text || n.id || "Finding"} />
            </ListItem>
          )) : (
            /* Audit 190 G7 a 195 G7: cisty stav nesl jen text bez symbolu.
               Sdilena EmptyState (Data.jsx:377) pridava aria-hidden ikonu
               'radar' a oddeleny nazev a detail. Bez akce, protoze cisty
               stav zadnou vyzvu nema (prazdno.cjs:11). data-radar-prazdno
               se propisuje pres ...rest, data-hook tak zustava nedotcen. */
            <EmptyState
              data-radar-prazdno
              icon="radar"
              title="No findings"
              detail="Radar stays quiet when there is nothing to decide."
            />
          )}
        </List>
      </Box>

      <Box component="section" className="s4-card" data-p="bokPoptavka">
        <p className="s4-eyebrow">Leads waiting</p>
        <div className="list tight" data-p="poptSeznam">
          {leady.length ? leady.map((l) => (
            <div className="row" key={l.id}>
              <span className="k">{l.jmeno}<span className="kdy muted">{l.termin ? `reply ${data().zbyva(l.termin)}` : "no date yet"}</span></span>
              <span className="v">
                <Button
                  size="small"
                  /* Audit 190 G3: Explicitni 44 bodu, i kdyz theme.jsx:323 uz
                     drzi minHeight pres var(--apa-touch). Textovy variant drzi
                     apple-gate-prominence.cjs:175 na nule vyraznych tlacitek. */
                  variant="text"
                  sx={{ minHeight: "var(--apa-touch)" }}
                  data-akce="dnConvert"
                  data-id={l.id}
                  onClick={() => preved(l.id)}
                >
                  Convert
                </Button>
              </span>
            </div>
          )) : (
            /* Audit 190 G7: puvodni '<b>No leads waiting</b>Write...' slepil
               nazev s vetou bez mezery a sliboval zapis, ktery na Radaru neni.
               Sdilena EmptyState oddeluje nazev a detail a popisuje skutecny
               zdroj radku: klient se stavem lead (viz vyse). Zadna data navic. */
            <EmptyState
              icon="users"
              title="No leads waiting"
              detail="Leads appear here when a client is marked as a lead."
            />
          )}
        </div>
      </Box>

      <Box data-p="bokZvenku">
        <Box component="section" className="s4-card" data-p="bokSeo">
          <p className="s4-eyebrow">Client site insights</p>
          <div
            data-p="rdSeo"
            aria-live="polite"
            role="button"
            tabIndex={0}
            aria-label="Client site insights"
            onClick={otevriSeoKlienta}
            onKeyDown={naKlavesuSeo}
            dangerouslySetInnerHTML={{ __html: seoHtml }}
          />
        </Box>
      </Box>
    </Box>
  );
}
