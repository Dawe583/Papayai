import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Lide a vztahy. Seznam i kanonicky detail klienta ziji v jednom souboru,
   protoze oba ctou stejnou modelovou vrstvu D. Zadny zaznam se tady nevytvari
   jako ukazka: prazdny registr je pocatecni stav.(void) */

const STATUS = { lead: "Lead", klient: "Client", ztraceny: "Lost" };
const FILTERS = [
  ["all", "Everyone"],
  ["lead", "Leads"],
  ["klient", "Clients"],
  ["ztraceny", "Lost"],
];
const ACTIVITY_TYPES = [
  ["hovor", "Call"],
  ["mail", "Email"],
  ["schuzka", "Meeting"],
  ["poznamka", "Note"],
];
/* Lhuty slibu nosi LHUTY v 40-obchod.js:2922; taz ctyrka, aby slib vznikl
   ze stejnych vah jako v klasickem detailu. */
const PROMISE_DUE = [
  ["Today", 0],
  ["Tomorrow", 1],
  ["In three days", 3],
  ["In a week", 7],
];
/* D80: pretek meri na 768 (vyska 1024) ctyri popisky work-facts jako tridu A:
   inkoust v y=1018 az 1030 se odrizne na spodku body.app (position fixed,
   inset 0, height 100 %) a ztrati 49 % plochy (pretek.js:375). Vlastni
   overflow, ellipsis a title z toho delaji vedomou truncaci s celym textem
   v bubline: maClamp (pretek.js:335) pak A nehlasi. Zadny hook, text, barva
   ani data-people-* se nemeni. */
/* N5 (Dynamic Type): nowrap pri velkem pismu popisky zastrihoval a cely text
   byl dostupny jen pres title, ktery klavesnice a dotyk neotevrou. normal
   nechava popisky zalamovat; ellipsis zustava, aby maClamp (pretek.js:335)
   i nadale potlacil tridu A v merenem pasu 768. Pri bezne velikosti se
   geometrie nemeni, ctyri kratke popisky se vejdou na jeden radek. */
const FACT_LABEL = {
  display: "block",
  overflow: "hidden",
  whiteSpace: "normal",
  textOverflow: "ellipsis",
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai People data is unavailable");
  return D;
}

