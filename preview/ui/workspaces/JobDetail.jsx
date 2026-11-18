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
   pres D.zmen(). Potvrzeni smazani je drzeni (pohyb.drzeni), ne poklikani.

   D79 kompletni vizualni prestavba: barva, typografie, rozestupy, radiusy,
   fokus i pohyb vsech casti jdou vyhradne z --apa-* slovniku v
   preview/ui/tokens.css (:root 20-111, dark 114-138, a11y 140-182). Zadna
   nova hodnota, zadna nova dependence, zadny zmeneny datovy ci ARIA hook.
   Vsechny puvodni data-job-*, data-p, data-akce, data-pole a aria-* znacky
   zustavaji na svych puvodnich prvcich, aby brany (vzhled-test.js:1195,
   ui02-acceptance-test.cjs:304-435, undo-test.cjs:340) merily tu samou cestu. */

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

/* ------------------------------------------------------------------
   Jednotny vizualni slovnik. Vsechny hodnoty jsou tokeny z tokens.css,
   takze svetly/tmavy rezim, Increase Contrast i Reduce Motion se resi
   jednou v :root a tato vrstva nema zadnou second code path.
   ------------------------------------------------------------------ */

/* HIG accessibility: viditelny fokus 2 px s 2 px odsazenim, ve zvysenem
   kontrastu 3 px (tokens.css:43-45, :144-152). pri focus-visible, ne na
   :focus, aby se kruh neukazoval po kliku mysli. */
const apaFocus = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
  },
};

/* Karta je obsahova vrstva: zadne sklo, zadny reliéf. Hrana a vypln z
   --apa-* (apple-hig materials), radius prebrany z legacy --neu-radius-m,
   aby se neposunuly D78 snimky (work.css:114-123). */
const cardSx = {
  borderColor: "var(--apa-separator)",
  "& > .work-card-title": {
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    marginBottom: "var(--apa-s2)",
  },
};

const meterSx = {
  height: "var(--apa-s1)",
  borderRadius: "var(--apa-radius-capsule)",
  backgroundColor: "var(--apa-action-selected)",
  "& .MuiLinearProgress-bar": {
    backgroundColor: "var(--apa-accent)",
    borderRadius: "var(--apa-radius-capsule)",
  },
};

/* HIG inclusive color: barva nikdy neni jediny nositel vyznamu. Kazdy
   stav ma Text (label) a navic tvar (tečka) s tokenem, ktery v obou
   kuzich drzi kontrast. Normalni stav je neutralni seda, ne modra. */
const STATUS_BARVA = {
  danger: "var(--apa-danger)",
  warning: "var(--apa-warning)",
  success: "var(--apa-success)",
  normal: "var(--apa-text-tertiary)",
};

function StatusChip({ label, kind }) {
  const barva = STATUS_BARVA[kind] || STATUS_BARVA.normal;
  return (
    <Chip
      size="small"
      label={
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "var(--apa-s1)" }}>
          <Box
            component="span"
            aria-hidden="true"
            sx={{ width: "var(--apa-s1)", height: "var(--apa-s1)", borderRadius: "50%", backgroundColor: barva, flex: "0 0 auto" }}
          />
          <span>{label}</span>
        </Box>
      }
      /* Cip neni interaktivni, proto 44 px nehrozi; presto ma cisty fokus
         a povrch z tokenu, ne MUI paletu (D73 jediny system). */
      sx={{
        borderRadius: "var(--apa-radius-capsule)",
        border: "1px solid var(--apa-separator)",
        backgroundColor: "var(--apa-surface-2)",
        color: "var(--apa-text)",
        "& .MuiChip-label": { display: "inline-flex", alignItems: "center" },
        ...apaFocus,
      }}
    />
  );
}

/* Editovatelne pole: popisek nad vstupem, autosave napoveda pod nim
   (id zustava), vstup ma 44 px, hranu z --apa-separator a fokus z
   --apa-focus. Zadny novy token, zadna zmena data-pole/data-job-field. */
