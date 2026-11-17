import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { EmptyState } from "../components/Data.jsx";
import { Button as UiButton } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Prace s zakazkami: seznam, faze,undle a novy zaznam. Data i akce jdou
   pres window.Etalon.obrazovky.zakazky, tedy pres tu jedinou cestu, kterou
   klasicky modul pouziva. Zadna data se tady nevymysleji, prazdna deska
   je pocatecni stav. Commenty v cestine, vsechny identifikatory v anglictine
   pouze tam, kde to React/MUI vyzaduje. */

function api() {
  const route = window.Etalon?.obrazovky?.zakazky;
  if (!route || typeof route.ctiModel !== "function") throw new Error("Papayai Jobs data is unavailable");
  return route;
}

function newApi() {
  const route = window.Etalon?.obrazovky?.nova;
  if (!route || typeof route.ctiModel !== "function" || typeof route.vytvor !== "function") {
    throw new Error("Papayai New Job data is unavailable");
  }
  return route;
}

function count(value) {
  return window.Etalon.data.cislo(value || 0);
}

function money(value) {
  return `${count(value)} Kč`;
}

/* Tri odkazy v seznamu a tabulkach maji stejny klidny vzhled a vlastni focus
   kruh z tokenu. Bez nej by se na techto a prvcich spolehal jen vychozi
   prohlizecovy ramecek a focus by se v obou kuzich lisil (audit 184 bod 7). */
const LINK_SX = {
  color: "inherit",
  textDecoration: "none",
  "&:focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
    borderRadius: 2,
  },
};

/* Lokalni EmptyState duplicita odstranena (audit 196 G1, uzel W15): ikonu,
   title, detail i akci drzi jedina sdilena komponenta z components/Data.jsx.
   data-p="prazdno" zustava na koreni, texty se nemeni (brana shoda). */

