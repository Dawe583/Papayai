import { useEffect, useId, useRef, useState } from "react";
import {
  Box,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import AppIcon from "../AppIcon.jsx";
import { Button, TextField } from "../components/Controls.jsx";
import { EmptyState, MetricCard, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Growth: odchozi automatizace. D66 sem radí SEO, Radar, Outreach a LinkedIn
   workflow; SEO a Radar maji vlastni workspaces. Tady je centrala `automatizace`
   a jeji podpohledy. Vsechna data cte z D.db.li_* (tzv. pet prazdnych kolekci
   z migrace 19). Zadny lead ani odeslani se tu nevymysli. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai automation data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

/* Oznámení posílá appa (app.js:3573), ne data kontrakt. Ten rekni
   neexportuje, proto bylo dřívější data().rekni?.() tiché volání. */
function oznam(text) {
  window.Etalon?.app?.rekni?.(text);
}

/* Odběr vrací funkci, kterou useEffect použije jako úklid při odpojení
   (data-events.js:10-13). Bez ní by po každém přechodu zůstal viset posluchač
   a překresloval neviditelnou obrazovku. */
function useObnoveni() {
  const [, prekresli] = useState(0);
  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);
}

/* Sdílené ovládání už drží focus-visible přes .ui-control (controls.css:18-24),
   ale tamní barva je legacy --ui-fokus-barva. Rámec zde opakujeme na --apa-*
   tokenech (2 px, 2 px odsazení; ve zvýšeném kontrastu roste na 3 px podle
   tokens.css:141-149), aby byl soulad s HIG ověřitelný i v tomto souboru. */
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
  },
};

/* JEDEN vizuální slovník pro všech šest obrazovek. Před přestavbou braly
   s4-* třídy barvy z --neu-ink / --mat-regular (misc.css:22,39,55,60-63),
   nadpis z MUI variant h4 a velikosti z clamp(24px,3vw,34px) (misc.css:46-51).
   D79 vyžaduje jednu rodinu tokenů: vše níže čte výhradně --apa-* z
   tokens.css, žádná nová barva, žádný nový odstup ani poloměr nevznikl.

   MATERIAL: sklo je funkční vrstva a do obsahu nepatří (HIG materials,
   tokens.css:149-152). Karty, řádky i metriky nesou --apa-surface a
   --apa-surface-2, žádný inset stín ani reliéf.

   LANDMARK: AppShell drzi jediny <main> (AppShell.jsx:439-446), proto koren
   neni dalsi <main>, ale div s role=region a menem z<h1>. Puvodni znacka
   div zustava, takze shoda.js:477 necte cizi tag.

   TYPOGRAFIE: 11/13/15/20/28 px, váhy 400/500/600 a řádkování
   1,15/1,4/1,6 z tokens.css:87-108. Mikronapis je sentence case: HIG zakazuje
   "machine-like uppercase ornamentation" (apple-liquid-glass.md:158-163). */
