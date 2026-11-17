import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Menu,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Detail zakazky. Vsechny hodnoty cte z ctiModel() klasickeho modulu a
   vsechny zmeny posila pres jeho akce, takze zapis probiha jednou cestou
   pres D.zmen(). Potvrzeni smazani je drzeni (pohyb.drzeni), ne poklikani. */

function api() {
  const route = window.Etalon?.obrazovky?.zakazka;
  if (!route || typeof route.ctiModel !== "function") throw new Error("Papayai Job detail data is unavailable");
  return route;
}

function readModel() {
  return api().ctiModel();
}

function draftFrom(model) {
  if (!model) return { name: "", nextStep: "", price: "", deadline: "", estimate: "" };
  return {
    name: model.name,
    nextStep: model.nextStep,
    price: model.price ? String(model.price) : "",
    deadline: model.deadline,
    estimate: model.estimate ? String(model.estimate) : "",
  };
}

function money(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kc`;
}

function EditField({ id, field, label, value, onChange, onSave, inputProps, maxLength, ...rest }) {
  return (
    <div className="work-field">
      <label htmlFor={`job-${id}`}>{label}</label>
      <TextField
        id={`job-${id}`}
        fullWidth
        value={value}
        inputProps={{
          "data-job-field": field,
          /* Autosave popisek visi na jednom id vsech policek. Bez nemu ctenka
             nevi, ze se zmena ulozi az pri ztrati fokusu (audit 195 G2). */
          "aria-describedby": "job-autosave-hint",
          ...(maxLength != null ? { maxLength } : {}),
          ...inputProps,
        }}
        onChange={(event) => onChange(field, event.target.value)}
        onBlur={() => onSave(field)}
        {...rest}
      />
    </div>
  );
}

function Panel({ title, children, ...rest }) {
  return (
    <Card className="work-card work-card-pad" {...rest}>
      <h2 className="work-card-title">{title}</h2>
      {children}
    </Card>
  );
}

function StatusChip({ label, kind }) {
  const danger = kind === "danger";
  const warning = kind === "warning";
  return <Chip size="small" label={label} color={danger ? "error" : warning ? "warning" : "default"} />;
}

function PacePanel({ pace }) {
  return (
    <Panel title="Delivery pace" data-job-pace>
      {pace.stav === "hotovo" ? (
        <p>{pace.typicky}</p>
      ) : pace.stav === "vzorek" ? (
        <div>
          <p>{pace.typicky}</p>
          <p className="work-row-sub">{pace.vzorek}</p>
        </div>
      ) : (
        <div className="work-list">
          <div className="work-row"><span className="work-row-main">Typically left</span><strong>{pace.typicky}</strong></div>
          <div className="work-row"><span className="work-row-main">Lands about</span><strong>{pace.pristani}</strong></div>
          <div className="work-row"><span className="work-row-main">Against deadline</span><strong>{pace.lhuta}</strong></div>
        </div>
      )}
    </Panel>
  );
}

function MissingJob() {
  return (
    <Box className="work-root job-detail-workspace" data-view="zakazka" data-ui="vision-job-detail" data-p="chybna-zakazka">
      <Card className="work-card work-card-pad" data-job-missing>
        <div className="work-empty">
          {/* Barva ikony z rodiny --apa-*; legacy --neu-ink-2 uz neni zdroj
              React/MUI vrstvy (D73, audit 196 G8). AppIcon skryva SVG sam. */}
          <AppIcon name="file-text" size={40} barva="var(--apa-text-tertiary)" />
          <h1 className="work-empty-title">No such job</h1>
          <p className="work-empty-copy">It may have been deleted. Return to Jobs and choose another one.</p>
          <Button onClick={() => window.Etalon.app.zpet()} data-job-back>Back to Jobs</Button>
        </div>
      </Card>
    </Box>
  );
}

export default function JobDetailWorkspace() {
  const [state, setState] = useState(() => {
    const model = readModel();
    return { model, draft: draftFrom(model) };
  });
  const [phaseAnchor, setPhaseAnchor] = useState(null);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteConfirm = useRef(null);
  const model = state.model;
  const draft = state.draft;

  const refresh = () => {
    const next = readModel();
    setState((current) => ({ model: next, draft: next ? draftFrom(next) : current.draft }));
  };

  useEffect(() => {
    const onRoute = () => refresh();
    const unsubscribe = subscribeDataChanged(onRoute);
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("popstate", onRoute);
    return () => {
      unsubscribe();
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("popstate", onRoute);
    };
  }, []);

  /* Drzeni tlacitka smazani. Brana ui02-ack ceka na data-p="potvrzeni" a
     tlacitko data-akce="smazOpravdu" uvnitr; oba atributy jsou zde. */
  useEffect(() => {
    if (!deleteOpen) return undefined;
    const hold = window.Etalon?.pohyb?.drzeni;
    if (typeof hold !== "function") return undefined;
    let release = null;
    const frame = window.requestAnimationFrame(() => {
      if (!deleteConfirm.current) return;
      release = hold(deleteConfirm.current, 420, () => {
        setDeleteOpen(false);
        api().smazPoPotvrzeni();
      });
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (release) release();
    };
  }, [deleteOpen]);

  const changeDraft = (field, value) => setState((current) => ({ ...current, draft: { ...current.draft, [field]: value } }));

  const saveField = (field) => {
    const names = { name: "nazev", nextStep: "krok", price: "cena", deadline: "termin", estimate: "odhad" };
    api().ulozPole(names[field], draft[field]);
  };

  if (!model) return <MissingJob />;

  const client = model.client;
  const checklist = model.checklist;
  const stats = [
    { title: "Job price", value: money(model.price) },
    { title: "Paid", value: money(model.paid) },
    { title: "To invoice", value: money(model.toInvoice) },
    { title: "Current phase", value: model.phase },
  ];

  return (
    <Box className="work-root job-detail-workspace" data-view="zakazka" data-ui="vision-job-detail" data-job-id={model.id} data-p="detail-zakazky">
      <Button onClick={() => window.Etalon.app.zpet()} data-job-back sx={{ alignSelf: "flex-start" }}>Back to Jobs</Button>

      <Card className="work-card work-card-pad" data-job-overview>
        <div className="work-head">
          <div className="work-head-copy">
            <p className="work-eyebrow">Job {model.code}</p>
            <h1 className="work-title">{model.name}</h1>
            <p className="work-intro">{model.clientName}{model.type ? ` · ${model.type}` : ""}</p>
          </div>
          <div className="work-toolbar">
            <StatusChip label={model.status} kind={model.status === "Blocked" ? "danger" : "normal"} />
            {/* MUI menu ma roli menu; tlacitko musi hlasit, ze ho otevira,
                a davat stav rozbaleni (audit 195 G6, HIG menus). */}
            <Button variant="outlined" data-job-change-phase aria-haspopup="menu" aria-expanded={Boolean(phaseAnchor)} aria-controls="job-phase-menu"
              onClick={(event) => setPhaseAnchor(event.currentTarget)} sx={{ minHeight: 44 }}>
              {model.phase}
            </Button>
          </div>
        </div>
        {/* Rozestupy z jedineho zdroje --apa-*; hodnoty jsou totozne se
            starou stupnici (8 a 24 px), takze D78 snimek zustava nedotcen. */}
        <div style={{ marginTop: "var(--apa-s3)" }}>
          <div className="work-actions"><span className="work-grow">Phase progress</span><span>{model.phaseIndex + 1} of {model.phases.length}</span></div>
          {/* Ctecka dostane i lidsky citelny rozsah, ne jen cislo 0 az 100. */}
          <LinearProgress value={model.progress} variant="determinate" aria-label="Phase progress"
            aria-valuetext={`${model.phaseIndex + 1} of ${model.phases.length}`} sx={{ marginTop: "var(--apa-s1)" }} />
        </div>
      </Card>

      <div className="work-metrics">
        {stats.map((metric) => (
          <div className="work-metric" key={metric.title}>
            <span className="work-metric-label">{metric.title}</span>
            <span className="work-metric-value">{metric.value}</span>
          </div>
        ))}
      </div>

      <div className="work-grid">
        <div className="work-col-8">
          <div className="work-rail">
            <Panel title="Work details" data-job-fields>
              <EditField id="name" field="name" label="Job name" value={draft.name} maxLength={120} onChange={changeDraft} onSave={saveField} inputProps={{ "data-pole": "nazev" }} />
              <EditField id="next-step" field="nextStep" label="Next step" value={draft.nextStep} multiline minRows={2} maxLength={140} onChange={changeDraft} onSave={saveField} />
              <div className="work-actions"><span className="work-grow" id="job-autosave-hint">Changes save when a field loses focus.</span>
                <Button data-job-checklist onClick={() => setChecklistOpen(true)}>
                  {checklist ? `Checklist ${checklist.complete} of ${checklist.items.length}` : "No checklist"}
                </Button>
              </div>
            </Panel>

            <Panel title="Work summary" data-job-work-summary>
              <div className="work-chip-row">
                <StatusChip label={`Owner ${model.ownerName}`} />
                <StatusChip label={model.status} kind={model.status === "Blocked" ? "danger" : "normal"} />
                <StatusChip label={`Priority ${model.priority}`} kind={model.priority === "High" ? "danger" : model.priority === "Soon" ? "warning" : "normal"} />
                <StatusChip label={model.deadline ? `${model.deadlineLabel}, ${model.relativeDeadline}` : "No deadline"} />
              </div>
              <p className="work-card-sub" style={{ marginTop: "var(--apa-s2)" }}>Blockers</p>
              <div className="work-chip-row">
                {model.blockers.length ? model.blockers.map((blocker) => <StatusChip key={blocker} label={blocker} kind="warning" />) : <StatusChip label="No blockers" />}
              </div>
              <div className="work-actions" style={{ marginTop: "var(--apa-s3)" }}>
                <Button component="a" href="#zakazky" data-go="zakazky">All jobs</Button>
                <Button component="a" href="#sliby" data-go="sliby">Promises</Button>
                <Button component="a" href="#kalendar" data-go="kalendar">Calendar</Button>
              </div>
            </Panel>

            <Panel title="Phase history" data-job-history>
              {model.history.length ? (
                <ul className="work-list">
                  {model.history.map((item, index) => (
                    <li className="work-row" key={`${item.date}-${item.phase}-${index}`} data-job-history-row={index}>
                      <span className="work-row-main"><strong>{item.phase}</strong><span className="work-row-sub">{item.date}, {item.duration}</span></span>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState compact title="No phase changes are recorded yet." />}
            </Panel>
          </div>
        </div>

        <div className="work-col-4">
          <div className="work-rail">
            <Panel title="Financials" data-job-financials>
              {/* data-pole="cena" je hook, ktery vzhled cte v detailu
                  zakazky (vzhled-test.js:1195). Bez nej nema fill+Tab co
                  naplnit. Stejny hook ma i legacy 05-zakazka.html:377;
                  cesta pres saveField a ulozPole('cena') prevadi napsany
                  text na cislo v D.db, zadny novy zaznam nevznikne. */}
              <EditField id="price" field="price" label="Price, Kc" value={draft.price} inputMode="numeric" inputProps={{ "data-pole": "cena" }} onChange={changeDraft} onSave={saveField} />
              <EditField id="estimate" field="estimate" label="Estimate" value={draft.estimate} inputMode="numeric" onChange={changeDraft} onSave={saveField} />
              <EditField id="deadline" field="deadline" label="Deadline" value={draft.deadline} type="date" onChange={changeDraft} onSave={saveField} />
              <div className="work-row"><span className="work-row-main">Paid</span><strong data-job-paid data-p="zaplacenoLbl">{money(model.paid)}</strong></div>
              <div className="work-row"><span className="work-row-main">Remaining to invoice</span><strong>{money(model.toInvoice)}</strong></div>
            </Panel>

            <Panel title="Owner" data-job-owner-card>
              <ToggleButtonGroup exclusive value={model.ownerId} aria-label="Assign job owner"
                onChange={(_, value) => { if (value === null) return; api().nastavVlastnika(value); refresh(); }}>
                <ToggleButton value="" data-job-owner="anyone" sx={{ minHeight: 44 }}>Anyone</ToggleButton>
                {model.owners.map((owner) => (
                  <ToggleButton key={owner.id} value={owner.id} data-job-owner={owner.id} sx={{ minHeight: 44 }}>{owner.jmeno}</ToggleButton>
                ))}
              </ToggleButtonGroup>
              {!model.owners.length && <p className="work-row-sub">No team members are configured.</p>}
            </Panel>

            <Panel title="Client" data-job-client>
              {client ? (
                <div data-p="jbKlient">
                  {/* Vlastni kotva nema MUI focus kruh, proto dostane work-focus;
                      popisek prida sloveso, jinak ctenka slysi jen jmeno. */}
                  <a href={`#klient:${client.id}`} data-go="klient" data-id={client.id} className="work-focus"
                    aria-label={`Open client ${client.jmeno}`}
                    style={{ color: "inherit", textDecoration: "none", display: "inline-flex", minHeight: 44, alignItems: "center" }}>
                    <strong>{client.jmeno}</strong>
                  </a>
                  <div className="work-row"><span className="work-row-main">Spent</span><strong>{money(client.utratil)}</strong></div>
                  <div className="work-row"><span className="work-row-main">Jobs</span><strong>{window.Etalon.data.cislo(client.zakazek)}</strong></div>
                  <p className="work-row-sub">{client.kontakt}</p>
                </div>
              ) : <EmptyState compact title="No client is linked to this job." />}
            </Panel>

            <PacePanel pace={model.pace} />

            <Panel title="Actions" data-job-actions>
              <div className="work-form">
                <Button variant="contained" data-job-invoice data-akce="fakturovat" onClick={() => api().fakturovat()}>Invoice</Button>
                <Button variant="outlined" data-job-repeat onClick={() => api().opakuj()}>Repeat as a new job</Button>
                <Button variant="outlined" color="error" data-job-delete data-akce="smaz" onClick={() => setDeleteOpen(true)}>Delete job</Button>
              </div>
            </Panel>
          </div>
        </div>
      </div>

      {/* id sedi s aria-controls tlacitka vyse; MenuListProps pojmenuje samotnou
          roli menu, protoze MUI dava ostatni propy na Popover, ne na list. */}
      <Menu id="job-phase-menu" MenuListProps={{ "aria-label": "Choose a phase" }} anchorEl={phaseAnchor} open={Boolean(phaseAnchor)} onClose={() => setPhaseAnchor(null)}>
        {model.phases.map((phase) => (
          <MenuItem key={phase.index} data-job-phase-choice={phase.index} selected={phase.index === model.phaseIndex}
            onClick={() => { setPhaseAnchor(null); api().nastavFazi(phase.index); refresh(); }}>
            {phase.name}
          </MenuItem>
        ))}
      </Menu>

      {/* Checklist dialog ma stejny pojmenovaci kontrakt jako potvrzeni
          smazani, aby ho ctenka neotvirala nepojmenovany dialog (195 G6). */}
      <Dialog open={checklistOpen} onClose={() => setChecklistOpen(false)} data-job-checklist-dialog={checklistOpen ? true : undefined} data-p="checklist"
        aria-labelledby="job-checklist-title" aria-describedby="job-checklist-content">
        <DialogTitle id="job-checklist-title">{checklist?.name || "Checklist"}</DialogTitle>
        <DialogContent id="job-checklist-content">
          {checklist?.items.length ? checklist.items.map((item) => (
            <FormControlLabel key={item.index} data-job-checklist-row={item.index}
              control={
                <Checkbox checked={item.done} inputProps={{ "aria-label": item.text, "data-checklist-item": item.index }}
                  onChange={() => { api().prepniPolozkuChecklistu(item.index); refresh(); }} />
              }
              label={item.text} />
          )) : <EmptyState compact title="Nothing to tick for this kind of work." />}
        </DialogContent>
        <DialogActions><Button onClick={() => setChecklistOpen(false)}>Done</Button></DialogActions>
      </Dialog>

      {/* MUI dava role="dialog" na Paper, aria-modal vsak na vnejsi Modal root.
          Brana ui02 cte aria-modal primo z prvku s role="dialog" a namerila
          aria-modal=null, proto ho pres PaperProps pridavame na stejny Paper.
          Jmeno a popis dostava dialog pres id: MUI 5 je z Dialogu prepisuje na
          tenty Paper (node_modules/@mui/material/Dialog/Dialog.js:255-257),
          takze se potvrzeni da pojmenovat i precist (audit 184 G6). Drzeni
          420 ms, Cancel, fokus a data-akce="smazOpravdu" zustavaji nedotcena. */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} data-p="potvrzeni" data-job-delete-dialog={deleteOpen ? true : undefined}
        PaperProps={{ "aria-modal": "true" }}
        aria-labelledby="job-delete-title" aria-describedby="job-delete-content">
        <DialogTitle id="job-delete-title">Delete job</DialogTitle>
        <DialogContent id="job-delete-content">
          <p>The job and its unpaid invoices will be deleted. Paid payments stay in Cash. Undo is available from Jobs for a short time.</p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button ref={deleteConfirm} color="error" variant="outlined" data-job-delete-confirm data-akce="smazOpravdu"
            onClick={() => { if (typeof window.Etalon?.pohyb?.drzeni !== "function") { setDeleteOpen(false); api().smazPoPotvrzeni(); } }}>
            Hold to delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