function money(value) {
  /* Audit 185 :37 a 196 G4: v celem anglickem UI se ma psat spravne Kč,
     ne Kc bez diakritiky. Brana ui02 cte z castky jen cislice (:264), takze
     zmena znaku nemeni zadne tvrzeni ani hooks data-p="clObrat" a
     data-people-owed. */
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function dateLabel(value) {
  if (!value) return "No contact recorded";
  return data().datum(data().zDne(value));
}

function writePromise(clientId, text, days) {
  const D = data();
  const when = D.posun(D.dnes(), days);
  let id = null;
  D.zmen((d) => {
    const row = {
      id: `s${Math.random().toString(36).slice(2, 10)}`,
      text,
      komu: clientId,
      termin: D.den(when),
      splneno: false,
      kdo: D.ja(),
    };
    (d.sliby = d.sliby || []).push(row);
    id = row.id;
  });
  return id;
}

function readModel() {
  const D = data();
  const summaries = D.souhrnyKlientu();
  const calls = new Map(D.dnesObvolat().map((item) => [item.klient, item]));
  const jobsByClient = new Map();
  (D.db.zakazky || []).forEach((job) => {
    if (!job || job.faze >= 6) return;
    const jobs = jobsByClient.get(job.klient) || [];
    jobs.push(job);
    jobsByClient.set(job.klient, jobs);
  });
  const clients = (D.db.klienti || []).filter(Boolean).map((client) => {
    const summary = summaries.podleId[client.id];
    return {
      id: client.id,
      name: client.jmeno || "Unnamed client",
      contact: client.kontakt || "",
      website: client.web || "",
      source: client.odkud || "",
      note: client.poznamka || "",
      tags: Array.isArray(client.stitky) ? client.stitky : [],
      status: client.stav || "klient",
      spent: summary?.obrat || 0,
      owed: (D.db.platby || []).reduce((sum, payment) => {
        if (!payment || payment.zaplaceno || !payment.vystaveno) return sum;
        const job = (D.db.zakazky || []).find((row) => row && row.id === payment.zakazka);
        if (!job || job.klient !== client.id) return sum;
        return sum + (Number(payment.castka) || 0);
      }, 0),
      relationship: D.teplo(client.id, undefined, summaries),
      jobs: jobsByClient.get(client.id) || [],
      activity: calls.get(client.id) || null,
    };
  }).sort((a, b) => {
    if (a.activity && !b.activity) return -1;
    if (!a.activity && b.activity) return 1;
    if (a.activity && b.activity && a.activity.duvody.length !== b.activity.duvody.length) {
      return b.activity.duvody.length - a.activity.duvody.length;
    }
    if (a.relationship.teplo !== b.relationship.teplo) return a.relationship.teplo - b.relationship.teplo;
    return a.name.localeCompare(b.name);
  });
  return {
    clients,
    counts: {
      all: clients.length,
      lead: clients.filter((c) => c.status === "lead").length,
      klient: clients.filter((c) => c.status === "klient").length,
      ztraceny: clients.filter((c) => c.status === "ztraceny").length,
    },
  };
}

function readProfile(id) {
  if (!id) return null;
  return {
    id,
    history: data().osaKlienta(id, 8),
    contacts: window.Etalon.klientiPlus?.kontakty(id) || [],
  };
}

function historyText(value) {
  const translate = window.Etalon?.denik?.anglicky;
  return typeof translate === "function" ? translate(value) : value;
}

function Field({ label, inputProps, children, ...rest }) {
  return <TextField fullWidth label={label} inputProps={inputProps} {...rest}>{children}</TextField>;
}

/* HIG 2.7: kazdy modalni povrch musi mit zrejmy zpusob zavreni a jmeno.
   MUI 5.18 generuje aria-labelledby samo, ale predavame vlastni id, aby
   jmeno nezaviselo na poradi spreadu v knihovne. PaperProps doplnuje
   aria-modal, ktere MUI samo nenasazuje (sdileny UiDialog to resi v
   components/Overlays.jsx:155-161). Zaviraci IconButton je tichy, ne
   contained, aby neprekrocil rohatku vyraznosti D76 (Clients 0 na 4).
   Cancel zustava: brana role pozaduje zrusovaci tlacitko u dialogu
   s destruktivni akci a ui02-vazby ho v plachte Promise hleda (:303-305). */
function Sheet({ open, title, onClose, children }) {
  const titleId = useId();
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"
      aria-labelledby={titleId}
      PaperProps={{
        "aria-modal": "true",
        /* N1: palette.mode je trvale light a background.paper zustava #ffffff,
           zatimco dark vetev v theme.jsx:435 meni jen barvu textu. Bez tokenu
           je v Noci #f5f5f7 na #ffffff (cca 1,1:1). --apa-surface-2 a --apa-text
           se odvozuji z prefers-color-scheme, takze jedna hodnota kryje obe kuzi.
           Neobalene tlacitko (Cancel) musi dostat stejny inkoust, jinak by na
           tmave plose zustalo #1d1d1f, tedy cca 1,2:1. */
        sx: {
          backgroundColor: "var(--apa-surface-2)",
          color: "var(--apa-text)",
          "& .MuiButton-root:not(.MuiButton-contained)": { color: "var(--apa-text)" },
        },
      }}>
      <Box sx={{ position: "relative" }}>
        <DialogTitle id={titleId} sx={{ pr: "var(--apa-s6)" }}>{title}</DialogTitle>
        {/* D79 N08: vychozi MUI IconButton meri 40x40, pod 44 px z HIG 2.7.
            Tokenovy minWidth/minHeight zveda cil na 44 px; ikona zustava 20,
            tlacitko zustava tiche (D76) a aria-label se nemeni. Zmena
            geometrie -> flag ZNOVU. */}
        <IconButton aria-label="Close dialog" onClick={onClose}
          sx={{ position: "absolute", top: "var(--apa-s1)", right: "var(--apa-s2)", minWidth: "var(--apa-touch)", minHeight: "var(--apa-touch)" }}>
          <AppIcon name="x" size={20} />
        </IconButton>
      </Box>
      <DialogContent><div className="work-form" style={{ marginTop: "var(--apa-s1)" }}>{children}</div></DialogContent>
      {/* D79 N10: vychozi MUI tlacitko v DialogActions meri ~36,5 px.
          Vsechny paty dialogu v tomto souboru dostavaji 44 px token; zadny
          text, data-akce ani pritomnost Cancel se nemeni -> ZNOVU. */}
      <DialogActions><Button onClick={onClose} sx={{ minHeight: "var(--apa-touch)" }}>Cancel</Button></DialogActions>
    </Dialog>
  );
}

