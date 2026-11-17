import { useEffect, useState } from "react";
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

/* Audit 190 G2: filtr měl jen placeholder a aria-label, bez trvalého popisku,
   což apple-liquid-glass.md:107 zakazuje. Sdílený TextField (Controls.jsx:118)
   přidá skutečné <label htmlFor>, helper i data-ui, přičemž data-pole zůstává
   na vstupu pro bránu vstupy. 224 px je 28 násobků 8px ladderu (D20), původní
   220 px byl mimo stezku. */
function Filtr({ value, onChange, label, pole }) {
  return (
    <TextField
      size="small"
      label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      inputProps={{ "data-pole": pole, "aria-label": label }}
      sx={{ minWidth: 224 }}
    />
  );
}

/* Hlavičky: původní holé <p> nahrazuje Typography s jednotnou typografickou
   škálou (audit 196 G7). Původní .s4-eyebrow měl text-transform uppercase
   z misc.css:43, což HIG (apple-liquid-glass.md:162) zakazuje, proto je zde
   textTransform none a barva z --apa-* tokenu. */
function Hlavicka({ eyebrow, title, intro }) {
  return (
    <header className="s4-head">
      <Typography
        component="p"
        variant="caption"
        sx={{ display: "block", mb: 1, color: "var(--apa-text-tertiary)", textTransform: "none" }}
      >
        {eyebrow}
      </Typography>
      <Typography className="s4-title" component="h1" variant="h4" sx={{ color: "var(--apa-text)" }}>
        {title}
      </Typography>
      <Typography component="p" variant="body2" sx={{ mt: 1, color: "var(--apa-text-secondary)" }}>
        {intro}
      </Typography>
    </header>
  );
}

/* Hlavni automatizace. data-view automatizace sedi na id z assignmentu, data-p
   na tutéz obrazovku. */
export function AutomationWorkspace() {
  const [bezi, setBezi] = useState(false);
  useObnoveni();

  const hunci = data().db?.li_hunts || [];
  const aktivni = hunci.filter((h) => h.active !== false).length;

  const spust = () => {
    setBezi(true);
    window.setTimeout(() => setBezi(false), 1500);
    data().rekni?.("Hunt started");
  };

  return (
    <Box className="s4-workspace" data-view="automatizace" data-p="automatizace">
      <Hlavicka
        eyebrow="Growth · Automation"
        title="Automation"
        intro="Outbound automation: leads, sends, accounts and replies in one place."
      />

      <Box component="section" className="s4-card">
        <MetricRow data-p="autMetriky" role="status" aria-label="Automation status">
          <MetricCard label="Active hunts" value={cislo(aktivni)} />
          <MetricCard label="Leads" value={cislo((data().db?.li_leads || []).length)} />
          <MetricCard label="Sends" value={cislo((data().db?.li_sends || []).length)} />
          <MetricCard label="Replies" value={cislo((data().db?.li_replies || []).length)} />
        </MetricRow>
        <div className="s4-actions">
          {/* Audit 190 G4: Running bez indikátoru byl falešný prvek. Sdílený
              Button přes loading (Controls.jsx:73-114) renderuje CircularProgress
              (Tocitko, Controls.jsx:56-65) a nastaví aria-busy. Variant primary
              zůstává jedinou contained akcí této obrazovky podle D76. */}
          <Button
            variant="primary"
            startIcon={<PlayArrowIcon fontSize="small" sx={{ fontSize: 20 }} />}
            data-akce="startHunt"
            loading={bezi}
            onClick={spust}
            sx={{ minHeight: "var(--apa-touch)", ...FOKUS }}
          >
            {bezi ? "Running" : "Start hunt"}
          </Button>
        </div>
      </Box>
    </Box>
  );
}

