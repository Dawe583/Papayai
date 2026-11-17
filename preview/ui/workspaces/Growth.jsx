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
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import HowToRegIcon from "@mui/icons-material/HowToReg";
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

function useObnoveni() {
  const [, prekresli] = useState(0);
  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);
}

function Filtr({ value, onChange, label, pole }) {
  return (
    <TextField
      size="small"
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      inputProps={{ "data-pole": pole, "aria-label": label }}
      sx={{ minWidth: 220 }}
    />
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
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Automation</p>
        <Typography className="s4-title" component="h1">Automation</Typography>
        <p className="s4-intro">
          Outbound automation: leads, sends, accounts and replies in one place.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <div className="s4-metrics" data-p="autMetriky">
          <div className="s4-metric">
            <span className="s4-metric-label">Active hunts</span>
            <span className="s4-metric-value">{cislo(aktivni)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Leads</span>
            <span className="s4-metric-value">{cislo((data().db?.li_leads || []).length)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Sends</span>
            <span className="s4-metric-value">{cislo((data().db?.li_sends || []).length)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Replies</span>
            <span className="s4-metric-value">{cislo((data().db?.li_replies || []).length)}</span>
          </div>
        </div>
        <div className="s4-actions">
          <Button
            variant="contained"
            startIcon={<PlayArrowIcon />}
            data-akce="startHunt"
            disabled={bezi}
            onClick={spust}
            sx={{ minHeight: 44 }}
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
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Automation · Leads</p>
        <Typography className="s4-title" component="h1">Leads</Typography>
        <p className="s4-intro">Candidates collected by automation. Review and convert them into work.</p>
      </header>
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
                  variant="outlined"
                  data-akce="prijmiLead"
                  onClick={() => prijmi(l.id)}
                  startIcon={<HowToRegIcon />}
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
            <div className="s4-empty">
              <Typography variant="body2">No leads yet. Automation fills this list when it runs.</Typography>
            </div>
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
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Automation · Sends</p>
        <Typography className="s4-title" component="h1">Sends</Typography>
        <p className="s4-intro">Outbound messages sent by automation and their state.</p>
      </header>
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
            <div className="s4-empty">
              <Typography variant="body2">No sends yet.</Typography>
            </div>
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
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Automation · Accounts</p>
        <Typography className="s4-title" component="h1">Accounts</Typography>
        <p className="s4-intro">Connected automation accounts and their sync state.</p>
      </header>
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
            <div className="s4-empty">
              <Typography variant="body2">No accounts connected yet.</Typography>
            </div>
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
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Automation · Replies</p>
        <Typography className="s4-title" component="h1">Replies</Typography>
        <p className="s4-intro">Incoming replies from automation outreach, waiting for your answer.</p>
      </header>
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
            <div className="s4-empty">
              <Typography variant="body2">No replies yet.</Typography>
            </div>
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
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Outreach</p>
        <Typography className="s4-title" component="h1">Outreach</Typography>
        <p className="s4-intro">Open findings waiting for contact: accept, schedule or decline.</p>
      </header>
      <Box component="section" className="s4-card">
        <Filtr value={filtr} onChange={setFiltr} label="Filter leads" pole="outreachFiltr" />
        <List data-outreach-seznam data-p="seznam" sx={{ mt: 2 }}>
          {filtrovani.length ? filtrovani.map((n) => (
            <ListItem
              key={n.id}
              divider
              data-outreach-id={n.id}
              secondaryAction={
                <Button size="small" variant="outlined" data-akce="prijmiLead" onClick={() => prijmi(n.id)}>
                  Accept
                </Button>
              }
            >
              <ListItemText primary={n.nazev || n.text || n.id || "Lead"} />
            </ListItem>
          )) : (
            <div className="s4-empty">
              <Typography variant="body2">No open leads. All findings have been decided.</Typography>
            </div>
          )}
        </List>
      </Box>
    </Box>
  );
}