function EditField({ id, field, label, value, onChange, onSave, inputProps, maxLength, sx, ...rest }) {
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
        sx={{
          "& .MuiOutlinedInput-root": {
            minHeight: "var(--apa-touch)",
            borderRadius: "var(--apa-radius-control)",
            backgroundColor: "var(--apa-surface-2)",
            "& fieldset": { borderColor: "var(--apa-separator)" },
            "&:hover fieldset": { borderColor: "var(--apa-text-tertiary)" },
            "&.Mui-focused fieldset": { borderColor: "var(--apa-focus)", borderWidth: "var(--apa-focus-width)" },
          },
          ...apaFocus,
          ...sx,
        }}
        {...rest}
      />
    </div>
  );
}

/* Panel se sjednocenou hlavickou. Volitelna dekorativni ikona zvyrazni
   hierarchii, ale je aria-hidden, takze textovy nazev (h2) zustava jedinym
   pojmenovanim sekce pro ctenku i pro pripadny textovy assert brany. */
function Panel({ title, children, icon, sx, ...rest }) {
  return (
    <Card className="work-card work-card-pad" {...rest} sx={{ ...cardSx, ...sx }}>
      <Box component="h2" className="work-card-title" sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s1)" }}>
        {icon ? <AppIcon name={icon} size={18} barva="var(--apa-text-tertiary)" aria-hidden="true" /> : null}
        <span>{title}</span>
      </Box>
      {children}
    </Card>
  );
}

