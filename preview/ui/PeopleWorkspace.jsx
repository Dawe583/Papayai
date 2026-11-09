import { useEffect, useMemo, useRef, useState } from "react";
import { Button, MenuItem, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./people.css";
import "./components.css";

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
/* Lhůty slibu. Tazá čtyřka, kterou nosi LHUTY v 40-obchod.js:2922 a
   kterou nabizi klasický detail klienta. Tady je kvuli tomu, aby slib
   mohl vzniknout ze stejných váh, ne z vlastní pětky. */
const PROMISE_DUE = [
  ["Today", 0],
  ["Tomorrow", 1],
  ["In three days", 3],
  ["In a week", 7],
];

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai People data is unavailable");
  return D;
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

/* Slib se píše přes zmen(), tedy přes tu jedinou cestu, kterou se
   zapisuje cokoli do dat (data.js, zmen()). Komu nese tenhle klient:
   slib je zavazek vůči člověku, ne poznámka pro mě. Termín se bere
   z PROMISE_DUE výš, tedy týmiž váhami jako klasický detail. */
function writePromise(clientId, text, days) {
  const D = data();
  const when = D.posun(D.dnes(), days);
  let id = null;
  D.zmen(d => {
    const row = { id: 's' + Math.random().toString(36).slice(2, 10),
      text: text, komu: clientId, termin: D.den(when), splneno: false, kdo: D.ja() };
    (d.sliby = d.sliby || []).push(row);
    id = row.id;
  });
  return id;
}
/* Otevření správného místa appky. Obrázku kPipeline vede kanban, tedy
   registry zakázek po fázích, ne jiná věc. Tazá cesta jako klasické
   tlačítko crmPipeline (40-obchod.js:1571). */
function openPipeline() {
  const app = window.Etalon?.app;
  if (app && typeof app.jdi === 'function') app.jdi('pipeline');
}

function dateLabel(value) {
  if (!value) return "No contact recorded";
  const D = data();
  return D.datum(D.zDne(value));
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
      // Dlužná částka: vystavené a nezaplacené faktury jeho zakázek. Stejné
      // čtení jako D.utratil(), jen na druhé straně faktury: to je papír,
      // který se ještě nedostal na účet.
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
      lead: clients.filter((client) => client.status === "lead").length,
      klient: clients.filter((client) => client.status === "klient").length,
      ztraceny: clients.filter((client) => client.status === "ztraceny").length,
    },
  };
}

function readProfile(id) {
  if (!id) return null;
  const D = data();
  return {
    id,
    history: D.osaKlienta(id, 8),
    contacts: window.Etalon.klientiPlus?.kontakty(id) || [],
  };
}

function ClientRow({ client, selected, onSelect }) {
  const age = client.relationship.kdy
    ? `${client.relationship.dnu} days since contact`
    : "No contact recorded";
  return (
    <button
      type="button"
      className={`people-client-row${selected ? " is-selected" : ""}`}
      data-people-client-id={client.id}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="people-client-avatar" aria-hidden="true">
        {(client.name.trim()[0] || "?").toUpperCase()}
      </span>
      <span className="people-client-main">
        <strong>{client.name}</strong>
        <span>{client.activity ? client.activity.duvody[0].proc : age}</span>
      </span>
      <span className={`people-status people-status-${client.status}`}>
        {STATUS[client.status] || STATUS.klient}
      </span>
    </button>
  );
}

function historyText(value) {
  const translate = window.Etalon?.denik?.anglicky;
  return typeof translate === "function" ? translate(value) : value;
}