function PhaseOverview({ model }) {
  const max = model.phases.reduce((value, phase) => Math.max(value, phase.count), 0);
  return (
    <Card className="work-card work-card-pad" data-p="faze-prehled">
      <h2 className="work-card-title">Jobs by phase</h2>
      <p className="work-card-sub">Current work on the bench.</p>
      {model.phases.length ? (
        <div className="work-list">
          {model.phases.map((phase) => (
            <div key={phase.index} className="work-list-row" data-p="faze-radek" data-phase={phase.index}>
              <div className="work-row">
                <span className="work-row-main">
                  <strong>{phase.label}</strong>
                  <span className="work-row-sub">{count(phase.count)} jobs</span>
                </span>
              </div>
              {/* Ctecka slysi stejny format cisla jako videtelny text radku. */}
              <LinearProgress
                variant="determinate"
                value={max ? Math.round((phase.count / max) * 100) : 0}
                aria-label={`${phase.label}: ${count(phase.count)} jobs`}
                sx={{ height: "var(--apa-s1)", borderRadius: 4 }}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="work-empty-copy">No active jobs to chart.</p>
      )}
    </Card>
  );
}

function UpcomingPanel({ model }) {
  return (
    <Card className="work-card work-card-pad" data-p="dalsi-terminy">
      <h2 className="work-card-title">Next up</h2>
      <p className="work-card-sub">Deadlines for active jobs.</p>
      {model.upcoming.length ? (
        <ul className="work-list">
          {model.upcoming.map((job) => (
            <li key={job.id} className="work-row" data-p="dalsi-radek">
              <span className="work-row-main">
                <Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={LINK_SX}>
                  <strong>{job.code} {job.name}</strong>
                </Box>
                <span className="work-row-sub">{job.deadlineLabel} · {job.relativeDeadline}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="work-empty-copy">No deadlines set for active jobs.</p>
      )}
    </Card>
  );
}

function ServicePanel({ types }) {
  return (
    <Card className="work-card work-card-pad" data-p="sluzby">
      <h2 className="work-card-title">What we do</h2>
      <p className="work-card-sub">Choose a service to start a job.</p>
      <ul className="work-list">
        {types.map((type) => (
          <li key={type.key}>
            <Button
              fullWidth
              data-service-type={type.key}
              onClick={() => {
                api().nastavNovyTyp(type.key);
                window.Etalon.app.jdi("nova");
              }}
              sx={{ justifyContent: "space-between", minHeight: "var(--apa-touch)", textAlign: "left", textTransform: "none" }}
            >
              <span className="work-row-main">
                <strong>{type.label}</strong>
                <span className="work-row-sub">{type.description}</span>
              </span>
              <AppIcon name="arrow-right" size={18} aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function JobsTable({ model, onRefresh }) {
  const [anchor, setAnchor] = useState(null);
  const [selected, setSelected] = useState(null);
  const close = () => { setAnchor(null); setSelected(null); };
  const run = (action) => {
    const job = selected;
    close();
    if (!job) return;
    api().provedAkci(action, job.id);
    if (action === "mistniDal") onRefresh();
  };
  const title = model.jobs.length ? "" : model.availableCount
    ? "Nothing in these phases"
    : model.ownerFilter === "ja" && model.showOwnerFilter
      ? "Nothing assigned to you"
      : "Nothing on the bench";
  const copy = model.availableCount
    ? "Clear the phase filters to see the rest of the work."
    : model.ownerFilter === "ja" && model.showOwnerFilter
      ? "Switch to Everyone to see work assigned to other people."
      : "The first inquiry you log starts the list and the phases fill in from there.";

  return (
    <Card className="work-card work-card-pad" data-p="tabulka-zakazek">
      <div className="work-head">
        <div className="work-head-copy">
          <h2 className="work-card-title">Projects</h2>
          <p className="work-card-sub">{count(model.jobs.length)} shown from {count(model.availableCount)} jobs on the bench</p>
        </div>
        <Button component="a" href="#nova" data-go="nova" variant="contained" data-p="nova-zakazka"
          sx={{ minHeight: "var(--apa-touch)" }}>
          New job
        </Button>
      </div>

      <div className="work-chip-row" style={{ marginBottom: "var(--apa-s2)" }}>
        {model.showOwnerFilter && (
          <ToggleButtonGroup exclusive size="small" value={model.ownerFilter} aria-label="Filter jobs by owner"
            onChange={(_, value) => { if (!value) return; api().nastavVlastnika(value); onRefresh(); }}>
            <ToggleButton value="ja" data-owner-filter="mine" aria-label="Jobs assigned to me"
              sx={{ minHeight: "var(--apa-touch)", minWidth: "var(--apa-touch)" }}>
              Mine
            </ToggleButton>
            <ToggleButton value="vsichni" data-owner-filter="everyone" aria-label="Jobs assigned to everyone"
              sx={{ minHeight: "var(--apa-touch)", minWidth: "var(--apa-touch)" }}>
              Everyone
            </ToggleButton>
          </ToggleButtonGroup>
        )}
        {model.phases.length > 1 && (
          <div className="work-chip-row" data-job-phase-filters>
            {model.phases.map((phase) => (
              <Chip key={phase.index} component="button" clickable data-phase-filter={phase.index}
                aria-pressed={phase.selected} label={`${phase.label} ${count(phase.count)}`}
                variant={phase.selected ? "filled" : "outlined"}
                onClick={() => { api().prepnoutFazi(phase.index); onRefresh(); }} />
            ))}
            {model.phaseFilterCount > 0 && (
              <Button data-clear-phase-filters onClick={() => { api().vymazatFaze(); onRefresh(); }}>Clear all</Button>
            )}
          </div>
        )}
      </div>

      <div className="work-table-wrap">
        <Table size="small" aria-label="Jobs on the bench" data-jobs-table>
          {/* Semanticke rozsahy bunek (audit 184 bod 4): scope="col" na
              hlavickach, scope="row" na prvni bunce radku. Strojovy
              toUpperCase zmizel (audit 196 G4, zakaz D61/HIG), slova zustavaji.
              Prazdna hlavicka akci ma jmeno Actions, aby nebyla bez jmena. */}
          <TableHead>
            <TableRow>
              {["Job", "Client", "Value", "Phase", "Owner", "Deadline", "Priority", ""].map((label, index) => (
                <TableCell component="th" scope="col" key={label || "actions"} align={index === 7 ? "right" : "left"}
                  aria-label={label || "Actions"}>{label}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {model.jobs.map((job) => (
              <TableRow key={job.id} data-job-row={job.id} data-job-phase={job.phaseIndex}>
                <TableCell component="th" scope="row">
                  <Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={LINK_SX}>
                    <AppIcon name="file-text" size={18} aria-hidden="true" /> {job.code} {job.name}
                  </Box>
                  {/* Cipy mobilniho shrnuti nesly jen hodnotu. Jmeno pole v ARIA
                      dava ctenari souvislost (audit 184 bod 5), label se nemeni. */}
                  <div className="work-chip-row" data-job-mobile-summary>
                    {[
                      ["Client", job.client],
                      ["Phase", job.phase],
                      ["Status", job.status],
                      ["Owner", job.owner],
                      ["Deadline", job.relativeDeadline],
                      ["Priority", job.priority],
                      ...job.blockers.map((label) => ["Blocker", label]),
                    ].map(([name, label], index) => (
                      <Chip key={index} size="small" label={label} aria-label={`${name}: ${label}`} />
                    ))}
                  </div>
                </TableCell>
                <TableCell>{job.client}</TableCell>
                <TableCell>{job.phaseIndex < 6 && job.price ? money(job.price) : "-"}</TableCell>
                <TableCell>
                  <div className="work-chip-row">
                    <Chip size="small" label={job.phase} />
                    {job.phaseIndex !== 7 && <Chip size="small" label={job.status} />}
                  </div>
                </TableCell>
                <TableCell>{job.owner}</TableCell>
                <TableCell>
                  <span>{job.relativeDeadline}</span>
                  {job.deadline && <span className="work-row-sub">{job.deadlineLabel}</span>}
                </TableCell>
                <TableCell><Chip size="small" label={job.priority} /></TableCell>
                <TableCell align="right">
                  <IconButton aria-label={`Actions for ${job.code} ${job.name}`} aria-haspopup="menu"
                    aria-expanded={Boolean(anchor && selected?.id === job.id)} aria-controls="jobs-actions-menu"
                    data-job-menu={job.id} sx={{ minWidth: "var(--apa-touch)", minHeight: "var(--apa-touch)" }}
                    onClick={(event) => { setSelected(job); setAnchor(event.currentTarget); }}>
                    <AppIcon name="menu" size={18} aria-hidden="true" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {!model.jobs.length && (
              <TableRow>
                <TableCell colSpan={8}>
                  <EmptyState icon="briefcase" title={title} detail={copy} data-p="prazdno"
                    action={
                      /* Akce prazdneho stavu potrebuje explicitni variantu outlined. Bez ni byl
                         tento MUI Button textovy a v Noci mel modry inkoust 3.04:1, pod latkou
                         4.5:1 (brana prazdno, 18. 11. 2026). Outlined aktivuje sdilenou opravu
                         v data.css:359-373 s tokenem --neu-ink (15.9:1 Den, 5.60:1 Noc).
                         Label, akce, data-haky, cil 44px a focus zustavaji netknute. */
                      <Button variant="outlined" data-clear-phase-filters={model.availableCount > 0 ? true : undefined}
                        data-owner-filter={model.ownerFilter === "ja" && model.showOwnerFilter ? "everyone" : undefined}
                        data-go={!model.availableCount && !(model.ownerFilter === "ja" && model.showOwnerFilter) ? "nova" : undefined}
                        href={!model.availableCount && !(model.ownerFilter === "ja" && model.showOwnerFilter) ? "#nova" : undefined}
                        onClick={() => {
                          if (model.availableCount) api().vymazatFaze();
                          else if (model.ownerFilter === "ja" && model.showOwnerFilter) api().nastavVlastnika("vsichni");
                          onRefresh();
                        }}>
                        {model.availableCount ? "Clear all" : model.ownerFilter === "ja" && model.showOwnerFilter ? "Show everyone" : "New job"}
                      </Button>
                    }
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Menu id="jobs-actions-menu" anchorEl={anchor} open={Boolean(anchor)} onClose={close}>
        <MenuItem data-job-action="mistniOtevri" onClick={() => run("mistniOtevri")}>Open</MenuItem>
        {selected?.nextPhase && (
          <MenuItem data-job-action="mistniDal" onClick={() => run("mistniDal")}>Move on to {selected.nextPhase}</MenuItem>
        )}
        <MenuItem data-job-action="mistniZnovu" onClick={() => run("mistniZnovu")}>Repeat as a new job</MenuItem>
      </Menu>
    </Card>
  );
}

function ArchivePanel({ model }) {
  if (!model.archive.length) return null;
  return (
    <Card className="work-card work-card-pad" data-p="archiv">
      <h2 className="work-card-title">Paid jobs</h2>
      <p className="work-card-sub">Count {count(model.archiveCount)}.</p>
      <div className="work-table-wrap">
        <Table size="small" aria-label="Paid jobs">
          <TableHead>
            <TableRow>
              <TableCell component="th" scope="col">Job</TableCell>
              <TableCell component="th" scope="col">Client</TableCell>
              <TableCell component="th" scope="col" align="right">Value</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {model.archive.map((job) => (
              <TableRow key={job.id} data-job-archive-row={job.id}>
                <TableCell component="th" scope="row">
                  <Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={LINK_SX}>
                    {job.code} {job.name}
                  </Box>
                </TableCell>
                <TableCell>{job.client}</TableCell>
                <TableCell align="right">{money(job.price)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function UndoNotice({ model, onRefresh }) {
  if (!model.undo) return null;
  /* Brana ui02-ack hleda toast smazani pod data-p="toastSmaz" a tlacitkem
     data-akce="smazVratit". Obě znacky jsou zde verně ponechany. */
  return (
    <Box className="work-notice" role="status" data-p="toastSmaz" data-jobs-undo sx={{ marginBottom: "var(--apa-s3)" }}>
      <div className="work-actions">
        <span className="work-grow">{model.undo.text}</span>
        <Button data-akce="smazVratit" data-job-undo onClick={() => { api().vratZakazku(); onRefresh(); }}>
          Undo
        </Button>
      </div>
    </Box>
  );
}

export default function JobsWorkspace() {
  const [model, setModel] = useState(readModel);
  const refresh = () => setModel(readModel());

  useEffect(() => {
    const unsubscribe = subscribeDataChanged(refresh);
    const onState = () => refresh();
    window.addEventListener("papayai:jobs-state-changed", onState);
    return () => {
      unsubscribe();
      window.removeEventListener("papayai:jobs-state-changed", onState);
    };
  }, []);

  return (
    <Box className="work-root jobs-workspace" data-view="zakazky" data-ui="vision-jobs" data-p="prehled-zakazek">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Work · projects</p>
          <h1 className="work-title">Jobs</h1>
          <p className="work-intro">Live work, its phases and the next deadline on the bench.</p>
        </div>
      </div>
      <UndoNotice model={model} onRefresh={refresh} />
      <div className="work-grid">
        <div className="work-col-5"><PhaseOverview model={model} /></div>
        <div className="work-col-3"><UpcomingPanel model={model} /></div>
        <div className="work-col-4"><ServicePanel types={model.types} /></div>
      </div>
      <div className="work-grid">
        <div className={model.archive.length ? "work-col-8" : "work-col-12"}>
          <JobsTable model={model} onRefresh={refresh} />
        </div>
        {model.archive.length > 0 && <div className="work-col-4"><ArchivePanel model={model} /></div>}
      </div>
    </Box>
  );
}

function readModel() {
  return api().ctiModel();
}

/* Novy zaznam: stejna modelova vrstva jako klasicky modul. Vsechna pole
   a identifikatory zustavaji, meni se jen prezentace pres MUI. */

/* Chyba se vaze k inputu, ne ke koreni TextFieldu (audit 196 G3): MUI
   forwarduje ostatni props na FormControl, takze aria-describedby i
   aria-invalid patri do inputProps. Bez toho byly oba atributy na divu.
   Kdyz chyba a napoveda stoji vedle sebe, describedBy nese oba id. */
function NewField({ id, legacyId, field, label, value, error, helper, onChange, inputProps, children, ...rest }) {
  const errorId = error ? `${id}-error` : undefined;
  const helperId = helper ? `${id}-hint` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="work-field">
      <label htmlFor={id}>{label}</label>
      <TextField
        id={id}
        fullWidth
        value={value}
        error={Boolean(error)}
        inputProps={{
          "data-new-job-field": field,
          "data-pole": legacyId,
          "aria-label": label,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
          ...inputProps,
        }}
        onChange={(event) => onChange(field, event.target.value)}
        {...rest}
      >
        {children}
      </TextField>
      {error && <p id={errorId} role="alert" data-new-job-error={field}>{error}</p>}
      {helper && <p id={helperId} data-new-job-client-hint>{helper}</p>}
    </div>
  );
}

export function NewJobWorkspace() {
  const [model, setModel] = useState(() => newApi().ctiModel());
  const [draft, setDraft] = useState(() => model.values);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const form = newApi().ctiFormular(draft);

  useEffect(() => subscribeDataChanged(() => setModel(newApi().ctiModel())), []);

  const change = (field, value) => {
    const next = { ...draft, [field]: value };
    newApi().synchronizuj(next);
    setDraft(next);
    setErrors((current) => {
      if (!current[field]) return current;
      const updated = { ...current };
      delete updated[field];
      return updated;
    });
  };

  const createJob = () => {
    if (saving) return;
    setSaving(true);
    const result = newApi().vytvor(draft);
    if (result?.error) {
      setErrors((current) => ({ ...current, [result.error]: result.message }));
      setSaving(false);
      formRef.current?.querySelector(`[data-new-job-field="${result.error}"]`)?.focus();
    } else {
      // Modul naviguje na detail jen pri uspechu; duplicita navigaci nema.
      // Tlacitko nesmi zustat v stavu Creating, ani kdyby jdi nepreslo.
      setSaving(false);
    }
  };

  return (
    <Box ref={formRef} className="work-root new-job-workspace" data-view="nova" data-ui="vision-new-job" data-p="novy-zaznam"
      aria-busy={saving}>
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Work · new job</p>
          <h1 className="work-title">New job</h1>
          <p className="work-intro">Capture the client, the work and the price before it disappears.</p>
        </div>
      </div>

      <Card className="work-card work-card-pad" data-new-job-steps>
        <div className="work-chip-row">
          {/* Aktualni krok nese i slovo step, ne jen barvu (audit 195). */}
          {["What it is", "For how much", "Create"].map((label, index) => (
            <Chip key={label} label={`${index + 1}. ${label}`}
              data-new-job-step={index + 1}
              aria-current={form.step === index + 1 ? "step" : undefined}
              color={form.step >= index + 1 ? "primary" : "default"} />
          ))}
        </div>
        <LinearProgress value={Math.round((form.step / 3) * 100)} variant="determinate"
          aria-label="Job creation progress" aria-valuetext={`Step ${form.step} of 3`}
          sx={{ marginTop: "var(--apa-s2)" }} />
      </Card>

      {model.copiedFrom && (
        <Box className="work-notice" role="status" data-new-job-prefill>
          Copied from {model.copiedFrom}. No deadline came over, everything else did.
        </Box>
      )}

      <div className="work-grid">
        <div className="work-col-8">
          <Card className="work-card work-card-pad" data-new-job-form>
            <h2 className="work-card-title">Job details</h2>
            <div className="work-form-grid">
              {/* Klient a nazev jsou povinna pole modulu (validujNovouZakazku).
                  required je semanticke, overeni porad ridi modul. */}
              <NewField id="nz-klient" legacyId="klient" field="client" label="Client"
                value={draft.client} error={errors.client} helper={form.clientHint}
                onChange={change} list="new-job-clients" autoComplete="off" required />
              {/* Brana role (b97edf7) nasla na novem zaznamu 1x bezRole
                  ze skryteho input.MuiSelect-nativeInput, tedy 4 nalezly za
                  4 kombinace sirka x skin. Nativni select ho nevykresli;
                  jmeno uz dava label i aria-label v NewField inputProps,
                  data-new-job-kind zustava na option beze zmeny poctu. */}
              <NewField id="new-job-type" field="type" label="Kind of work"
                value={draft.type} onChange={change} select
                SelectProps={{ native: true }}
                inputProps={{ "data-new-job-field": "type" }}>
                {model.types.map((type) => <option key={type.key} value={type.key} data-new-job-kind={type.key}>{type.label}</option>)}
              </NewField>
              <NewField id="nz-nazev" legacyId="nazev" field="name" label="What it is"
                value={draft.name} error={errors.name} onChange={change} autoComplete="off" required />
              <NewField id="new-job-next-step" field="nextStep" label="Next step"
                value={draft.nextStep} onChange={change} multiline minRows={2} />
              <NewField id="nz-cena" legacyId="cena" field="price" label="Price, Kč"
                value={draft.price} onChange={change} inputMode="numeric" />
              {/* spinbutton bez hodnot a rozmezi je neuplyny kontrakt (audit 195).
                  Meze cte z modelu, zadne nove data se nevytvari. */}
              <NewField id="new-job-estimate" field="estimate" label="Estimate"
                value={draft.estimate} onChange={change} inputMode="numeric"
                inputProps={{
                  "data-new-job-field": "estimate",
                  role: "spinbutton",
                  "aria-valuemin": model.estimate?.min ?? 0,
                  "aria-valuemax": model.estimate?.max ?? 999,
                  "aria-valuenow": Number(String(draft.estimate).replace(/[^\d]/g, "")) || (model.estimate?.min ?? 0),
                }} />
              <NewField id="new-job-deadline" field="deadline" label="Deadline"
                value={draft.deadline} onChange={change} type="date" />
            </div>
            <datalist id="new-job-clients">
              {model.clients.map((client) => <option key={client.id} value={client.name} />)}
            </datalist>

            <div className="work-chip-row" style={{ marginTop: "var(--apa-s3)" }} data-new-job-work-summary>
              {[`Owner ${form.work.owner}`, form.work.status, `Priority ${form.work.priority}`].map((label) => (
                <Chip key={label} label={label} />
              ))}
            </div>

            <div className="work-actions" style={{ marginTop: "var(--apa-s3)" }}>
              <span className="work-grow">Saved with Create</span>
              {/* Sdilene tlacitko drzi loading jako aria-busy a spinner a ponechava
                  fokus (audit 196 G2). data-akce i text zustavaji. */}
              <UiButton variant="primary" loading={saving} data-akce="zaloz" data-new-job-create
                sx={{ minHeight: "var(--apa-touch)" }} onClick={createJob}>
                {saving ? "Creating" : "Create job"}
              </UiButton>
            </div>
          </Card>
        </div>

        <div className="work-col-4">
          <div className="work-rail">
            <Card className="work-card work-card-pad" data-new-job-context="prices">
              <h2 className="work-card-title">Price list</h2>
              {model.priceList.length ? model.priceList.map((item) => (
                <div className="work-row" key={item.key}>
                  <span className="work-row-main">{item.label}</span><strong>{money(item.amount)}</strong>
                </div>
              )) : <p className="work-empty-copy">Set your prices in Settings.</p>}
            </Card>
            <Card className="work-card work-card-pad" data-new-job-context="bench">
              <h2 className="work-card-title">On the bench</h2>
              <div className="work-row"><span className="work-row-main">Live jobs</span><strong>{count(model.bench.count)}</strong></div>
              <div className="work-row"><span className="work-row-main">Agreed</span><strong>{money(model.bench.agreed)}</strong></div>
              <div className="work-row"><span className="work-row-main">Next deadline</span><strong>{model.bench.nextDeadline}</strong></div>
            </Card>
          </div>
        </div>
      </div>
    </Box>
  );
}