/* Podpohled leadu. Prijeti leadu zapisuje pres D.zmen(). */
export function AutomationLeadsWorkspace() {
  const [filtr, setFiltr] = useState("");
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
    data().rekni?.("Lead accepted");
  };

  return (
    <Box className="s4-workspace" data-view="automation-leads" data-p="automation-leads">
      <Hlavicka
        eyebrow="Growth · Automation · Leads"
        title="Leads"
        intro="Candidates collected by automation. Review and convert them into work."
      />
      <Box component="section" className="s4-card">
        <Filtr value={filtr} onChange={setFiltr} label="Filter leads" pole="leadFiltr" />
        <List data-automation-leads-seznam data-p="seznam" sx={{ mt: 2 }}>
          {leads.length ? leads.map((l) => (
            <ListItem
              key={l.id}
              divider
              data-automation-lead-id={l.id}
              secondaryAction={
                <Button
                  size="small"
                  variant="secondary"
                  data-akce="prijmiLead"
                  onClick={() => prijmi(l.id)}
                  startIcon={<AppIcon name="user-check" size="sm" />}
                  sx={{ minHeight: "var(--apa-touch)", ...FOKUS }}
                >
                  Accept
                </Button>
              }
            >
              <ListItemText
                primary={l.name || l.email || l.id || "Lead"}
                secondary={l.status || "NEW"}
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
  useObnoveni();
  const sends = (data().db?.li_sends || []).filter((s) =>
    !filtr || String(s.to || s.subject || s.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <Box className="s4-workspace" data-view="automation-sends" data-p="automation-sends">
      <Hlavicka
        eyebrow="Growth · Automation · Sends"
        title="Sends"
        intro="Outbound messages sent by automation and their state."
      />
      <Box component="section" className="s4-card">
        <Filtr value={filtr} onChange={setFiltr} label="Filter sends" pole="sendFiltr" />
        <List data-automation-sends-seznam data-p="seznam" sx={{ mt: 2 }}>
          {sends.length ? sends.map((s) => (
            <ListItem key={s.id} divider data-automation-send-id={s.id}>
              <ListItemText
                primary={s.subject || s.to || s.id || "Send"}
                secondary={s.status || "sent"}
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
  useObnoveni();
  const accounts = (data().db?.li_accounts || []).filter((a) =>
    !filtr || String(a.email || a.name || a.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <Box className="s4-workspace" data-view="automation-accounts" data-p="automation-accounts">
      <Hlavicka
        eyebrow="Growth · Automation · Accounts"
        title="Accounts"
        intro="Connected automation accounts and their sync state."
      />
      <Box component="section" className="s4-card">
        <Filtr value={filtr} onChange={setFiltr} label="Filter accounts" pole="accountFiltr" />
        <List data-automation-accounts-seznam data-p="seznam" sx={{ mt: 2 }}>
          {accounts.length ? accounts.map((a) => (
            <ListItem key={a.id} divider data-automation-account-id={a.id}>
              <ListItemText
                primary={a.name || a.email || a.id || "Account"}
                secondary={a.status || "connected"}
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
  useObnoveni();
  const replies = (data().db?.li_replies || []).filter((r) =>
    !filtr || String(r.from || r.subject || r.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <Box className="s4-workspace" data-view="automation-replies" data-p="automation-replies">
      <Hlavicka
        eyebrow="Growth · Automation · Replies"
        title="Replies"
        intro="Incoming replies from automation outreach, waiting for your answer."
      />
      <Box component="section" className="s4-card">
        <Filtr value={filtr} onChange={setFiltr} label="Filter replies" pole="replyFiltr" />
        <List data-automation-replies-seznam data-p="seznam" sx={{ mt: 2 }}>
          {replies.length ? replies.map((r) => (
            <ListItem key={r.id} divider data-automation-reply-id={r.id}>
              <ListItemText
                primary={r.from || r.subject || r.id || "Reply"}
                secondary={r.status || "unread"}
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

/* Outreach pracuje s otevrenymi nalezy Radaru. Prijeti zapisuje pres zmen(). */
export function OutreachWorkspace() {
  const [filtr, setFiltr] = useState("");
  useObnoveni();

  const nalezy = (((data().radarStav ? data().radarStav() : null) || {}).nalezy || [])
    .filter((n) => !n.prijato);
  const filtrovani = nalezy.filter((n) =>
    !filtr || String(n.nazev || n.text || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const prijmi = (id) => {
    data().zmen((d) => {
      const n = ((d.radarStav && d.radarStav().nalezy) || []).find((x) => x.id === id);
      if (n) n.prijato = true;
      return id;
    });
    data().rekni?.("Lead accepted");
  };

  return (
    <Box className="s4-workspace" data-view="outreach" data-p="outreach">
      <Hlavicka
        eyebrow="Growth · Outreach"
        title="Outreach"
        intro="Open findings waiting for contact: accept, schedule or decline."
      />
      <Box component="section" className="s4-card">
        <Filtr value={filtr} onChange={setFiltr} label="Filter leads" pole="outreachFiltr" />
        <List data-outreach-seznam data-p="seznam" sx={{ mt: 2 }}>
          {filtrovani.length ? filtrovani.map((n) => (
            <ListItem
              key={n.id}
              divider
              data-outreach-id={n.id}
              secondaryAction={
                <Button
                  size="small"
                  variant="secondary"
                  data-akce="prijmiLead"
                  onClick={() => prijmi(n.id)}
                  startIcon={<AppIcon name="user-check" size="sm" />}
                  sx={{ minHeight: "var(--apa-touch)", ...FOKUS }}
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