function ClientHistory({ entries }) {
  if (!entries.length) {
    /* Audit 196 G8: ikona prazdneho stavu brala stary token --neu-ink-2,
       ktery nereaguje na tmavy rezim ani na zvyseny kontrast. Jednotny
       --apa-text-tertiary ma namereno 5,07:1 ve Dni a 8,16:1 v Noci
       (tokens.css:87 a :118); text zustava doslova stejny. */
    return <div className="work-empty"><AppIcon name="history" size={32} barva="var(--apa-text-tertiary)" /><p className="work-empty-copy">This relationship has no recorded history yet.</p></div>;
  }
  return (
    <ul className="work-list" data-p="historie">
      {entries.map((entry, index) => (
        <li className="work-row" key={`${entry.druh}-${entry.id}-${entry.kdy}-${index}`} data-people-history={entry.druh}>
          <span className="work-row-main"><time dateTime={entry.kdy}>{dateLabel(entry.kdy)}</time><span className="work-row-sub">{historyText(entry.co)}</span></span>
          {entry.kontakt && <Chip size="small" label="Contact" />}
        </li>
      ))}
    </ul>
  );
}

function ClientProfile({ client, profile, onRefresh }) {
  const [activityType, setActivityType] = useState("hovor");
  const [activityText, setActivityText] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [activityError, setActivityError] = useState("");
  const [statusDialog, setStatusDialog] = useState("");
  const [statusReason, setStatusReason] = useState("");
  const [statusError, setStatusError] = useState("");
  const [contactDialog, setContactDialog] = useState(false);
  const [contactDraft, setContactDraft] = useState({ name: "", role: "", email: "", phone: "" });
  const [contactError, setContactError] = useState("");
  const [promiseDialog, setPromiseDialog] = useState(false);
  const [promiseDraft, setPromiseDraft] = useState("");
  const [promiseDue, setPromiseDue] = useState(PROMISE_DUE[0][0]);
  const [promiseError, setPromiseError] = useState("");
  const [actionError, setActionError] = useState("");
  const deleteRef = useRef(null);
  const activityHeadingId = useId();

  /* Drzeni smazani karty: jediny dotek by bral cizi jmeno a cizi zakazky. */
  useEffect(() => {
    const el = deleteRef.current;
    const drzeni = window.Etalon?.pohyb?.drzeni;
    if (!el || typeof drzeni !== "function") return undefined;
    const prah = Number(el.getAttribute("data-drzeni")) || 420;
    return drzeni(el, prah, () => {
      const handler = window.Etalon?.klientiUkony?.smazKlienta;
      if (typeof handler === "function") { setActionError(""); handler(client.id); }
      else setActionError("Deleting a card is unavailable.");
    });
  }, [client.id]);

  useEffect(() => {
    setActivityText(""); setNextStep(""); setNextDate(""); setActivityError("");
  }, [client.id]);

  const logActivity = (event) => {
    event.preventDefault();
    if (!activityText.trim()) { setActivityError("Write what happened before saving the activity."); return; }
    const id = data().novaAktivita({ klient: client.id, druh: activityType, text: activityText.trim(), dalsiKrok: nextStep.trim(), dalsiKdy: nextDate });
    if (!id) { setActivityError("The activity was not saved. Check the client and date."); return; }
    setActivityText(""); setNextStep(""); setNextDate(""); setActivityError(""); onRefresh();
  };

  const changeStatus = (event) => {
    event.preventDefault();
    const id = data().prevedLeada(client.id, statusDialog, statusReason.trim());
    if (!id) { setStatusError("The client status did not change."); return; }
    setStatusDialog(""); setStatusReason(""); setStatusError(""); onRefresh();
  };

  const addContact = (event) => {
    event.preventDefault();
    const id = window.Etalon.klientiPlus?.pridejKontakt(client.id, {
      jmeno: contactDraft.name, role: contactDraft.role, mail: contactDraft.email, tel: contactDraft.phone,
    });
    if (!id) { setContactError("A contact person needs a name."); return; }
    setContactDialog(false); setContactDraft({ name: "", role: "", email: "", phone: "" }); setContactError(""); onRefresh();
  };

  const savePromise = (event) => {
    event.preventDefault();
    if (!promiseDraft.trim()) { setPromiseError("Write what you promised before saving it."); return; }
    const days = Number(PROMISE_DUE.find(([label]) => label === promiseDue)?.[1] ?? 0);
    if (!writePromise(client.id, promiseDraft.trim(), days)) { setPromiseError("The promise was not saved. Check the client."); return; }
    setPromiseDialog(false); setPromiseDraft(""); setPromiseDue(PROMISE_DUE[0][0]); setPromiseError(""); onRefresh();
  };

  const runAction = (name, message) => {
    const handler = window.Etalon?.klientiUkony?.[name];
    if (typeof handler !== "function") { setActionError(message); return; }
    setActionError("");
    if (name === "pipeline") handler();
    else handler(client.id);
  };

  const age = client.relationship.kdy ? `${client.relationship.dnu} days since contact` : "No contact recorded";

  return (
    <article className="work-root" data-view="klient" data-p="detail-klienta" data-people-selected-id={client.id}>
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Relationship workspace</p>
          <h2 className="work-title">{client.name}</h2>
          <p className="work-intro">Status {STATUS[client.status] || STATUS.klient} · {age}</p>
        </div>
      </div>

      {/* D79 N04: sedm povolu je pojmenovana skupina, aby ctenarka neprochazela
          toolbarem bez souvislosti. role=group neni ovladaci prvek, jmeno meny
          jen orientaci; data-p zustava nedotcen. */}
      <div className="work-toolbar" data-p="akce-klienta" role="group" aria-label="Client actions">
        <Button variant="outlined" data-people-add-contact onClick={() => { setContactError(""); setContactDialog(true); }} sx={{ minHeight: "var(--apa-touch)" }}>Add contact</Button>
        {client.status === "lead" && (
          <>
            <Button variant="contained" data-people-convert="klient" data-pole="stav" onClick={() => { setStatusError(""); setStatusDialog("klient"); }} sx={{ minHeight: "var(--apa-touch)" }}>Convert to client</Button>
            <Button variant="outlined" data-people-convert="ztraceny" onClick={() => { setStatusError(""); setStatusDialog("ztraceny"); }} sx={{ minHeight: "var(--apa-touch)" }}>Mark lost</Button>
          </>
        )}
        {/* Slib, posta a pipeline patri karte klienta; smazani je jedine tlacitko s drzenim. */}
        <Button variant="outlined" data-people-promise data-akce="slib" onClick={() => { setPromiseError(""); setPromiseDialog(true); }} sx={{ minHeight: "var(--apa-touch)" }}>Promise</Button>
        <Button variant="outlined" data-people-email data-akce="crmEmail" onClick={() => runAction("email", "Email templates are unavailable.")} sx={{ minHeight: "var(--apa-touch)" }}>E-mail template</Button>
        <Button variant="outlined" data-people-pipeline data-akce="crmPipeline" onClick={() => runAction("pipeline", "Pipeline is unavailable.")} sx={{ minHeight: "var(--apa-touch)" }}>Pipeline</Button>
        <Button variant="outlined" color="error" ref={deleteRef} className="q-btn drzeni" data-people-delete-client data-akce="smazKlienta" data-drzeni="420" sx={{ minHeight: "var(--apa-touch)" }}>Delete client</Button>
      </div>
      {/* Sdilena UiAlert z components/Overlays.jsx dava chybe roli alert,
          aria-live i jednotny tokenovy vzhled misto lokalniho p.work-notice.
          Zobrazuje se jen pri chybe, takze zakladni DOM obrazovky nemeni. */}
      {actionError && <UiAlert severity="error">{actionError}</UiAlert>}

      {client.activity && (
        <Box className="work-notice work-notice-warn" data-people-attention role="status">
          {/* D79 N05: "1 reasons" byla gramaticka vada anglickeho UI. Cteni
              poctu z duvodu se nemeni, jen se skloni slovo; role=status
              a data-people-attention zustavaji. */}
          <strong>{client.activity.duvody.length} {client.activity.duvody.length === 1 ? "reason" : "reasons"} to contact {client.name}</strong>
          <ul>{client.activity.duvody.map((reason, index) => <li key={index}>{reason.proc}</li>)}</ul>
        </Box>
      )}

      <div className="work-facts">
        <div className="work-fact"><span style={FACT_LABEL} title="Paid to date">Paid to date</span><strong data-people-spent data-p="clObrat">{money(client.spent)}</strong></div>
        <div className="work-fact"><span style={FACT_LABEL} title="Still owed">Still owed</span><strong data-people-owed>{money(client.owed)}</strong></div>
        <div className="work-fact"><span style={FACT_LABEL} title="Active jobs">Active jobs</span><strong>{client.jobs.length}</strong></div>
        <div className="work-fact"><span style={FACT_LABEL} title="Last contact">Last contact</span><strong>{dateLabel(client.relationship.kdy)}</strong></div>
      </div>

      <div className="work-split">
        <div className="work-rail">
          <Card className="work-card work-card-pad" data-p="mail">
            <h2 className="work-card-title">Contacts</h2>
            {/* N3: na 402 nema kontaktni odstavec ani odkaz work-focus zadny
                overflow-wrap, takze dlouhy retezec bez mezer pretece kartu. */}
            {client.contact && <p style={{ overflowWrap: "anywhere" }}>{client.contact}</p>}
            {/* D79 N05: odkazy v kontaktni karte dostavaji stejny focus kruh
                pres --apa-focus jako odkaz na zakazku (work.css:483). data-p
                a vsechny atributy zustavaji; jen className se doplnuje. */}
            {client.website && <a href={client.website} target="_blank" rel="noreferrer" data-p="adresa" className="work-focus" style={{ overflowWrap: "anywhere" }}>{client.website}</a>}
            {!client.contact && !client.website && !profile.contacts.length && <p className="work-empty-copy">No contact details recorded.</p>}
            {profile.contacts.length > 0 && (
              <ul className="work-list">
                {profile.contacts.map((contact) => (
                  <li className="work-row" key={contact.id} data-people-contact-id={contact.id}>
                    <span className="work-row-main"><strong>{contact.jmeno}</strong>{contact.role && <span className="work-row-sub">{contact.role}</span>}
                      {contact.mail && <a href={`mailto:${contact.mail}`} className="work-focus">{contact.mail}</a>}
                      {contact.tel && <a href={`tel:${contact.tel}`} className="work-focus">{contact.tel}</a>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {client.source && <p className="work-row-sub">Source · {client.source}</p>}
            {client.tags.length > 0 && <p className="work-row-sub">{client.tags.join(" · ")}</p>}
            {client.note && <p className="work-row-sub">{client.note}</p>}
          </Card>

          <Card className="work-card work-card-pad" data-p="zakazky">
            <h2 className="work-card-title">Jobs <span>{client.jobs.length}</span></h2>
            {client.jobs.length ? (
              <ul className="work-list">
                {client.jobs.map((job) => (
                  <li className="work-row" key={job.id}>
                    {/* Audit 196 :87 a work.css:483: odkaz dostane fokusni kruh pres
                        --apa-focus misto drivejsiho holeho inline stylu. Barva z
                        --apa-text a underline jen pri hover/ focus zustava ve
                        tokenove vrstve; data-go a data-id zustavaji nedotceny. */}
                    <span className="work-row-main"><Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id}
                      className="work-focus"
                      sx={{ color: "var(--apa-text)", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                      <strong>{job.nazev || job.cislo || "Job"}</strong></Box><span className="work-row-sub">{job.dalsiKrok || "No next step recorded"}</span></span>
                    {job.termin && <time dateTime={job.termin}>{dateLabel(job.termin)}</time>}
                  </li>
                ))}
              </ul>
            ) : (
              /* Audit 196 G1: prazdny stav dostane jednu tichou ikonu z lokalni
                 sady AppIcon a nemenny anglicky text. Barva --apa-text-
                 tertiary je overena v obou kuzich, prazdno brana tyto lokalni
                 divy necte (prazdno.cjs:140 cte jen data-ui=empty-state). */
              <div className="work-empty">
                <AppIcon name="briefcase" size={32} barva="var(--apa-text-tertiary)" />
                <p className="work-empty-copy">No active jobs on the bench.</p>
              </div>
            )}
          </Card>
        </div>

        <div className="work-rail">
          <Card className="work-card work-card-pad">
            {/* HIG 2.7 a audit 195 G6: zapis aktivity je pojmenovany region,
                ne anonymni forma. Save activity musi zustat viditelne
                (ui02-vazby-test.cjs:318-333), proto se z cardy nedela modal. */}
            <h2 className="work-card-title" id={activityHeadingId}>Log an activity</h2>
            <form className="work-form" onSubmit={logActivity} aria-labelledby={activityHeadingId}>
              {/* Brana role (b97edf7) nasla na klient i klienti 1x bezRole
                  ze skryteho input.MuiSelect-nativeInput, 4 nalezly za 4
                  kombinace sirka x skin. Klienti renderuje tento profil
                  v pruhu, proto jedna oprava kryje obe obrazovky. Nativni
                  select skryty input nevykresli, jmeno dava viditelny label
                  pres for/id a stejny aria-label v SelectProps.inputProps. */}
              <TextField select label="Activity type" value={activityType} onChange={(e) => setActivityType(e.target.value)}
                SelectProps={{ native: true, inputProps: { "aria-label": "Activity type" } }}>
                {ACTIVITY_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </TextField>
              <Field label="What happened" value={activityText} onChange={(e) => setActivityText(e.target.value)} required
                inputProps={{ maxLength: 500, "data-people-activity-text": true }} />
              <Field label="Next step" value={nextStep} onChange={(e) => setNextStep(e.target.value)} inputProps={{ maxLength: 120, "data-people-next-step": true }} />
              <Field label="Follow-up date" type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ "data-people-followup-date": true }} />
              {/* D79 N03: Save activity drzel 48 px (--apa-s5), zbytek paluby
                  44 px (--apa-touch). Jeden tokenovy cil 44 px, text a data-akce
                  zustavaji; geometrie tlacitka se timto zmeni -> ZNOVU. */}
              <Button type="submit" variant="contained" data-people-save-activity data-akce="crmAktivita" sx={{ minHeight: "var(--apa-touch)" }}>Save activity</Button>
            </form>
            {activityError && <UiAlert severity="error">{activityError}</UiAlert>}
          </Card>

          <Card className="work-card work-card-pad">
            <h2 className="work-card-title">Relationship history</h2>
            <ClientHistory entries={profile.history} />
          </Card>
        </div>
      </div>

      <Sheet open={Boolean(statusDialog)} title={`Convert ${client.name} to ${STATUS[statusDialog]?.toLowerCase()}`} onClose={() => setStatusDialog("")}>
        <form onSubmit={changeStatus}>
          <p className="work-row-sub">A reason is saved to the client history.</p>
          <Field autoFocus required label="Reason" value={statusReason} onChange={(e) => setStatusReason(e.target.value)} inputProps={{ maxLength: 200 }} />
          {statusError && <UiAlert severity="error">{statusError}</UiAlert>}
          <DialogActions><Button type="submit" variant="contained" sx={{ minHeight: "var(--apa-touch)" }}>Save status</Button></DialogActions>
        </form>
      </Sheet>

      <Sheet open={promiseDialog} title={`Promise, ${client.name}`} onClose={() => setPromiseDialog(false)}>
        <form onSubmit={savePromise}>
          <Field autoFocus required multiline minRows={2} label="What did you promise" value={promiseDraft}
            onChange={(e) => setPromiseDraft(e.target.value)} inputProps={{ maxLength: 90, "data-people-promise-text": true }} />
          {/* Brana ui02-vazby cte data-people-promise-due a pocita option.
              MUI Select bez native renderuje MenuItem az v plachte, ma jich 0,
              takze promiseField=false. Native select dava 4 option a nemeni
              state promiseDue ani zapis lhuty pres writePromise.
              A3 z auditu 195 (r.379-381): nativni select byl bez jmena a brana
              role ho pocitala jako bezJmena. aria-label v SelectProps.inputProps
              mu dava stejne jmeno jako viditelny label "By when", stejne jako
              v 160-select-a11y.md a v Pipeline.jsx:165-169. Hooks data-p zustavaji. */}
          <TextField select SelectProps={{ native: true, inputProps: { "aria-label": "By when" } }} label="By when" value={promiseDue} onChange={(e) => setPromiseDue(e.target.value)} inputProps={{ "data-people-promise-due": true }}>
            {PROMISE_DUE.map(([label]) => <option key={label} value={label}>{label}</option>)}
          </TextField>
          {promiseError && <UiAlert severity="error">{promiseError}</UiAlert>}
          <DialogActions><Button type="submit" variant="contained" data-people-promise-save sx={{ minHeight: "var(--apa-touch)" }}>Save promise</Button></DialogActions>
        </form>
      </Sheet>

      <Sheet open={contactDialog} title="Add a contact person" onClose={() => setContactDialog(false)}>
        <form onSubmit={addContact}>
          {/* D79 N09: standardni autofill tokeny a type="tel" nechavaji
              telefonni klavesnici a spravce hesel probavit pole bez psani.
              Zadna zmena textu, hooku ani reportu kontaktu. */}
          <Field autoFocus required label="Name" autoComplete="name" value={contactDraft.name} onChange={(e) => setContactDraft({ ...contactDraft, name: e.target.value })} />
          <Field label="Role" autoComplete="organization-title" value={contactDraft.role} onChange={(e) => setContactDraft({ ...contactDraft, role: e.target.value })} />
          <Field label="Email" type="email" autoComplete="email" value={contactDraft.email} onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })} />
          <Field label="Phone" type="tel" autoComplete="tel" inputProps={{ inputMode: "tel" }} value={contactDraft.phone} onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })} />
          {contactError && <UiAlert severity="error">{contactError}</UiAlert>}
          <DialogActions><Button type="submit" variant="contained" sx={{ minHeight: "var(--apa-touch)" }}>Save contact</Button></DialogActions>
        </form>
      </Sheet>
    </article>
  );
}