const VIZ = {
  /* Kořen. Žádné pozadí: podklad kreslí AppShell, tady by se zdvojila plocha,
     kterou měří materialová brána. */
  koren: {
    width: "100%",
    minWidth: 0,
    maxWidth: "var(--ui-content, 1440px)",
    mx: "auto",
    px: "var(--apa-s2)",
    pt: "var(--apa-s3)",
    /* Spodní insert telefonu nesmí zakrýt poslední řádek. Na desktopu env()
       vrátí 0, takže se geometrie nezmění (tokens.css:67-76). */
    pb: "calc(var(--apa-s3) + var(--apa-safe-bottom, 0px))",
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s3)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    lineHeight: "var(--apa-line-base)",
    /* 402/768/1024/1440/1920: jen kroky --apa-s*, žádný nový odstup. */
    "@media (min-width: 768px)": {
      px: "var(--apa-s3)",
      pt: "var(--apa-s4)",
      gap: "var(--apa-s4)",
    },
    "@media (min-width: 1440px)": {
      px: "var(--apa-s4)",
      pt: "var(--apa-s5)",
      gap: "var(--apa-s5)",
    },
  },
  head: { minWidth: 0 },
  eyebrow: {
    display: "block",
    mb: "var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "none",
  },
  title: {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  intro: {
    mt: "var(--apa-s1)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },
  card: {
    minWidth: 0,
    p: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
    "@media (min-width: 768px)": { p: "var(--apa-s3)" },
  },
  akce: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s2)",
    mt: "var(--apa-s3)",
  },
  /* Sdílené komponenty (Data.jsx) mají vlastní CSS s nižší specificitou
     (0,1,0). Zdejší vnořené selektory jsou (0,2,0), proto přebijí výchozí
     --dat-* barvy a 180px rastrování bez zásahu do cizího souboru. */
  obsah: {
    "& .pap-data-metric-row": {
      display: "grid",
      /* 402 px => 2x2, od 768 px => 4 sloupce. 140 px je rozmer stopy,
         ne odstup ze stupnice (D20), proto neni token. */
      gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 140px), 1fr))",
      gap: "var(--apa-s2)",
      "@media (min-width: 1024px)": {
        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
      },
    },
    "& .pap-data-metric": {
      minWidth: 0,
      padding: "var(--apa-s2)",
      border: "1px solid var(--apa-separator)",
      borderRadius: "var(--apa-radius-control)",
      backgroundColor: "var(--apa-surface-2)",
      boxShadow: "none",
    },
    "& .pap-data-metric__label": {
      color: "var(--apa-text-secondary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-xs)",
      fontWeight: "var(--apa-weight-semibold)",
      lineHeight: "var(--apa-line-tight)",
    },
    "& .pap-data-metric__value": {
      margin: "var(--apa-s1) 0 0",
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-xl)",
      fontVariantNumeric: "tabular-nums",
      fontWeight: "var(--apa-weight-semibold)",
      lineHeight: "var(--apa-line-tight)",
      overflowWrap: "anywhere",
    },
    "& .MuiList-root": {
      mt: "var(--apa-s2)",
      py: 0,
    },
    "& .s4-radek": {
      minWidth: 0,
      minHeight: "var(--apa-touch)",
      gap: "var(--apa-s2)",
      padding: "var(--apa-s2)",
      border: "1px solid var(--apa-separator)",
      borderRadius: "var(--apa-radius-control)",
      backgroundColor: "var(--apa-surface-2)",
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      "&.MuiListItem-divider::after": { display: "none" },
    },
    "& .s4-radek + .s4-radek": { mt: "var(--apa-s1)" },
    "& .s4-radek .MuiListItemText-root": {
      minWidth: 0,
      mt: 0,
      mb: 0,
      flex: "1 1 140px",
    },
    "& .s4-radek .MuiListItemText-primary": {
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
      fontWeight: "var(--apa-weight-semibold)",
      lineHeight: "var(--apa-line-tight)",
      overflowWrap: "anywhere",
    },
    "& .s4-radek .MuiListItemText-secondary": {
      color: "var(--apa-text-secondary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-sm)",
      lineHeight: "var(--apa-line-base)",
      overflowWrap: "anywhere",
    },
    "& .s4-radek .MuiButton-root": { flexShrink: 0, minWidth: "var(--apa-touch)" },
    /* První zlom: na 402 px by dlouhý e-mail vytlačil akci mimo řádek.
       Text dostává pravý rezervovaný prostor pro secondaryAction, nikdy
       se nezlomí jen podle barvy. */
    "@media (max-width: 479.95px)": {
      "& .s4-radek": { flexWrap: "wrap", alignItems: "flex-start" },
      "& .s4-radek .MuiListItemText-root": {
        flex: "1 1 140px",
        pr: "calc(var(--apa-s5) + var(--apa-s1))",
      },
    },
    /* Prazdny stav zustava sdileny (EmptyState z Data.jsx): jen se nastavi
       tokenova barva, stredove zarovnani a klidny povrch. Zadny novy uzel,
       zadna nova akce, zadne vymyslene zaznamy. */
    "& .pap-data-empty": {
      alignItems: "center",
      maxWidth: "100%",
      padding: "var(--apa-s4) var(--apa-s2)",
      border: "1px dashed var(--apa-separator)",
      borderRadius: "var(--apa-radius-card)",
      backgroundColor: "var(--apa-surface-2)",
      textAlign: "center",
    },
    "& .pap-data-empty__icon": { color: "var(--apa-text-tertiary)" },
    "& .pap-data-empty__title": {
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
      fontWeight: "var(--apa-weight-semibold)",
      lineHeight: "var(--apa-line-tight)",
    },
    "& .pap-data-empty__detail": {
      maxWidth: "52ch",
      color: "var(--apa-text-secondary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-sm)",
      lineHeight: "var(--apa-line-base)",
    },
    /* Filtr ma trvaly popisek ze sdileneho TextField (vstupy.cjs:277-281);
       zde se jen odladi typografie a polomer na D79 slovnik. data-pole zustava
       na vstupu, protoze ho cte brana vstupy. */
    "& .s4-filtr": { width: "100%", maxWidth: 280, minWidth: 0 },
    "& .s4-filtr .ui-field-label": {
      color: "var(--apa-text-secondary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-sm)",
      fontWeight: "var(--apa-weight-semibold)",
    },
    "& .s4-filtr .MuiInputBase-input": {
      minHeight: "var(--apa-touch)",
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
    },
    "& .s4-filtr .MuiOutlinedInput-notchedOutline": {
      borderColor: "var(--apa-separator)",
      borderRadius: "var(--apa-radius-control)",
    },
  },
};