function ClientHistory({ entries }) {
  if (!entries.length) {
    return (
      <div className="people-empty-note" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
        <AppIcon name="history" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
        <p>This relationship has no recorded history yet.</p>
      </div>
    );
  }
  return (
    <ol className="people-history">
      {entries.map((entry, index) => (
        <li key={`${entry.druh}-${entry.id}-${entry.kdy}-${index}`} data-people-history={entry.druh}>
          <time dateTime={entry.kdy}>{dateLabel(entry.kdy)}</time>
          <span>{historyText(entry.co)}</span>
          {entry.kontakt && <small>Contact</small>}
        </li>
      ))}
    </ol>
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
  /* Slib a jeho smazání. Oba úkony patří kartě klienta odjakživa a React
     plášť je nenabízel: slib je zavazek vůči člověku, ne poznámka, a bez
     něj by ze vztahu zmizela jediná věc, kterou člověk skutečně slíbil.
     Úkony samotné nejsou napsané tady, volají se přes sdílená dvířka
     Etalon.klientiUkony (40-obchod.js), aby jedna věc měla jednu cestu. */
  const [promiseDialog, setPromiseDialog] = useState(false);
  const [promiseDraft, setPromiseDraft] = useState("");
  const [promiseDue, setPromiseDue] = useState(PROMISE_DUE[0][0]);
  const [promiseError, setPromiseError] = useState("");
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [actionError, setActionError] = useState("");
  /* DRŽENÍ. Tlačítko smazání karty nese .drzeni a data-drzeni, a chování
     mu dává pohyb.js (P.drzeni): ten začne počítat až po skutečném stisku
     a pustí ho při tažení nebo po puštění prstu. Bez toho by jediný dotek
     bral cizí jméno a cizí zakázky, a to je jediná věc v appce, která se
     nesmí stát omylem. Tazé napojení jako u klasického detailu
     (40-obchod.js:2052, nasadDrzeniKarty). */
  const deleteRef = useRef(null);
  useEffect(() => {
    const el = deleteRef.current;
    const drzeni = window.Etalon?.pohyb?.drzeni;
    if (!el || typeof drzeni !== "function") return undefined;
    const prah = Number(el.getAttribute("data-drzeni")) || 420;
    return drzeni(el, prah, () => {
      setDeleteArmed(true);
      const handler = window.Etalon?.klientiUkony?.smazKlienta;
      if (typeof handler === "function") {
        setActionError("");
        handler(client.id);
      } else {
        setActionError("Deleting a card is unavailable.");
      }
    });
  }, [client.id]);

  useEffect(() => {
    setActivityText("");
    setNextStep("");
    setNextDate("");
    setActivityError("");
  }, [client.id]);

  const logActivity = (event) => {
    event.preventDefault();
    if (!activityText.trim()) {
      setActivityError("Write what happened before saving the activity.");
      return;
    }
    const id = data().novaAktivita({
      klient: client.id,
      druh: activityType,
      text: activityText.trim(),
      dalsiKrok: nextStep.trim(),
      dalsiKdy: nextDate,
    });
    if (!id) {
      setActivityError("The activity was not saved. Check the client and date.");
      return;
    }
    setActivityText("");
    setNextStep("");
    setNextDate("");
    setActivityError("");
    onRefresh();
  };

  const changeStatus = (event) => {
    event.preventDefault();
    const id = data().prevedLeada(client.id, statusDialog, statusReason.trim());
    if (!id) {
      setStatusError("The client status did not change.");
      return;
    }
    setStatusDialog("");
    setStatusReason("");
    setStatusError("");
    onRefresh();
  };

  const addContact = (event) => {
    event.preventDefault();
    const api = window.Etalon.klientiPlus;
    const id = api?.pridejKontakt(client.id, {
      jmeno: contactDraft.name,
      role: contactDraft.role,
      mail: contactDraft.email,
      tel: contactDraft.phone,
    });
    if (!id) {
      setContactError("A contact person needs a name.");
      return;
    }
    setContactDialog(false);
    setContactDraft({ name: "", role: "", email: "", phone: "" });
    setContactError("");
    onRefresh();
  };

  /* Slib. Prázdná věta není slib, a říkat to po odeslání by bylo pozdě. */
  const savePromise = (event) => {
    event.preventDefault();
    if (!promiseDraft.trim()) {
      setPromiseError("Write what you promised before saving it.");
      return;
    }
    const days = Number(PROMISE_DUE.find(([label]) => label === promiseDue)?.[1] ?? 0);
    const id = writePromise(client.id, promiseDraft.trim(), days);
    if (!id) {
      setPromiseError("The promise was not saved. Check the client.");
      return;
    }
    setPromiseDialog(false);
    setPromiseDraft("");
    setPromiseDue(PROMISE_DUE[0][0]);
    setPromiseError("");
    onRefresh();
  };

  /* Poštovní šablona. Volba šablony je stejná plocha, kterou nosí
     klasický detail; tady se jen pošle klient, o kterém je. */
  const openEmail = () => {
    const handler = window.Etalon?.klientiUkony?.email;
    if (typeof handler !== "function") {
      setActionError("Email templates are unavailable.");
      return;
    }
    setActionError("");
    handler(client.id);
  };

  /* Pipeline. Cesta, ne úkon: zakázky po fázích jsou registr, na který
     se z karty klienta chodí dívat. */
  const openPipeline = () => {
    const handler = window.Etalon?.klientiUkony?.pipeline;
    if (typeof handler !== "function") {
      setActionError("Pipeline is unavailable.");
      return;
    }
    setActionError("");
    handler();
  };

  /* Smazání karty se DRŽÍ, a obsluha držení stojí výš u deleteRef.
     Tady už nic nezbývá než říct, co se stane, když držení dopadne. */

  return (
    <article className="people-profile" data-people-selected-id={client.id}>
      <header className="people-profile-header">
        <div className="people-profile-title">
          <p className="people-eyebrow">Relationship workspace</p>
          <VuiTypography component="h2" variant="h4" color="white" fontWeight="bold">
            {client.name}
          </VuiTypography>
          <span className={`people-status people-status-${client.status}`} data-people-status>
            {STATUS[client.status] || STATUS.klient}
          </span>
        </div>
        <div className="people-profile-actions">
          <Button
            type="button"
            variant="outlined"
            data-people-add-contact
            onClick={() => { setContactError(""); setContactDialog(true); }}
            sx={{ minHeight: 44, borderColor: "var(--mat-separator)" }}
          >
            Add contact
          </Button>
          {client.status === "lead" && (
            <>
              <Button type="button" variant="contained" data-people-convert="klient"
                onClick={() => { setStatusError(""); setStatusDialog("klient"); }} sx={{ minHeight: 44 }}>
                Convert to client
              </Button>
              <Button type="button" variant="outlined" data-people-convert="ztraceny"
                onClick={() => { setStatusError(""); setStatusDialog("ztraceny"); }} sx={{ minHeight: 44 }}>
                Mark lost
              </Button>
            </>
          )}
          {/* ÚKONY NAD VZTAHEM. Slib, poštovní šablona a Pipeline patří
              kartě klienta; smazání je jediné tlačítko s držením, protože
              bere cizí jméno a cizí zakázky. */}
          <Button type="button" variant="outlined" data-people-promise
            onClick={() => { setPromiseError(""); setPromiseDialog(true); }}
            sx={{ minHeight: 44, borderColor: "var(--mat-separator)" }}>
            Promise
          </Button>
          <Button type="button" variant="outlined" data-people-email
            onClick={openEmail}
            sx={{ minHeight: 44, borderColor: "var(--mat-separator)" }}>
            E-mail template
          </Button>
          <Button type="button" variant="outlined" data-people-pipeline
            onClick={openPipeline}
            sx={{ minHeight: 44, borderColor: "var(--mat-separator)" }}>
            Pipeline
          </Button>
          <Button ref={deleteRef} type="button" variant="outlined" className="drzeni" data-people-delete-client
            data-drzeni="420" disabled={deleteArmed}
            sx={{ minHeight: 44, borderColor: "var(--mat-separator)" }}>
            Delete client
          </Button>
        </div>
        {actionError && <p className="people-form-error" role="alert">{actionError}</p>}
      </header>

      {client.activity && (
        <section className="people-next-contact" data-people-attention>
          <span>Next action</span>
          <strong>{client.activity.duvody.length} reasons to contact {client.name}</strong>
          <ul>
            {client.activity.duvody.map((reason, index) => (
              <li key={`${reason.duvod}-${reason.id}-${index}`}>{reason.proc}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="people-facts" aria-label="Relationship facts">
        <div><span>Paid to date</span><strong data-people-spent>{money(client.spent)}</strong></div>
        {/* Otevřená částka má vlastní značku, protože se o ní říká věta
            sama za sebe: ta částka je jediné číslo na kartě, kvůli kterému
            se člověk ozve, a bez značky by se k ní šáhlo přes celý pruh. */}
        <div><span>Still owed</span><strong data-people-owed>{money(client.owed)}</strong></div>
        <div><span>Active jobs</span><strong>{client.jobs.length}</strong></div>
        <div><span>Last contact</span><strong>{dateLabel(client.relationship.kdy)}</strong></div>
        <div><span>Cooling limit</span><strong>{client.relationship.lhuta} days</strong></div>
      </section>

      <div className="people-profile-grid">
        <section className="people-panel" aria-labelledby="people-contact-title">
          <div className="people-panel-heading">
            <div>
              <p className="people-eyebrow">People and channels</p>
              <h3 id="people-contact-title">Contacts</h3>
            </div>
          </div>
          {client.contact && <p className="people-primary-contact">{client.contact}</p>}
          {client.website && <a className="people-website" href={client.website} target="_blank" rel="noreferrer">{client.website}</a>}
          {!client.contact && !client.website && !profile.contacts.length && (
            <p className="people-empty-note">No contact details recorded.</p>
          )}
          {profile.contacts.length > 0 && (
            <ul className="people-contact-list">
              {profile.contacts.map((contact) => (
                <li key={contact.id} data-people-contact-id={contact.id}>
                  <strong>{contact.jmeno}</strong>
                  {contact.role && <span>{contact.role}</span>}
                  {contact.mail && <a href={`mailto:${contact.mail}`}>{contact.mail}</a>}
                  {contact.tel && <a href={`tel:${contact.tel}`}>{contact.tel}</a>}
                </li>
              ))}
            </ul>
          )}
          {client.source && <p className="people-source">Source · {client.source}</p>}
          {client.tags.length > 0 && <p className="people-tags">{client.tags.join(" · ")}</p>}
          {/* POZNÁMKA. Klient ji nosí odjakživa, a React plášť ji nebral:
             do 28. října 2026 se sice uložila, ale nikdy se neukázala.
             Tady je vidět jako věta, protože je to poznámka pro člověka,
             ne číslo. Klasický detail ji řekl řádkem Note. */}
          {client.note && <p className="people-note">{client.note}</p>}
        </section>


        <section className="people-panel" aria-labelledby="people-jobs-title">
          <div className="people-panel-heading">
            <div>
              <p className="people-eyebrow">Current work</p>
              <h3 id="people-jobs-title">Jobs</h3>
            </div>
            <span>{client.jobs.length}</span>
          </div>
          {client.jobs.length ? (
            <ul className="people-job-list">
              {client.jobs.map((job) => (
                <li key={job.id}>
                  <span><strong>{job.nazev || job.cislo || "Job"}</strong><small>{job.dalsiKrok || "No next step recorded"}</small></span>
                  {job.termin && <time dateTime={job.termin}>{dateLabel(job.termin)}</time>}
                </li>
              ))}
            </ul>
          ) : <div className="people-empty-note" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
            <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <p className="people-empty-note">No active jobs on the bench.</p>
          </div>}
        </section>
      </div>

      <section className="people-panel people-log-panel" aria-labelledby="people-log-title">
        <div className="people-panel-heading">
          <div>
            <p className="people-eyebrow">Keep the relationship current</p>
            <h3 id="people-log-title">Log an activity</h3>
          </div>
        </div>
        <form className="people-activity-form" onSubmit={logActivity}>
          <TextField select label="Activity type" value={activityType} onChange={(event) => setActivityType(event.target.value)}>
            {ACTIVITY_TYPES.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
          <TextField label="What happened" value={activityText} onChange={(event) => setActivityText(event.target.value)} inputProps={{ maxLength: 500, "data-people-activity-text": true }} required />
          <TextField label="Next step" value={nextStep} onChange={(event) => setNextStep(event.target.value)} inputProps={{ maxLength: 120, "data-people-next-step": true }} />
          <TextField label="Follow-up date" type="date" value={nextDate} onChange={(event) => setNextDate(event.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ "data-people-followup-date": true }} />
          <Button type="submit" variant="contained" data-people-save-activity sx={{ minHeight: 48 }}>
            Save activity
          </Button>
        </form>
        {activityError && <p className="people-form-error" role="alert">{activityError}</p>}
      </section>

      <section className="people-panel people-history-panel" aria-labelledby="people-history-title">
        <div className="people-panel-heading">
          <div>
            <p className="people-eyebrow">One canonical timeline</p>
            <h3 id="people-history-title">Relationship history</h3>
          </div>
        </div>
        <ClientHistory entries={profile.history} />
      </section>

      {Boolean(statusDialog) && (
        <Sheet
          otevreny={Boolean(statusDialog)}
          nadpis={`Convert ${client.name} to ${STATUS[statusDialog]?.toLowerCase()}`}
          naZavrit={() => setStatusDialog("")}
        >
          <form onSubmit={changeStatus}>
            <p>A reason is saved to the client history.</p>
            <TextField autoFocus fullWidth required label="Reason" value={statusReason} onChange={(event) => setStatusReason(event.target.value)} inputProps={{ maxLength: 200 }} />
            {statusError && <p className="people-form-error" role="alert">{statusError}</p>}
            <div className="app-sheet-akce">
              <Button onClick={() => setStatusDialog("")}>Cancel</Button>
              <Button type="submit" variant="contained">Save status</Button>
            </div>
          </form>
        </Sheet>
      )}

      {/* SLIB. Dvě pole a dvě volby, protože slib má věc a lhůtu; bez
          lhůty by to byla poznámka. Termíny nesou PROMISE_DUE výš. */}
      {promiseDialog && (
        <Sheet
          otevreny={promiseDialog}
          nadpis={`Promise, ${client.name}`}
          naZavrit={() => setPromiseDialog(false)}
        >
          <form onSubmit={savePromise}>
            <TextField autoFocus fullWidth required multiline minRows={2} label="What did you promise"
              value={promiseDraft} onChange={(event) => setPromiseDraft(event.target.value)}
              inputProps={{ maxLength: 90, "data-people-promise-text": true }} />
            <TextField select fullWidth label="By when" value={promiseDue}
              onChange={(event) => setPromiseDue(event.target.value)}
              inputProps={{ "data-people-promise-due": true }} sx={{ mt: 2 }}>
              {PROMISE_DUE.map(([label]) => <MenuItem key={label} value={label}>{label}</MenuItem>)}
            </TextField>
            {promiseError && <p className="people-form-error" role="alert">{promiseError}</p>}
            <div className="app-sheet-akce">
              <Button onClick={() => setPromiseDialog(false)}>Cancel</Button>
              <Button type="submit" variant="contained" data-people-promise-save>Save promise</Button>
            </div>
          </form>
        </Sheet>
      )}

      {contactDialog && (
        <Sheet
          otevreny={contactDialog}
          nadpis="Add a contact person"
          naZavrit={() => setContactDialog(false)}
        >
          <form onSubmit={addContact}>
            <TextField autoFocus fullWidth required label="Name" value={contactDraft.name} onChange={(event) => setContactDraft({ ...contactDraft, name: event.target.value })} />
            <TextField fullWidth label="Role" value={contactDraft.role} onChange={(event) => setContactDraft({ ...contactDraft, role: event.target.value })} />
            <TextField fullWidth type="email" label="Email" value={contactDraft.email} onChange={(event) => setContactDraft({ ...contactDraft, email: event.target.value })} />
            <TextField fullWidth label="Phone" value={contactDraft.phone} onChange={(event) => setContactDraft({ ...contactDraft, phone: event.target.value })} />
            {contactError && <p className="people-form-error" role="alert">{contactError}</p>}
            <div className="app-sheet-akce">
              <Button onClick={() => setContactDialog(false)}>Cancel</Button>
              <Button type="submit" variant="contained">Save contact</Button>
            </div>
          </form>
        </Sheet>
      )}
    </article>
  );
}

export default function PeopleWorkspace() {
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

  /* ARGUMENT Z ODKAZU. Řádek klienta na jiných obrazovkách se naviguje
     přes jdi('klient', id), a rám si to id drží v app.arg. Bez tohohle
     čtení by odkaz otevřel seznam a zůstal na prvním řádku: člověk by
     ťuknul na Martina a dostal někoho úplně jiného. Tenhle plášť tedy
     poslouchá o kus větší (klienti), než na jaký se odkaz míří
     (klient-plus), a proto se id musí přečíst tady, ne z trasy.

     Stejné čtení dělá klasický modul přes argument() (40-obchod.js:429). */
  useEffect(() => {
    const id = window.Etalon?.app?.arg || null;
    if (!id) return;
    setSelectedId(id);
    setSelectedProfile(readProfile(id));
  }, []);

  const updateCreateDraft = (field, value) => {
    setCreateDraft((current) => ({ ...current, [field]: value }));
    setDuplicates([]);
    setDuplicatesConfirmed(false);
    setCreateError("");
  };
  useEffect(() => subscribeDataChanged(() => {
    setModel(readModel());
    setSelectedProfile(readProfile(selectedId));
  }), [selectedId]);
  useEffect(() => {
    if (selectedId && !model.clients.some((client) => client.id === selectedId)) {
      setSelectedId(null);
      setSelectedProfile(null);
    }
  }, [model, selectedId]);

  const filteredClients = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return model.clients.filter((client) => {
      if (filter !== "all" && client.status !== filter) return false;
      if (!needle) return true;
      return [client.name, client.contact, client.website, ...client.tags]
        .join(" ").toLowerCase().includes(needle);
    });
  }, [filter, model.clients, query]);
  const visibleClients = useMemo(() => {
    const visible = filteredClients.slice(0, visibleCount);
    const selected = filteredClients.find((client) => client.id === selectedId);
    if (selected && !visible.includes(selected)) visible.push(selected);
    return visible;
  }, [filteredClients, selectedId, visibleCount]);
  const selected = model.clients.find((client) => client.id === selectedId) || null;
  const selectClient = (id) => {
    setSelectedId(id);
    setSelectedProfile(readProfile(id));
  };
  const changeQuery = (value) => {
    setQuery(value);
    setVisibleCount(30);
  };
  const changeFilter = (value) => {
    setFilter(value);
    setVisibleCount(30);
  };

  const createClient = (event) => {
    event.preventDefault();
    const D = data();
    const name = createDraft.name.trim();
    if (!name) {
      setCreateError("Enter a client name.");
      return;
    }
    const matches = D.duplicity({ jmeno: name, kontakt: createDraft.contact, web: createDraft.website });
    if (matches.length && !duplicatesConfirmed) {
      setDuplicates(matches);
      setDuplicatesConfirmed(true);
      return;
    }
    const id = D.novyKlient({
      jmeno: name,
      kontakt: createDraft.contact.trim(),
      web: createDraft.website.trim(),
    });
    if (!id) {
      setCreateError("The client was not saved.");
      return;
    }
    setSelectedId(id);
    setSelectedProfile(readProfile(id));
    setModel(readModel());
    setQuery("");
    setFilter("all");
    setVisibleCount(30);
    setCreateOpen(false);
    setCreateDraft({ name: "", contact: "", website: "" });
    setCreateError("");
    setDuplicates([]);
    setDuplicatesConfirmed(false);
  };

  return (
    <VuiBox className="vision-react-surface people-workspace" data-ui="people-workspace" minWidth={0}>
      <header className="people-header">
        <div>
          <p className="people-eyebrow">People · relationship register</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Clients</VuiTypography>
          <p>Who needs a next step, what has happened, and where the work stands.</p>
        </div>
        <Button type="button" variant="contained" data-people-add-client onClick={() => { setCreateError(""); setDuplicates([]); setDuplicatesConfirmed(false); setCreateOpen(true); }} sx={{ minHeight: 48 }}>
          Add client
        </Button>
      </header>

      <div className="people-layout">
        <aside className="people-directory" data-people-directory>
          <div className="people-directory-heading" data-people-directory-count
            data-people-visible-count={visibleClients.length} data-people-total-count={filteredClients.length}>
            <div><span>Showing {visibleClients.length} of {filteredClients.length} clients</span><strong>{model.counts.all} total</strong></div>
          </div>
          <TextField fullWidth label="Search people" value={query}
            onChange={(event) => changeQuery(event.target.value)} inputProps={{ "data-people-search": true }} />
          <nav className="people-filter-list" aria-label="Filter clients">
            {FILTERS.map(([value, label]) => (
              <button key={value} type="button" data-people-filter={value} aria-pressed={filter === value}
                onClick={() => changeFilter(value)}>
                <span>{label}</span><strong>{value === "all" ? model.counts.all : model.counts[value]}</strong>
              </button>
            ))}
          </nav>
          <ul className="people-client-list" aria-label="Clients">
            {visibleClients.map((client) => (
              <li key={client.id}>
                <ClientRow client={client} selected={client.id === selectedId} onSelect={() => selectClient(client.id)} />
              </li>
            ))}
            {!visibleClients.length && (
              <li className="people-directory-empty">
                <strong>{model.clients.length ? "No matching clients" : "No client relationships yet"}</strong>
                <p>{model.clients.length ? "Change the search or status filter." : "Add the first real client record to start the relationship register."}</p>
              </li>
            )}
          </ul>
          {visibleClients.length < filteredClients.length && (
            <button type="button" className="people-load-more" data-people-load-more
              onClick={() => setVisibleCount((current) => current + 30)}>
              Load {Math.min(30, filteredClients.length - visibleClients.length)} more clients
            </button>
          )}
        </aside>
        <main className="people-main" aria-label="Selected client">
          {selected ? (
            <ClientProfile key={selected.id} client={selected}
              profile={selectedProfile?.id === selected.id ? selectedProfile : readProfile(selected.id)}
              onRefresh={() => {
                setModel(readModel());
                setSelectedProfile(readProfile(selected.id));
              }} />
          ) : (
            <section className="people-no-selection">
              <p className="people-eyebrow">Client workspace</p>
              <h2>{visibleClients.length ? "Choose a relationship" : "Start with a real client"}</h2>
              <p>{visibleClients.length ? "Select a person from the register to review history and log a next step." : "The register stays empty until you add your own client data."}</p>
              {!model.clients.length && <Button variant="outlined" data-people-add-client onClick={() => { setCreateError(""); setDuplicates([]); setDuplicatesConfirmed(false); setCreateOpen(true); }} sx={{ minHeight: 44 }}>Add client</Button>}
            </section>
          )}
        </main>
      </div>

      {createOpen && (
        <Sheet
          otevreny={createOpen}
          nadpis="Add a client"
          naZavrit={() => setCreateOpen(false)}
        >
          <form onSubmit={createClient}>
            <TextField autoFocus fullWidth required label="Name" value={createDraft.name} onChange={(event) => updateCreateDraft("name", event.target.value)} inputProps={{ maxLength: 60, "data-people-create-name": true }} />
            <TextField fullWidth label="Main contact" value={createDraft.contact} onChange={(event) => updateCreateDraft("contact", event.target.value)} inputProps={{ "data-people-create-contact": true }} />
            <TextField fullWidth label="Website" type="url" value={createDraft.website} onChange={(event) => updateCreateDraft("website", event.target.value)} inputProps={{ "data-people-create-website": true }} />
            {duplicates.length > 0 && <p className="people-form-warning" role="status">{duplicates.length} possible matching record{duplicates.length === 1 ? "" : "s"}. Review the register, then confirm if this is a separate client.</p>}
            {createError && <p className="people-form-error" role="alert">{createError}</p>}
            <div className="app-sheet-akce">
              <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" variant="contained" data-people-save-client>{duplicates.length ? "Create separate client" : "Create client"}</Button>
            </div>
          </form>
        </Sheet>
      )}
    </VuiBox>
  );
}