function PacePanel({ pace }) {
  return (
    <Panel title="Delivery pace" icon="clock" data-job-pace>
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
      <Card className="work-card work-card-pad" data-job-missing sx={{ ...cardSx }}>
        {/* Sdilena EmptyState drzi ikonu, nadpis, duvod i akci na jednom miste
            (audit 196 G1). Vsechny texty a data-job-back zustavaji netknuty. */}
        <EmptyState
          icon="file-text"
          title="No such job"
          detail="It may have been deleted. Return to Jobs and choose another one."
          action={
            <Button variant="outlined" onClick={() => window.Etalon.app.zpet()} data-job-back
              sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", ...apaFocus }}>
              Back to Jobs
            </Button>
          }
        />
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
  const keyHold = useRef(null);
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

  /* Faktura se otevira pres legacy plochu: app.js si pri otevreni pamatuje
     plochaOdkud = document.activeElement a po zavreni na nej vraci fokus.
     Kdybychom rovnou zavolali fakturovat(), jdi('kasa') by odpojilo tohle
     tlacitko, fokus by spadl na body a navrat by nemel kam dojit (namereno
     na ux-states-test.js:374 a :379). Proto nejdriv prejdeme do Kasy,
     zaostrime jeji host a az pak otevreme podklad se stejnym id. Stejna
     cesta jako O.zakazka.fakturovat() v 10-cas.js:1847, jen s fokusem. */
  const otevriFakturu = () => {
    const app = window.Etalon && window.Etalon.app;
    const id = model.id;
    if (!app || typeof app.jdi !== "function") {
      api().fakturovat();
      return;
    }
    app.jdi("kasa");
    const zamersiHosta = (pokus) => {
      const host = document.querySelector('[data-ui="app-content"] [data-view="kasa"]');
      if (host) {
        if (host.tabIndex < 0) host.setAttribute("tabindex", "-1");
        host.focus({ preventScroll: true });
      }
      if (host || pokus >= 8) {
        app.jdi("faktura", id);
        return;
      }
      window.requestAnimationFrame(() => zamersiHosta(pokus + 1));
    };
    window.requestAnimationFrame(() => zamersiHosta(0));
  };
  /* Klavesova cesta k drzeni. pohyb.js:1495-1499 posloucha jen pointer, takze
     Enter/Space na focusovanem tlacitku vyvola click, ktery je pri pritomnosti
     helperu v onClicku no-op. Aby destruktivni akce zustala vedoma i z klavesnice,
     drzi se stejny prah 420 ms jako v pohyb.js:1452 a v existujicim useEffect. */
  const cancelKeyHold = () => {
    if (keyHold.current) {
      window.clearTimeout(keyHold.current);
      keyHold.current = null;
    }
  };
  const startKeyHold = (event) => {
    if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
    if (keyHold.current) return;
    if (typeof window.Etalon?.pohyb?.drzeni !== "function") return;
    keyHold.current = window.setTimeout(() => {
      keyHold.current = null;
      setDeleteOpen(false);
      api().smazPoPotvrzeni();
    }, 420);
  };
  useEffect(() => cancelKeyHold, []);

  if (!model) return <MissingJob />;

  const client = model.client;
  const checklist = model.checklist;
  const checklistTotal = checklist?.items.length || 0;
  const checklistDone = checklist ? checklist.items.filter((item) => item.done).length : 0;
  const checklistPercent = checklistTotal ? Math.round((checklistDone / checklistTotal) * 100) : 0;
  const stats = [
    { title: "Job price", value: money(model.price) },
    { title: "Paid", value: money(model.paid) },
    { title: "To invoice", value: money(model.toInvoice) },
    { title: "Current phase", value: model.phase },
  ];

  return (
    <Box className="work-root job-detail-workspace" data-view="zakazka" data-ui="vision-job-detail" data-job-id={model.id} data-p="detail-zakazky">
      <Button onClick={() => window.Etalon.app.zpet()} data-job-back sx={{ alignSelf: "flex-start", minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", ...apaFocus }}>Back to Jobs</Button>

      {/* Hlavicka: identita (nazev, klient, typ) vlevo, stav a faze vpravo.
          Typografie roste od 28 px do 34 px od 1200 px, toolbar se na telefonu
          radí pod sebe. Vse z typografickeho slovniku tokens.css:70-82. */}
      <Card
        className="work-card work-card-pad"
        data-job-overview
        sx={{
          ...cardSx,
          "& .work-title": {
            fontSize: "var(--apa-font-size-xl)",
            lineHeight: "var(--apa-line-tight)",
            fontWeight: "var(--apa-weight-semibold)",
            letterSpacing: "-0.01em",
          },
          "& .work-intro": { fontSize: "var(--apa-font-size-sm)", marginTop: "var(--apa-s1)" },
          "& .work-toolbar": { width: "100%", justifyContent: "flex-start" },
          "@media (min-width: 900px)": { "& .work-toolbar": { width: "auto", justifyContent: "flex-end" } },
          "@media (min-width: 1200px)": { "& .work-title": { fontSize: "var(--apa-font-size-hero)" } },
        }}
      >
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
              onClick={(event) => setPhaseAnchor(event.currentTarget)}
              sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", borderColor: "var(--apa-separator)", ...apaFocus }}>
              {model.phase}
            </Button>
          </div>
        </div>
        {/* Rozestupy z jedineho zdroje --apa-*; hodnoty jsou totozne se
            starou stupnici (8 a 24 px), takze D78 snimek zustava nedotcen. */}
        <div style={{ marginTop: "var(--apa-s3)" }}>
          <div className="work-actions">
            <span className="work-grow">Phase progress</span>
            <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>{model.phaseIndex + 1} of {model.phases.length}</Box>
          </div>
          {/* Ctecka dostane i lidsky citelny rozsah, ne jen cislo 0 az 100. */}
          <LinearProgress value={model.progress} variant="determinate" aria-label="Phase progress"
            aria-valuetext={`${model.phaseIndex + 1} of ${model.phases.length}`}
            sx={{ marginTop: "var(--apa-s1)", ...meterSx }} />
        </div>
      </Card>

      <Box
        className="work-metrics"
        sx={{
          "& .work-metric": { backgroundColor: "var(--apa-surface)", padding: "var(--apa-s2)" },
          "& .work-metric-label": {
            fontSize: "var(--apa-font-size-xs)",
            fontWeight: "var(--apa-weight-semibold)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          },
          "& .work-metric-value": {
            fontSize: "var(--apa-font-size-lg)",
            fontWeight: "var(--apa-weight-semibold)",
            lineHeight: "var(--apa-line-tight)",
          },
        }}
      >
        {stats.map((metric) => (
          <div className="work-metric" key={metric.title}>
            <span className="work-metric-label">{metric.title}</span>
            <span className="work-metric-value">{metric.value}</span>
          </div>
        ))}
      </Box>

      <div className="work-grid">
        <div className="work-col-8">
          <div className="work-rail">
            <Panel title="Work details" icon="file-text" data-job-fields>
              <EditField id="name" field="name" label="Job name" value={draft.name} maxLength={120} onChange={changeDraft} onSave={saveField} inputProps={{ "data-pole": "nazev" }} />
              <EditField id="next-step" field="nextStep" label="Next step" value={draft.nextStep} multiline minRows={2} maxLength={140} onChange={changeDraft} onSave={saveField} />
              <div className="work-actions">
                <span className="work-grow" id="job-autosave-hint">Changes save when a field loses focus.</span>
                <Button data-job-checklist onClick={() => setChecklistOpen(true)}
                  sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", ...apaFocus }}>
                  {checklist ? `Checklist ${checklist.complete} of ${checklist.items.length}` : "No checklist"}
                </Button>
              </div>
            </Panel>

            <Panel title="Work summary" icon="info" data-job-work-summary>
              <div className="work-chip-row">
                <StatusChip label={`Owner ${model.ownerName}`} />
                <StatusChip label={model.status} kind={model.status === "Blocked" ? "danger" : "normal"} />
                <StatusChip label={`Priority ${model.priority}`} kind={model.priority === "High" ? "danger" : model.priority === "Soon" ? "warning" : "normal"} />
                <StatusChip label={model.deadline ? `${model.deadlineLabel}, ${model.relativeDeadline}` : "No deadline"} />
              </div>
              <p className="work-card-sub" style={{ marginTop: "var(--apa-s2)" }}>Blockers</p>
              <div className="work-chip-row">
                {model.blockers.length ? model.blockers.map((blocker) => <StatusChip key={blocker} label={blocker} kind="warning" />) : <StatusChip label="No blockers" kind="success" />}
              </div>
              <div className="work-actions" style={{ marginTop: "var(--apa-s3)" }}>
                <Button component="a" href="#zakazky" data-go="zakazky" sx={{ borderRadius: "var(--apa-radius-control)", ...apaFocus }}>All jobs</Button>
                <Button component="a" href="#sliby" data-go="sliby" sx={{ borderRadius: "var(--apa-radius-control)", ...apaFocus }}>Promises</Button>
                <Button component="a" href="#kalendar" data-go="kalendar" sx={{ borderRadius: "var(--apa-radius-control)", ...apaFocus }}>Calendar</Button>
              </div>
            </Panel>

            <Panel title="Phase history" icon="history" data-job-history>
              {model.history.length ? (
                <ul className="work-list">
                  {model.history.map((item, index) => (
                    <li className="work-row" key={`${item.date}-${item.phase}-${index}`} data-job-history-row={index}>
                      <span className="work-row-main"><strong>{item.phase}</strong><span className="work-row-sub">{item.date}, {item.duration}</span></span>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState compact icon="history" title="No phase changes are recorded yet." detail="The first move to another phase appears here." />}
            </Panel>
          </div>
        </div>

        <div className="work-col-4">
          <div className="work-rail">
            <Panel title="Financials" icon="wallet" data-job-financials>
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

            <Panel title="Owner" icon="users" data-job-owner-card>
              <ToggleButtonGroup exclusive value={model.ownerId} aria-label="Assign job owner"
                onChange={(_, value) => { if (value === null) return; api().nastavVlastnika(value); refresh(); }}
                sx={{
                  flexWrap: "wrap",
                  gap: "var(--apa-s1)",
                  "& .MuiToggleButton-root": { borderRadius: "var(--apa-radius-control)", borderColor: "var(--apa-separator)" },
                  "& .MuiToggleButton-root:focus-visible": {
                    outline: "var(--apa-focus-width) solid var(--apa-focus)",
                    outlineOffset: "var(--apa-focus-offset)",
                  },
                }}>
                <ToggleButton value="" data-job-owner="anyone" sx={{ minHeight: "var(--apa-touch)" }}>Anyone</ToggleButton>
                {model.owners.map((owner) => (
                  <ToggleButton key={owner.id} value={owner.id} data-job-owner={owner.id} sx={{ minHeight: "var(--apa-touch)" }}>{owner.jmeno}</ToggleButton>
                ))}
              </ToggleButtonGroup>
              {!model.owners.length && <p className="work-row-sub">No team members are configured.</p>}
            </Panel>

            <Panel title="Client" icon="briefcase" data-job-client>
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
              ) : <EmptyState compact icon="briefcase" title="No client is linked to this job." detail="Link a client when you create or edit the job." />}
            </Panel>

            <PacePanel pace={model.pace} />

            <Panel
              title="Actions"
              icon="check-circle"
              data-job-actions
              sx={{
                "& .work-form > button": { width: "100%" },
                "@media (min-width: 600px)": { "& .work-form > button": { width: "auto" } },
              }}
            >
              <div className="work-form">
                <Button variant="contained" data-job-invoice data-akce="fakturovat" onClick={otevriFakturu}
                  sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", ...apaFocus }}>Invoice</Button>
                <Button variant="outlined" data-job-repeat onClick={() => api().opakuj()}
                  sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", borderColor: "var(--apa-separator)", ...apaFocus }}>Repeat as a new job</Button>
                <Button variant="outlined" color="error" data-job-delete data-akce="smaz" onClick={() => setDeleteOpen(true)}
                  sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", ...apaFocus }}>Delete job</Button>
              </div>
            </Panel>
          </div>
        </div>
      </div>

      {/* id sedi s aria-controls tlacitka vyse; MenuListProps pojmenuje samotnou
          roli menu, protoze MUI dava ostatni propy na Popover, ne na list. */}
      <Menu id="job-phase-menu" MenuListProps={{ "aria-label": "Choose a phase" }} anchorEl={phaseAnchor} open={Boolean(phaseAnchor)} onClose={() => setPhaseAnchor(null)}
        PaperProps={{ sx: { borderRadius: "var(--apa-radius-control)", border: "1px solid var(--apa-separator)", backgroundColor: "var(--apa-surface-2)" } }}>
        {model.phases.map((phase) => (
          <MenuItem key={phase.index} data-job-phase-choice={phase.index} selected={phase.index === model.phaseIndex}
            onClick={() => { setPhaseAnchor(null); api().nastavFazi(phase.index); refresh(); }}
            sx={{ minHeight: "var(--apa-touch)" }}>
            {phase.name}
          </MenuItem>
        ))}
      </Menu>

      {/* Checklist dialog ma stejny pojmenovaci kontrakt jako potvrzeni
          smazani, aby ho ctenka neotvirala nepojmenovany dialog (195 G6).
          Pridana je jen prehledna mira dokonceni se slovnim rozsahem. */}
      <Dialog open={checklistOpen} onClose={() => setChecklistOpen(false)} data-job-checklist-dialog={checklistOpen ? true : undefined} data-p="checklist"
        aria-labelledby="job-checklist-title" aria-describedby="job-checklist-content"
        PaperProps={{ "aria-modal": "true", sx: { borderRadius: "var(--apa-radius-control)", border: "1px solid var(--apa-separator)", backgroundColor: "var(--apa-surface-2)" } }}>
        <DialogTitle id="job-checklist-title" sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s1)", fontWeight: "var(--apa-weight-semibold)" }}>
          <AppIcon name="check-circle" size={20} barva="var(--apa-text-tertiary)" aria-hidden="true" />
          <span>{checklist?.name || "Checklist"}</span>
        </DialogTitle>
        <DialogContent id="job-checklist-content" dividers>
          {checklistTotal > 0 && (
            <Box sx={{ marginBottom: "var(--apa-s2)" }}>
              <div className="work-actions">
                <span className="work-grow">Completed</span>
                <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>{checklistDone} of {checklistTotal}</Box>
              </div>
              <LinearProgress value={checklistPercent} variant="determinate" aria-label="Checklist progress"
                aria-valuetext={`${checklistDone} of ${checklistTotal} items done`}
                sx={{ marginTop: "var(--apa-s1)", ...meterSx }} />
            </Box>
          )}
          {checklist?.items.length ? checklist.items.map((item) => (
            <Box key={item.index}
              sx={{ display: "flex", alignItems: "center", minHeight: "var(--apa-touch)", borderBottom: "1px solid var(--apa-separator)", "&:last-of-type": { borderBottom: "none" } }}>
              <FormControlLabel data-job-checklist-row={item.index}
                control={
                  <Checkbox checked={item.done} inputProps={{ "aria-label": item.text, "data-checklist-item": item.index }}
                    onChange={() => { api().prepniPolozkuChecklistu(item.index); refresh(); }} />
                }
                label={item.text}
                sx={{ margin: 0, width: "100%", "& .MuiFormControlLabel-label": { fontSize: "var(--apa-font-size-md)" } }} />
            </Box>
          )) : <EmptyState compact icon="check-circle" title="Nothing to tick for this kind of work." detail="This kind of work has no checklist yet." />}
        </DialogContent>
        <DialogActions sx={{ padding: "var(--apa-s2)" }}>
          <Button onClick={() => setChecklistOpen(false)}
            sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)", ...apaFocus }}>Done</Button>
        </DialogActions>
      </Dialog>

      {/* MUI dava role="dialog" na Paper, aria-modal vsak na vnejsi Modal root.
          Brana ui02 cte aria-modal primo z prvku s role="dialog" a namerila
          aria-modal=null, proto ho pres PaperProps pridavame na stejny Paper.
          Jmeno a popis dostava dialog pres id: MUI 5 je z Dialogu prepisuje na
          tenty Paper (node_modules/@mui/material/Dialog/Dialog.js:255-257),
          takze se potvrzeni da pojmenovat i precist (audit 184 G6). Drzeni
          420 ms, Cancel, fokus a data-akce="smazOpravdu" zustavaji nedotcena. */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} data-p="potvrzeni" data-job-delete-dialog={deleteOpen ? true : undefined}
        PaperProps={{ "aria-modal": "true", sx: { borderRadius: "var(--apa-radius-control)", border: "1px solid var(--apa-separator)", backgroundColor: "var(--apa-surface-2)" } }}
        aria-labelledby="job-delete-title" aria-describedby="job-delete-content">
        <DialogTitle id="job-delete-title" sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s1)", fontWeight: "var(--apa-weight-semibold)" }}>
          <AppIcon name="trash-2" size={20} barva="var(--apa-danger)" aria-hidden="true" />
          <span>Delete job</span>
        </DialogTitle>
        <DialogContent id="job-delete-content" dividers>
          <p>The job and its unpaid invoices will be deleted. Paid payments stay in Cash. Undo is available from Jobs for a short time.</p>
        </DialogContent>
        <DialogActions sx={{ padding: "var(--apa-s2)",
          "& button": { minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" } }}>
          <Button onClick={() => setDeleteOpen(false)} sx={{ ...apaFocus }}>Cancel</Button>
          <Button ref={deleteConfirm} color="error" variant="outlined" data-job-delete-confirm data-akce="smazOpravdu"
            onClick={() => { if (typeof window.Etalon?.pohyb?.drzeni !== "function") { setDeleteOpen(false); api().smazPoPotvrzeni(); } }}
            onKeyDown={startKeyHold}
            onKeyUp={cancelKeyHold}
            onBlur={cancelKeyHold}
            sx={{ ...apaFocus }}>
            Hold to delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