/* Statusy v D.db.li_* jsou strojové klíče (NEW, ACCEPTED, sent, connected,
   unread). Anglické UI je nesmí tisknout surově: známé klíče se přeloží a
   zbytek dostane jen velké písmeno. Žádný nový stav se nevymýšlí. */
const STAVY = { NEW: "New", ACCEPTED: "Accepted" };

function popisekStavu(hodnota, vychozi) {
  const surova = String(hodnota || vychozi);
  return STAVY[surova] || surova.charAt(0).toUpperCase() + surova.slice(1);
}

/* Audit 190 G2: filtr měl jen placeholder a aria-label, bez trvalého popisku,
   což apple-liquid-glass.md:107 zakazuje. Sdílený TextField (Controls.jsx:118)
   přidá skutečné <label htmlFor>, helper i data-ui, přičemž data-pole zůstává
   na vstupu pro bránu vstupy. 224 px je 28 násobků 8px ladderu (D20), původní
   220 px byl mimo stezku. */
function Filtr({ value, onChange, label, pole }) {
  /* FOKUS sem nepatri: Controls.jsx:215 predava sx na MUI FormControl
     root, ktery neni focusovatelny, takze &:focus-visible byl mrtvy.
     Skutecny input kryje controls.css:34-37. */
  return (
    <TextField
      size="small"
      label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="s4-filtr"
      inputProps={{ "data-pole": pole, "aria-label": label }}
      sx={{ minWidth: 224 }}
    />
  );
}

/* Hlavičky: původní holé <p> nahrazuje Typography s jednotnou typografickou
   škálou (audit 196 G7). D79 odstranil uppercase z .s4-eyebrow v misc.css;
   textTransform none je obranná konstanta proti navrácení ornamentu, barva
   je z --apa-* tokenu. */
function Hlavicka({ id, eyebrow, title, intro }) {
  return (
    <Box component="header" className="s4-head" sx={VIZ.head}>
      <Typography component="p" variant="caption" sx={VIZ.eyebrow}>
        {eyebrow}
      </Typography>
      <Typography className="s4-title" component="h1" variant="h4" id={id} sx={VIZ.title}>
        {title}
      </Typography>
      <Typography component="p" variant="body2" sx={VIZ.intro}>
        {intro}
      </Typography>
    </Box>
  );
}

/* Hlavni automatizace. data-view automatizace sedi na id z assignmentu, data-p
   na tutéz obrazovku. */
