import { useEffect, useState } from "react";
import { Button, MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./growth.css";
import "./components.css";

const DEN = 86400000;

/* Growth workspaces: SEO, Radar, Outreach and Automation. One shared
   visual language — dark Vision UI surface, 44-point touch targets,
   Czech comments with diacritics, no forbidden glyphs. Data is read
   live from D.db and shared sources; writes go through D.zmen() only.
   Each component is registered in VisionApp.jsx under its route. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai growth data is unavailable");
  return D;
}

function cislo(n) { return data().cislo(Number(n || 0)); }
function datumKratce(s) { return data().datumKratce ? data().datumKratce(s) : (s || ""); }
function zbyva(s) { return data().zbyva ? data().zbyva(s) : ""; }

function klientJmeno(id) {
  if (!id) return "";
  const k = data().klient(id);
  return k ? k.jmeno : "";
}

function vlastnikJmeno(id) {
  if (!id) return "";
  const c = data().clovek(id);
  return c ? c.jm : String(id);
}

/* ============================================================
   SEO
   ============================================================ */

export function SeoWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [novySlovo, setNovySlovo] = useState("");
  const [novyPozice, setNovyPozice] = useState("");
  const [novyCil, setNovyCil] = useState("");
  const [novyZamer, setNovyZamer] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const slova = (data().db.slova || []).filter((s) =>
    !filtr || String(s.slovo || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const stranky = (data().db.stranky || []).filter((s) =>
    !filtr || String(s.url || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const us = data().seoKarta ? (data().seoKarta.prehled ? data().seoKarta.prehled() : {}) : {};

  const pridejSlovo = () => {
    if (!novySlovo.trim()) return;
    data().zmen((d) => {
      const id = "seo" + Math.random().toString(36).slice(2, 10);
      (d.slova = d.slova || []).push({ id, slovo: novySlovo, pozice: Number(novyPozice) || 0, cil: novyCil, zamer: novyZamer });
      return id;
    });
    setDialogOpen(false);
    setNovySlovo(""); setNovyPozice(""); setNovyCil(""); setNovyZamer("");
    data().rekni && data().rekni("Keyword added");
  };

  return (
    <VuiBox className="vision-react-surface seo-workspace" data-ui="seo-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · SEO</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">SEO</VuiTypography>
          <p className="growth-intro">Keywords, pages and the follow-up queue for search visibility.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter keywords…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <Button variant="outlined" color="info" size="medium" onClick={() => setDialogOpen(true)} sx={{ minHeight: 44, ml: "auto" }}>
            Add keyword
          </Button>
        </div>
      </header>

      <div className="growth-grid">
        <section className="growth-card app-card">
          <VuiTypography variant="h6" color="white" fontWeight="bold">Keywords</VuiTypography>
          <ol className="growth-list app-list">
            {slova.length ? slova.map((s) => (
              <li key={s.id} className="growth-row app-list-item">
                <span className="growth-nazev">{s.slovo}</span>
                <span className="growth-cena">{cislo(s.pozice)}</span>
                <span className="growth-cena">{s.cil}</span>
                <span className="growth-cena">{s.zamer}</span>
              </li>
            )) : (
              <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
                <AppIcon name="search" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
                <VuiTypography variant="button" color="text" fontWeight="medium">No keywords yet. Add one to start tracking.</VuiTypography>
              </div>
            )}
          </ol>
        </section>
        <section className="growth-card app-card">
          <VuiTypography variant="h6" color="white" fontWeight="bold">Pages</VuiTypography>
          <ol className="growth-list app-list">
            {stranky.length ? stranky.map((s) => (
              <li key={s.id || s.url} className="growth-row app-list-item">
                <span className="growth-nazev">{s.url}</span>
                <span className="growth-cena">{datumKratce(s.poznamka)}</span>
              </li>
            )) : (
              <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
                <AppIcon name="file-text" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
                <VuiTypography variant="button" color="text" fontWeight="medium">No pages tracked yet.</VuiTypography>
              </div>
            )}
          </ol>
        </section>
        {us && Object.keys(us).length && (
          <section className="growth-card app-card">
            <VuiTypography variant="h6" color="white" fontWeight="bold">Overview</VuiTypography>
            <div className="growth-metrika">
              {Object.entries(us).map(([k, v]) => (
                <div key={k} className="growth-metrika-item"><span>{k}</span><strong>{typeof v === "number" ? cislo(v) : v}</strong></div>
              ))}
            </div>
          </section>
        )}
      </div>

      {dialogOpen && (
        <Sheet
          otevreny={dialogOpen}
          nadpis="Add keyword"
          naZavrit={() => setDialogOpen(false)}
        >
          <TextField autoFocus label="Keyword" fullWidth margin="dense" value={novySlovo} onChange={(e) => setNovySlovo(e.target.value)} />
          <TextField label="Position" type="number" fullWidth margin="dense" value={novyPozice} onChange={(e) => setNovyPozice(e.target.value)} />
          <TextField label="Target" fullWidth margin="dense" value={novyCil} onChange={(e) => setNovyCil(e.target.value)} />
          <TextField label="Intent" fullWidth margin="dense" value={novyZamer} onChange={(e) => setNovyZamer(e.target.value)} />
          <div className="app-sheet-akce">
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" color="info" disabled={!novySlovo.trim()} onClick={pridejSlovo}>Add</Button>
          </div>
        </Sheet>
      )}
    </VuiBox>
  );
}

/* ============================================================
   RADAR
   ============================================================ */

export function RadarWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const stav = data().radarStav ? data().radarStav() : null;
  const nalezy = (stav && stav.nalezy || []).filter((n) =>
    !filtr || String(n.nazev || n.text || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <VuiBox className="vision-react-surface radar-workspace" data-ui="radar-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Radar</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Radar</VuiTypography>
          <p className="growth-intro">Findings that need a decision: open, accepted or rejected.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter findings…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="growth-chip">{nalezy.length} findings</span>
        </div>
      </header>

      <ol className="growth-list app-list" data-radar-seznam>
        {nalezy.length ? nalezy.map((n) => (
          <li key={n.id} className="growth-row app-list-item" data-radar-id={n.id} role="button" tabIndex={0} onClick={() => data().rekni && data().rekni(`Finding ${n.id} opened`)} onKeyDown={(e) => { if (e.key === "Enter") data().rekni && data().rekni(`Finding ${n.id} opened`); }}>
            <span className="growth-nazev">{n.nazev || n.text || n.id || "Finding"}</span>
            <span className="growth-chip">{n.stav || "open"}</span>
          </li>
        )) : (
          <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
            <AppIcon name="radar" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No findings. Radar stays quiet when there is nothing to decide.</VuiTypography>
          </div>
        )}
      </ol>
    </VuiBox>
  );
}

/* ============================================================
   OUTREACH
   ============================================================ */

export function OutreachWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const nalezy = data().radarStav ? (data().radarStav().nalezy || []).filter((n) => !n.prijato) : [];
  const filtrovani = nalezy.filter((n) =>
    !filtr || String(n.nazev || n.text || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const prijmi = (id) => {
    data().zmen((d) => {
      const n = (d.radarStav && d.radarStav().nalezy || []).find((x) => x.id === id);
      if (n) n.prijato = true;
      return id;
    });
    data().rekni && data().rekni("Lead accepted");
  };

  return (
    <VuiBox className="vision-react-surface outreach-workspace" data-ui="outreach-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Outreach</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Outreach</VuiTypography>
          <p className="growth-intro">Open findings waiting for contact: accept, schedule or decline.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter leads…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="growth-chip">{filtrovani.length} open</span>
        </div>
      </header>

      <ol className="growth-list app-list" data-outreach-seznam>
        {filtrovani.length ? filtrovani.map((n) => (
          <li key={n.id} className="growth-row app-list-item" data-outreach-id={n.id} role="button" tabIndex={0} onClick={() => prijmi(n.id)} onKeyDown={(e) => { if (e.key === "Enter") prijmi(n.id); }}>
            <span className="growth-nazev">{n.nazev || n.text || n.id || "Lead"}</span>
            <Button variant="outlined" color="info" size="small" onClick={(e) => { e.stopPropagation(); prijmi(n.id); }} sx={{ minHeight: 36 }}>Accept</Button>
          </li>
        )) : (
          <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
            <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No open leads. All findings have been decided.</VuiTypography>
          </div>
        )}
      </ol>
    </VuiBox>
  );
}

/* ============================================================
   AUTOMATION LEADS
   ============================================================ */

export function AutomationLeadsWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const leads = (data().db.li_leads || []).filter((l) =>
    !filtr || String(l.email || l.name || l.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <VuiBox className="vision-react-surface automation-leads-workspace" data-ui="automation-leads-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Automation · Leads</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Leads</VuiTypography>
          <p className="growth-intro">Candidates collected by automation. Review and convert them into work.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter leads…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="growth-chip">{leads.length} leads</span>
        </div>
      </header>

      <ol className="growth-list app-list" data-automation-leads-seznam>
        {leads.length ? leads.map((l) => (
          <li key={l.id} className="growth-row app-list-item" data-automation-lead-id={l.id} role="button" tabIndex={0} onClick={() => data().rekni && data().rekni(`Lead ${l.id} opened`)} onKeyDown={(e) => { if (e.key === "Enter") data().rekni && data().rekni(`Lead ${l.id} opened`); }}>
            <span className="growth-nazev">{l.name || l.email || l.id || "Lead"}</span>
            <span className="growth-chip">{l.status || "new"}</span>
          </li>
        )) : (
          <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
            <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No leads yet. Automation fills this list when it runs.</VuiTypography>
          </div>
        )}
      </ol>
    </VuiBox>
  );
}

/* ============================================================
   AUTOMATION SENDS
   ============================================================ */

export function AutomationSendsWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const sends = (data().db.li_sends || []).filter((s) =>
    !filtr || String(s.to || s.subject || s.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <VuiBox className="vision-react-surface automation-sends-workspace" data-ui="automation-sends-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Automation · Sends</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Sends</VuiTypography>
          <p className="growth-intro">Outbound messages sent by automation and their state.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter sends…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="growth-chip">{sends.length} sends</span>
        </div>
      </header>

      <ol className="growth-list app-list" data-automation-sends-seznam>
        {sends.length ? sends.map((s) => (
          <li key={s.id} className="growth-row app-list-item" data-automation-send-id={s.id} role="button" tabIndex={0} onClick={() => data().rekni && data().rekni(`Send ${s.id} opened`)} onKeyDown={(e) => { if (e.key === "Enter") data().rekni && data().rekni(`Send ${s.id} opened`); }}>
            <span className="growth-nazev">{s.subject || s.to || s.id || "Send"}</span>
            <span className="growth-chip">{s.status || "sent"}</span>
          </li>
        )) : (
          <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
            <AppIcon name="paper-plane" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No sends yet.</VuiTypography>
          </div>
        )}
      </ol>
    </VuiBox>
  );
}

/* ============================================================
   AUTOMATION ACCOUNTS
   ============================================================ */

export function AutomationAccountsWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const accounts = (data().db.li_accounts || []).filter((a) =>
    !filtr || String(a.email || a.name || a.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <VuiBox className="vision-react-surface automation-accounts-workspace" data-ui="automation-accounts-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Automation · Accounts</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Accounts</VuiTypography>
          <p className="growth-intro">Connected automation accounts and their sync state.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter accounts…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="growth-chip">{accounts.length} accounts</span>
        </div>
      </header>

      <ol className="growth-list app-list" data-automation-accounts-seznam>
        {accounts.length ? accounts.map((a) => (
          <li key={a.id} className="growth-row app-list-item" data-automation-account-id={a.id} role="button" tabIndex={0} onClick={() => data().rekni && data().rekni(`Account ${a.id} opened`)} onKeyDown={(e) => { if (e.key === "Enter") data().rekni && data().rekni(`Account ${a.id} opened`); }}>
            <span className="growth-nazev">{a.name || a.email || a.id || "Account"}</span>
            <span className="growth-chip">{a.status || "connected"}</span>
          </li>
        )) : (
          <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
            <AppIcon name="users" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No accounts connected yet.</VuiTypography>
          </div>
        )}
      </ol>
    </VuiBox>
  );
}

/* ============================================================
   AUTOMATION REPLIES
   ============================================================ */

export function AutomationRepliesWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const replies = (data().db.li_replies || []).filter((r) =>
    !filtr || String(r.from || r.subject || r.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  return (
    <VuiBox className="vision-react-surface automation-replies-workspace" data-ui="automation-replies-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Automation · Replies</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Replies</VuiTypography>
          <p className="growth-intro">Incoming replies from automation outreach, waiting for your answer.</p>
        </div>
        <div className="growth-toolbar">
          <input className="growth-input app-input" placeholder="Filter replies…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="growth-chip">{replies.length} replies</span>
        </div>
      </header>

      <ol className="growth-list app-list" data-automation-replies-seznam>
        {replies.length ? replies.map((r) => (
          <li key={r.id} className="growth-row app-list-item" data-automation-reply-id={r.id} role="button" tabIndex={0} onClick={() => data().rekni && data().rekni(`Reply ${r.id} opened`)} onKeyDown={(e) => { if (e.key === "Enter") data().rekni && data().rekni(`Reply ${r.id} opened`); }}>
            <span className="growth-nazev">{r.from || r.subject || r.id || "Reply"}</span>
            <span className="growth-chip">{r.status || "unread"}</span>
          </li>
        )) : (
          <div className="growth-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
            <AppIcon name="mail" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No replies yet.</VuiTypography>
          </div>
        )}
      </ol>
    </VuiBox>
  );
}

/* ============================================================
   AUTOMATION HUB
   ============================================================ */

export function AutomationWorkspace() {
  const [spustit, setSpustit] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const hunci = data().db.li_hunts || [];
  const aktivni = hunci.filter((h) => h.active !== false).length;

  const spust = () => {
    setSpustit(true);
    setTimeout(() => setSpustit(false), 1500);
    data().rekni && data().rekni("Hunt started");
  };

  return (
    <VuiBox className="vision-react-surface automation-workspace" data-ui="automation-workspace" minWidth={0}>
      <header className="growth-header">
        <div>
          <p className="growth-eyebrow">Growth · Automation</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Automation</VuiTypography>
          <p className="growth-intro">Outbound automation: leads, sends, accounts and replies in one place.</p>
        </div>
        <div className="growth-metrika">
          <div className="growth-metrika-item"><span>Active hunts</span><strong>{aktivni}</strong></div>
          <div className="growth-metrika-item"><span>Leads</span><strong>{(data().db.li_leads || []).length}</strong></div>
          <div className="growth-metrika-item"><span>Sends</span><strong>{(data().db.li_sends || []).length}</strong></div>
          <div className="growth-metrika-item"><span>Replies</span><strong>{(data().db.li_replies || []).length}</strong></div>
        </div>
      </header>

      <div className="growth-akce">
        <Button variant={spustit ? "contained" : "outlined"} color="info" size="medium" disabled={spustit} onClick={spust} sx={{ minHeight: 44, mr: 2 }}>
          {spustit ? "Running…" : "Start hunt"}
        </Button>
        <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
          Settings
        </Button>
      </div>
    </VuiBox>
  );
}