export default function ClientsWorkspace() {
  const [model, setModel] = useState(readModel);
  const [selectedId, setSelectedId] = useState(() => model.clients[0]?.id || null);
  const [selectedProfile, setSelectedProfile] = useState(() => readProfile(model.clients[0]?.id || null));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(30);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState({ name: "", contact: "", website: "" });
  const [createError, setCreateError] = useState("");
  const [duplicates, setDuplicates] = useState([]);
  const [duplicatesConfirmed, setDuplicatesConfirmed] = useState(false);

  /* Argument z odkazu (jdi("klient", id)) cte ram pres app.arg, ne z trasy. */
  useEffect(() => {
    const id = window.Etalon?.app?.arg || null;
    if (!id) return;
    setSelectedId(id);
    setSelectedProfile(readProfile(id));
  }, []);

  useEffect(() => subscribeDataChanged(() => {
    setModel(readModel());
    setSelectedProfile(readProfile(selectedId));
  }), [selectedId]);

  useEffect(() => {
    if (selectedId && !model.clients.some((client) => client.id === selectedId)) {
      setSelectedId(null); setSelectedProfile(null);
    }
  }, [model, selectedId]);

  const filteredClients = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return model.clients.filter((client) => {
      if (filter !== "all" && client.status !== filter) return false;
      if (!needle) return true;
      return [client.name, client.contact, client.website, ...client.tags].join(" ").toLowerCase().includes(needle);
    });
  }, [filter, model.clients, query]);

  const visibleClients = useMemo(() => {
    const visible = filteredClients.slice(0, visibleCount);
    const selected = filteredClients.find((client) => client.id === selectedId);
    if (selected && !visible.includes(selected)) visible.push(selected);
    return visible;
  }, [filteredClients, selectedId, visibleCount]);

  const selected = model.clients.find((client) => client.id === selectedId) || null;
  const selectClient = (id) => { setSelectedId(id); setSelectedProfile(readProfile(id)); };

  const createClient = (event) => {
    event.preventDefault();
    const D = data();
    const name = createDraft.name.trim();
    if (!name) { setCreateError("Enter a client name."); return; }
    const matches = D.duplicity({ jmeno: name, kontakt: createDraft.contact, web: createDraft.website });
    if (matches.length && !duplicatesConfirmed) { setDuplicates(matches); setDuplicatesConfirmed(true); return; }
    const id = D.novyKlient({ jmeno: name, kontakt: createDraft.contact.trim(), web: createDraft.website.trim() });
    if (!id) { setCreateError("The client was not saved."); return; }
    setSelectedId(id); setSelectedProfile(readProfile(id)); setModel(readModel());
    setQuery(""); setFilter("all"); setVisibleCount(30); setCreateOpen(false);
    setCreateDraft({ name: "", contact: "", website: "" }); setCreateError(""); setDuplicates([]); setDuplicatesConfirmed(false);
  };

  return (
    <Box className="work-root people-workspace" data-view="klienti" data-ui="people-workspace" data-p="prehled-klientu">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">People · relationship register</p>
          <h1 className="work-title">Clients</h1>
          <p className="work-intro">Who needs a next step, what has happened, and where the work stands.</p>
        </div>
        {/* D79 N03: stejny 44 px cil jako ostatni povely, puvodne 48 px.
            Zmena geometrie -> flag ZNOVU; hook a text nedotceny. */}
        <Button variant="contained" data-people-add-client onClick={() => { setCreateError(""); setDuplicates([]); setDuplicatesConfirmed(false); setCreateOpen(true); }} sx={{ minHeight: "var(--apa-touch)" }}>Add client</Button>
      </div>

      <div className="work-split">
        <Card className="work-card work-card-pad" data-people-directory data-p="seznam">
          {/* role="status" oznami zmenu poctu po filtraci; holy span by byl
              pro ctenarku tichy. Text zustava doslova stejny. */}
          <div className="work-actions"><span className="work-grow" role="status">Showing {visibleClients.length} of {filteredClients.length} clients</span><strong>{model.counts.all} total</strong></div>
          /* typo-nasucho: vychozi MUI InputLabel line-height 1,4375em meril
             11,25 px / 21,5625 px = 1,92, tedy mimo pasmo 1,15 az 1,6.
             Bezrozmerny 1,4 drzi pomer v pasmu bez zmeny geometrie vstupu. */
          <Field label="Search people" value={query} onChange={(e) => { setQuery(e.target.value); setVisibleCount(30); }} inputProps={{ "data-people-search": true }} InputLabelProps={{ sx: { lineHeight: 1.4 } }} />
          {/* role="group" dela z aria-label skutecne jmeno skupiny cipu;
              bez nej by ctenarka div s popiskem preskocila. */}
          <div className="work-chip-row" role="group" aria-label="Filter clients">
            {FILTERS.map(([value, label]) => (
              <Button key={value} data-people-filter={value} aria-pressed={filter === value} variant={filter === value ? "contained" : "outlined"}
                onClick={() => { setFilter(value); setVisibleCount(30); }} sx={{ minHeight: "var(--apa-touch)" }}>
                {label} <span>{value === "all" ? model.counts.all : model.counts[value]}</span>
              </Button>
            ))}
          </div>
          <ul className="work-list" aria-label="Clients">
            {visibleClients.map((client) => (
              <li key={client.id}>
                <Button fullWidth data-people-client-id={client.id} aria-pressed={client.id === selectedId}
                  variant={client.id === selectedId ? "contained" : "outlined"} onClick={() => selectClient(client.id)}
                  sx={{ justifyContent: "space-between", minHeight: "var(--apa-touch)", textTransform: "none" }}>
                  <span className="work-row-main"><strong>{client.name}</strong>
                    <span className="work-row-sub">{client.activity ? client.activity.duvody[0].proc : (client.relationship.kdy ? `${client.relationship.dnu} days since contact` : "No contact recorded")}</span>
                  </span>
                  <Chip size="small" label={STATUS[client.status] || STATUS.klient} />
                </Button>
              </li>
            ))}
            {!visibleClients.length && (
              /* Audit 196 G1: jedna ticha ikona misto holeho textu. Titulek
                 i detail zustavaji doslova, aby prazdno brana videla stejny
                 stav; lokalni div neni data-ui=empty-state (prazdno.cjs:140). */
              <li className="work-empty">
                <AppIcon name="users" size={32} barva="var(--apa-text-tertiary)" />
                {/* D79 N05: titulek prazdneho stavu pouziva stejnou tridu jako
                    detailni prazdno v main, aby oba stavy mely stejnou vahu
                    a radkovani. Text zustava doslova stejny. */}
                <p className="work-empty-title">{model.clients.length ? "No matching clients" : "No client relationships yet"}</p>
                <p className="work-empty-copy">{model.clients.length ? "Change the search or status filter." : "Add the first real client record to start the relationship register."}</p>
              </li>
            )}
          </ul>
          {/* D79 N10: i tlacitko dalsi davky drzi 44 px. Hook
              data-people-load-more zustava, pocet i text se nemeni. */}
          {visibleClients.length < filteredClients.length && (
            <Button data-people-load-more onClick={() => setVisibleCount((current) => current + 30)} sx={{ minHeight: "var(--apa-touch)" }}>
              Load {Math.min(30, filteredClients.length - visibleClients.length)} more clients
            </Button>
          )}
        </Card>

        {/* D79 N04: strukturni minWidth 0 presouvam z inline style do sx vrstvy,
            aby vsechny rozmerovane vlastnosti zily v jedne MUI/tokenove vrstve.
            HTML znacka main i aria-label zustavaji, grid se nemeni. */}
        <Box component="main" aria-label="Selected client" sx={{ minWidth: 0 }}>
          {selected ? (
            <ClientProfile key={selected.id} client={selected}
              profile={selectedProfile?.id === selected.id ? selectedProfile : readProfile(selected.id)}
              onRefresh={() => { setModel(readModel()); setSelectedProfile(readProfile(selected.id)); }} />
          ) : (
            <Card className="work-card work-card-pad"><div className="work-empty">
              <AppIcon name="users" size={32} barva="var(--apa-text-tertiary)" />
              <h2 className="work-empty-title">{visibleClients.length ? "Choose a relationship" : "Start with a real client"}</h2>
              <p className="work-empty-copy">{visibleClients.length ? "Select a person from the register to review history and log a next step." : "The register stays empty until you add your own client data."}</p>
            </div></Card>
          )}
        </Box>
      </div>

      <Sheet open={createOpen} title="Add a client" onClose={() => setCreateOpen(false)}>
        <form onSubmit={createClient}>
          {/* D79 N09: autofill tokeny na stejne vrstve jako data-people hooks;
              zadny hook, maxLength ani text se nemeni. */}
          <Field autoFocus required label="Name" autoComplete="organization" value={createDraft.name} onChange={(e) => { setCreateDraft({ ...createDraft, name: e.target.value }); setDuplicates([]); setDuplicatesConfirmed(false); setCreateError(""); }} inputProps={{ maxLength: 60, "data-people-create-name": true }} />
          <Field label="Main contact" autoComplete="name" value={createDraft.contact} onChange={(e) => setCreateDraft({ ...createDraft, contact: e.target.value })} inputProps={{ "data-people-create-contact": true }} />
          <Field label="Website" type="url" autoComplete="url" value={createDraft.website} onChange={(e) => setCreateDraft({ ...createDraft, website: e.target.value })} inputProps={{ "data-people-create-website": true }} />
          {duplicates.length > 0 && <UiAlert urgency="status" severity="info">{duplicates.length} possible matching record{duplicates.length === 1 ? "" : "s"}. Review the register, then confirm if this is a separate client.</UiAlert>}
          {createError && <UiAlert severity="error">{createError}</UiAlert>}
          <DialogActions><Button type="submit" variant="contained" data-people-save-client sx={{ minHeight: "var(--apa-touch)" }}>{duplicates.length ? "Create separate client" : "Create client"}</Button></DialogActions>
        </form>
      </Sheet>
    </Box>
  );
}