export function AutomationWorkspace() {
  const [bezi, setBezi] = useState(false);
  const titulekId = useId();
  const casovac = useRef(null);
  useObnoveni();

  /* Casovac se po odchodu z obrazovky zrusi, aby se nevolal setState na
     odpojeny prvek (audit U7-5). Bez cleanupu visel jeste 1500 ms. */
  useEffect(() => () => {
    if (casovac.current !== null) window.clearTimeout(casovac.current);
  }, []);

  const hunci = data().db?.li_hunts || [];
  const aktivni = hunci.filter((h) => h.active !== false).length;

  const spust = () => {
    setBezi(true);
    casovac.current = window.setTimeout(() => setBezi(false), 1500);
    oznam("Hunt started");
  };

  return (
    <Box
      role="region"
      className="s4-workspace"
      data-view="automatizace"
      data-p="automatizace"
      aria-labelledby={titulekId}
      sx={{ ...VIZ.koren, ...VIZ.obsah }}
    >
      <Hlavicka
        id={titulekId}
        eyebrow="Growth · Automation"
        title="Automation"
        intro="Outbound automation: leads, sends, accounts and replies in one place."
      />

      <Box component="section" className="s4-card" aria-label="Automation overview" sx={VIZ.card}>
        <MetricRow data-p="autMetriky" role="status" aria-label="Automation status">
          <MetricCard label="Active hunts" value={cislo(aktivni)} />
          <MetricCard label="Leads" value={cislo((data().db?.li_leads || []).length)} />
          <MetricCard label="Sends" value={cislo((data().db?.li_sends || []).length)} />
          <MetricCard label="Replies" value={cislo((data().db?.li_replies || []).length)} />
        </MetricRow>
        {/* Skupina má jméno a oznamuje změnu nápisu Start hunt na Running.
            Žádný nový uzel, jen ARIA na existujícím kontejneru. */}
        <Box component="div" className="s4-actions" role="group" aria-label="Automation controls" aria-live="polite" sx={VIZ.akce}>
          {/* Audit 190 G4: Running bez indikátoru byl falešný prvek. Sdílený
              Button přes loading (Controls.jsx:73-114) renderuje CircularProgress
              (Tocitko, Controls.jsx:56-65) a nastaví aria-busy. Variant primary
              zůstává jedinou contained akcí této obrazovky podle D76. */}
          <Button
            variant="primary"
            startIcon={<PlayArrowIcon fontSize="small" sx={{ fontSize: "var(--apa-font-size-lg)" }} />}
            data-akce="startHunt"
            loading={bezi}
            onClick={spust}
            sx={{ minHeight: "var(--apa-touch)", minWidth: "var(--apa-touch)", ...FOKUS }}
          >
            {bezi ? "Running" : "Start hunt"}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

/* Podpohled leadu. Prijeti leadu zapisuje pres D.zmen(). */
export function AutomationLeadsWorkspace() {
  const [filtr, setFiltr] = useState("");
  const titulekId = useId();
  useObnoveni();

  const leads = (data().db?.li_leads || []).filter((l) =>
    !filtr || String(l.email || l.name || l.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const prijmi = (id) => {
    data().zmen((d) => {
      const l = (d.li_leads || []).find((x) => x.id === id);
      if (l) l.status = "ACCEPTED";
      return id;
    });
    oznam("Lead accepted");
  };

  return (
    <Box
      role="region"
      className="s4-workspace"
      data-view="automation-leads"
      data-p="automation-leads"
      aria-labelledby={titulekId}
      sx={{ ...VIZ.koren, ...VIZ.obsah }}
    >
      <Hlavicka
        id={titulekId}
        eyebrow="Growth · Automation · Leads"
        title="Leads"
        intro="Candidates collected by automation. Review and convert them into work."
      />
      <Box component="section" className="s4-card" aria-label="Lead list" sx={VIZ.card}>
        <Filtr value={filtr} onChange={setFiltr} label="Filter leads" pole="leadFiltr" />
        <List data-automation-leads-seznam data-p="seznam" aria-label="Leads" sx={{ mt: "var(--apa-s2)" }}>
          {leads.length ? leads.map((l) => (
            <ListItem
              key={l.id}
              divider
              className="s4-radek"
              data-automation-lead-id={l.id}
              secondaryAction={
                <Button
                  size="small"
                  variant="secondary"
                  data-akce="prijmiLead"
                  aria-label={`Accept lead: ${l.name || l.email || l.id || "Lead"}`}
                  onClick={() => prijmi(l.id)}
                  startIcon={<AppIcon name="user-check" size="sm" />}
                  sx={{ minHeight: "var(--apa-touch)", minWidth: "var(--apa-touch)", ...FOKUS }}
                >
                  Accept
                </Button>
              }
            >
              <ListItemText
                primary={l.name || l.email || l.id || "Lead"}
                secondary={popisekStavu(l.status, "New")}
              />
            </ListItem>
          )) : (
            /* Audit 190 G7 a 196 G1: jeden sdílený EmptyState s tichým
               outline symbolem (AppIcon 32 v --apa-text-tertiary) a celou
               větou rozdělenou na title a detail. Žádná vymyšlená data. */
            <EmptyState
              icon="users"
              title="No leads yet"
              detail="Automation fills this list when a hunt runs."
            />
          )}
        </List>
      </Box>
    </Box>
  );
}

export function AutomationSendsWorkspace() {
  const [filtr, setFiltr] = useState("");
  const titulekId = useId();
  useObnoveni();
  const sends = (data().db?.li_sends || []).filter((s) =>
    !filtr || String(s.to || s.subject || s.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <Box
      role="region"
      className="s4-workspace"
      data-view="automation-sends"
      data-p="automation-sends"
      aria-labelledby={titulekId}
      sx={{ ...VIZ.koren, ...VIZ.obsah }}
    >
      <Hlavicka
        id={titulekId}
        eyebrow="Growth · Automation · Sends"
        title="Sends"
        intro="Outbound messages sent by automation and their state."
      />
      <Box component="section" className="s4-card" aria-label="Send list" sx={VIZ.card}>
        <Filtr value={filtr} onChange={setFiltr} label="Filter sends" pole="sendFiltr" />
        <List data-automation-sends-seznam data-p="seznam" aria-label="Sends" sx={{ mt: "var(--apa-s2)" }}>
          {sends.length ? sends.map((s) => (
            <ListItem key={s.id} divider className="s4-radek" data-automation-send-id={s.id}>
              <ListItemText
                primary={s.subject || s.to || s.id || "Send"}
                secondary={popisekStavu(s.status, "Sent")}
              />
            </ListItem>
          )) : (
            <EmptyState
              icon="send"
              title="No sends recorded"
              detail="Messages sent by automation will appear here."
            />
          )}
        </List>
      </Box>
    </Box>
  );
}

export function AutomationAccountsWorkspace() {
  const [filtr, setFiltr] = useState("");
  const titulekId = useId();
  useObnoveni();
  const accounts = (data().db?.li_accounts || []).filter((a) =>
    !filtr || String(a.email || a.name || a.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <Box
      role="region"
      className="s4-workspace"
      data-view="automation-accounts"
      data-p="automation-accounts"
      aria-labelledby={titulekId}
      sx={{ ...VIZ.koren, ...VIZ.obsah }}
    >
      <Hlavicka
        id={titulekId}
        eyebrow="Growth · Automation · Accounts"
        title="Accounts"
        intro="Connected automation accounts and their sync state."
      />
      <Box component="section" className="s4-card" aria-label="Account list" sx={VIZ.card}>
        <Filtr value={filtr} onChange={setFiltr} label="Filter accounts" pole="accountFiltr" />
        <List data-automation-accounts-seznam data-p="seznam" aria-label="Accounts" sx={{ mt: "var(--apa-s2)" }}>
          {accounts.length ? accounts.map((a) => (
            <ListItem key={a.id} divider className="s4-radek" data-automation-account-id={a.id}>
              <ListItemText
                primary={a.name || a.email || a.id || "Account"}
                secondary={popisekStavu(a.status, "Connected")}
              />
            </ListItem>
          )) : (
            <EmptyState
              icon="git-branch"
              title="No accounts connected"
              detail="Accounts you connect will show their sync state here."
            />
          )}
        </List>
      </Box>
    </Box>
  );
}

export function AutomationRepliesWorkspace() {
  const [filtr, setFiltr] = useState("");
  const titulekId = useId();
  useObnoveni();
  const replies = (data().db?.li_replies || []).filter((r) =>
    !filtr || String(r.from || r.subject || r.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <Box
      role="region"
      className="s4-workspace"
      data-view="automation-replies"
      data-p="automation-replies"
      aria-labelledby={titulekId}
      sx={{ ...VIZ.koren, ...VIZ.obsah }}
    >
      <Hlavicka
        id={titulekId}
        eyebrow="Growth · Automation · Replies"
        title="Replies"
        intro="Incoming replies from automation outreach, waiting for your answer."
      />
      <Box component="section" className="s4-card" aria-label="Reply list" sx={VIZ.card}>
        <Filtr value={filtr} onChange={setFiltr} label="Filter replies" pole="replyFiltr" />
        <List data-automation-replies-seznam data-p="seznam" aria-label="Replies" sx={{ mt: "var(--apa-s2)" }}>
          {replies.length ? replies.map((r) => (
            <ListItem key={r.id} divider className="s4-radek" data-automation-reply-id={r.id}>
              <ListItemText
                primary={r.from || r.subject || r.id || "Reply"}
                secondary={popisekStavu(r.status, "Unread")}
              />
            </ListItem>
          )) : (
            <EmptyState
              icon="mail"
              title="No replies yet"
              detail="Incoming answers to automated messages will appear here."
            />
          )}
        </List>
      </Box>
    </Box>
  );
}

/* Outreach pracuje s otevrenymi nalezy Radaru. Prijeti zapisuje pres
   prijmiNalez(), ktery zaradi zmenu do fronty a zalozi kartu i slib. */
export function OutreachWorkspace() {
  const [filtr, setFiltr] = useState("");
  const titulekId = useId();
  useObnoveni();

  const nalezy = (((data().radarStav ? data().radarStav() : null) || {}).nalezy || [])
    .filter((n) => !n.prijato);
  const filtrovani = nalezy.filter((n) =>
    !filtr || String(n.nazev || n.text || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const prijmi = (nalez) => {
    /* radarStav() vyrabi plytke kopie (data.js:4924), takze mutace n.prijato
       uvnitr zmen() netvori deltu a nic se neulozi. Spravna cesta je
       prijmiNalez(), ktery zapise d.radar.prijate pres zmen(). */
    data().prijmiNalez(nalez);
    oznam("Lead accepted");
  };

  return (
    <Box
      role="region"
      className="s4-workspace"
      data-view="outreach"
      data-p="outreach"
      aria-labelledby={titulekId}
      sx={{ ...VIZ.koren, ...VIZ.obsah }}
    >
      <Hlavicka
        id={titulekId}
        eyebrow="Growth · Outreach"
        title="Outreach"
        intro="Open findings waiting for contact: accept, schedule or decline."
      />
      <Box component="section" className="s4-card" aria-label="Outreach list" sx={VIZ.card}>
        <Filtr value={filtr} onChange={setFiltr} label="Filter leads" pole="outreachFiltr" />
        <List data-outreach-seznam data-p="seznam" aria-label="Outreach findings" sx={{ mt: "var(--apa-s2)" }}>
          {filtrovani.length ? filtrovani.map((n) => (
            <ListItem
              key={n.id}
              divider
              className="s4-radek"
              data-outreach-id={n.id}
              secondaryAction={
                <Button
                  size="small"
                  variant="secondary"
                  data-akce="prijmiLead"
                  aria-label={`Accept lead: ${n.nazev || n.text || n.id || "Lead"}`}
                  onClick={() => prijmi(n)}
                  startIcon={<AppIcon name="user-check" size="sm" />}
                  sx={{ minHeight: "var(--apa-touch)", minWidth: "var(--apa-touch)", ...FOKUS }}
                >
                  Accept
                </Button>
              }
            >
              <ListItemText primary={n.nazev || n.text || n.id || "Lead"} />
            </ListItem>
          )) : (
            <EmptyState
              icon="radar"
              title="No open leads"
              detail="All findings from Radar have been decided."
            />
          )}
        </List>
      </Box>
    </Box>
  );
}
