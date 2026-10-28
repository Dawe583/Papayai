import { useEffect, useRef, useState } from "react";
import {
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Chip,
  FormControlLabel,
  Grid,
  Menu,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import MiniStatisticsCard from "examples/Cards/StatisticsCards/MiniStatisticsCard";
import TimelineItem from "examples/Timeline/TimelineItem";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import VuiProgress from "components/VuiProgress";
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";
import linearGradient from "assets/theme/functions/linearGradient";
import { IoCalendar, IoDocumentText, IoStatsChart, IoWallet } from "react-icons/io5";
import { subscribeDataChanged } from "./data-events.js";
const dialogPaperSx = {
  background: linearGradient(colors.gradients.cardDark.main, colors.gradients.cardDark.state, colors.gradients.cardDark.deg),
  backgroundColor: colors.grey[900],
  border: `1px solid ${colors.grey[700]}`,
  borderRadius: "20px",
  color: "white",
};
const ownerToggleStyle = {
  color: "#ffffff",
  borderColor: colors.grey[700],
  "&:hover": { backgroundColor: "rgba(255,255,255,0.08)" },
  "&.Mui-selected": { color: "#ffffff", backgroundColor: "#0066cc" },
  "&.Mui-selected:hover": { backgroundColor: "#0066cc" },
};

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
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

function Metric({ title, value, icon }) {
  return (
    <Grid
      item
      xs={6}
      xl={3}
      sx={{ "@media (max-width: 389.98px)": { flexBasis: "100%", maxWidth: "100%", width: "100%" } }}
    >
      <MiniStatisticsCard
        title={{ text: title, fontWeight: "regular" }}
        count={value}
        percentage={{ color: "text", text: "" }}
        icon={{ color: "info", component: icon }}
      />
    </Grid>
  );
}

function Field({ id, label, value, field, type = "text", inputMode, multiline, rows, maxLength, onChange, onSave }) {
  return (
    <VuiBox mb={2} minWidth={0}>
      <VuiTypography component="label" htmlFor={`job-${id || field}`} variant="button" color="text" display="block" mb={0.75}>
        {label}
      </VuiTypography>
      <VuiInput
        id={`job-${id || field}`}
        type={type}
        inputMode={inputMode}
        value={value}
        multiline={multiline}
        minRows={rows}
        maxRows={multiline ? 5 : undefined}
        fullWidth
        inputProps={{ "aria-label": label, "data-job-field": field, maxLength }}
        onChange={(event) => onChange(field, event.target.value)}
        onBlur={() => onSave(field)}
      />
      {field === "nextStep" && (
        <VuiTypography variant="caption" color="text" display="block" textAlign="right" mt={0.5}>
          {value.length}/140
        </VuiTypography>
      )}
    </VuiBox>
  );
}

function DetailCard({ title, children, ...props }) {
  return (
    <Card {...props} sx={{ minWidth: 0, height: "100%", ...props.sx }}>
      <VuiTypography variant="lg" color="white" fontWeight="bold" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

function StatusChip({ label, kind }) {
  const background = kind === "danger" ? "#7f1d1d" : kind === "warning" ? "#744210" : colors.grey[700];
  return <Chip size="small" label={label} sx={{ color: "#ffffff", backgroundColor: background }} />;
}

function PaceCard({ pace }) {
  return (
    <DetailCard title="Delivery pace" data-job-pace>
      {pace.stav === "hotovo" ? (
        <VuiTypography variant="button" color="text">{pace.typicky}</VuiTypography>
      ) : pace.stav === "vzorek" ? (
        <VuiBox>
          <VuiTypography variant="button" color="text" display="block">{pace.typicky}</VuiTypography>
          <VuiTypography variant="caption" color="text" display="block" mt={1}>{pace.vzorek}</VuiTypography>
        </VuiBox>
      ) : (
        <VuiBox>
          <VuiBox display="flex" justifyContent="space-between" gap={2} py={1} borderBottom={`1px solid ${colors.grey[700]}`}>
            <VuiTypography variant="button" color="text">Typically left</VuiTypography>
            <VuiTypography variant="button" color="white">{pace.typicky}</VuiTypography>
          </VuiBox>
          <VuiBox display="flex" justifyContent="space-between" gap={2} py={1} borderBottom={`1px solid ${colors.grey[700]}`}>
            <VuiTypography variant="button" color="text">Lands about</VuiTypography>
            <VuiTypography variant="button" color="white">{pace.pristani}</VuiTypography>
          </VuiBox>
          <VuiBox display="flex" justifyContent="space-between" gap={2} py={1}>
            <VuiTypography variant="button" color="text">Against deadline</VuiTypography>
            <VuiTypography variant="button" color={pace.pozde ? "error" : "white"}>{pace.lhuta}</VuiTypography>
          </VuiBox>
        </VuiBox>
      )}
    </DetailCard>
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
    const refreshRoute = () => refresh();
    const unsubscribe = subscribeDataChanged(refreshRoute);
    window.addEventListener("hashchange", refreshRoute);
    window.addEventListener("popstate", refreshRoute);
    return () => {
      unsubscribe();
      window.removeEventListener("hashchange", refreshRoute);
      window.removeEventListener("popstate", refreshRoute);
    };
  }, []);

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

  function changeDraft(field, value) {
    setState((current) => ({ ...current, draft: { ...current.draft, [field]: value } }));
  }

  function saveField(field) {
    const names = { name: "nazev", nextStep: "krok", price: "cena", deadline: "termin", estimate: "odhad" };
    api().ulozPole(names[field], draft[field]);
  }

  function openDelete() {
    setDeleteOpen(true);
  }

  function confirmDelete() {
    setDeleteOpen(false);
    api().smazPoPotvrzeni();
  }

  if (!model) {
    return (
      <VuiBox className="vision-react-surface job-detail-workspace" data-ui="vision-job-detail" minWidth={0}>
        <Card data-job-missing>
          <VuiTypography variant="h5" color="white" fontWeight="bold" mb={1}>No such job</VuiTypography>
          <VuiTypography variant="button" color="text" display="block" mb={2}>
            It may have been deleted. Return to Jobs and choose another one.
          </VuiTypography>
          <VuiButton onClick={() => window.Etalon.app.zpet()} variant="text" color="white" data-job-back>
            Back to Jobs
          </VuiButton>
        </Card>
      </VuiBox>
    );
  }

  const client = model.client;
  const checklist = model.checklist;
  const stats = [
    { title: "Job price", value: money(model.price), icon: <IoWallet size="22px" color="white" /> },
    { title: "Paid", value: money(model.paid), icon: <IoDocumentText size="22px" color="white" /> },
    { title: "To invoice", value: money(model.toInvoice), icon: <IoStatsChart size="22px" color="white" /> },
    { title: "Current phase", value: model.phase, icon: <IoCalendar size="22px" color="white" /> },
  ];

  return (
    <VuiBox className="vision-react-surface job-detail-workspace" data-ui="vision-job-detail" data-job-id={model.id} minWidth={0}>
      <VuiBox mb={2}>
        <VuiButton data-job-back onClick={() => window.Etalon.app.zpet()} variant="text" color="white">
          Back to Jobs
        </VuiButton>
      </VuiBox>
      <Card data-job-overview sx={{ mb: 3, minWidth: 0 }}>
        <VuiBox display="flex" justifyContent="space-between" alignItems="flex-start" gap={2} flexWrap="wrap">
          <VuiBox minWidth={0}>
            <VuiTypography variant="caption" color="text">Job {model.code}</VuiTypography>
            <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>
              {model.name}
            </VuiTypography>
            <VuiTypography variant="button" color="text" display="block" mt={0.75}>
              {model.clientName}{model.type ? ` · ${model.type}` : ""}
            </VuiTypography>
          </VuiBox>
          <VuiBox display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <StatusChip label={model.status} kind={model.status === "Blocked" ? "danger" : "normal"} />
            <VuiButton data-job-change-phase onClick={(event) => setPhaseAnchor(event.currentTarget)} variant="outlined" color="white">
              {model.phase}
            </VuiButton>
          </VuiBox>
        </VuiBox>
        <VuiBox mt={3}>
          <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
            <VuiTypography variant="caption" color="text">Phase progress</VuiTypography>
            <VuiTypography variant="caption" color="text">{model.phaseIndex + 1} of {model.phases.length}</VuiTypography>
          </VuiBox>
          <VuiProgress value={model.progress} color="info" label={false} sx={{ background: colors.grey[700] }} />
        </VuiBox>
      </Card>

      <VuiBox mb={3}>
        <Grid container spacing={3}>
          {stats.map((metric) => <Metric key={metric.title} {...metric} />)}
        </Grid>
      </VuiBox>

      <Grid container spacing={3} alignItems="stretch">
        <Grid item xs={12} lg={8} sx={{ minWidth: 0 }}>
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <DetailCard title="Work details" data-job-fields>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Field
                    id="name"
                    field="name"
                    label="Job name"
                    value={draft.name}
                    maxLength={120}
                    onChange={changeDraft}
                    onSave={saveField}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Field
                    id="next-step"
                    field="nextStep"
                    label="Next step"
                    value={draft.nextStep}
                    multiline
                    rows={2}
                    maxLength={140}
                    onChange={changeDraft}
                    onSave={saveField}
                  />
                </Grid>
              </Grid>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap">
                <VuiTypography variant="caption" color="text">
                  Changes save when a field loses focus.
                </VuiTypography>
                <VuiButton
                  data-job-checklist
                  variant="text"
                  color="white"
                  onClick={() => setChecklistOpen(true)}
                >
                  {checklist ? `Checklist ${checklist.complete} of ${checklist.items.length}` : "No checklist"}
                </VuiButton>
              </VuiBox>
            </DetailCard>

            <DetailCard title="Work summary" data-job-work-summary>
              <VuiBox display="flex" flexWrap="wrap" gap={1} mb={2}>
                <StatusChip label={`Owner ${model.ownerName}`} />
                <StatusChip label={model.status} kind={model.status === "Blocked" ? "danger" : "normal"} />
                <StatusChip label={`Priority ${model.priority}`} kind={model.priority === "High" ? "danger" : model.priority === "Soon" ? "warning" : "normal"} />
                <StatusChip label={model.deadline ? `${model.deadlineLabel}, ${model.relativeDeadline}` : "No deadline"} />
                <StatusChip label={`Client ${model.clientName}`} />
              </VuiBox>
              <VuiTypography variant="button" color="text" display="block" mb={1}>
                Blockers
              </VuiTypography>
              <VuiBox display="flex" flexWrap="wrap" gap={1}>
                {model.blockers.length ? model.blockers.map((blocker) => (
                  <StatusChip key={blocker} label={blocker} kind="warning" />
                )) : <StatusChip label="No blockers" />}
              </VuiBox>
              <VuiBox display="flex" flexWrap="wrap" gap={1} mt={3}>
                <VuiButton component="a" href="#zakazky" data-go="zakazky" variant="text" color="white">All jobs</VuiButton>
                <VuiButton component="a" href="#sliby" data-go="sliby" variant="text" color="white">Promises</VuiButton>
                <VuiButton component="a" href="#kalendar" data-go="kalendar" variant="text" color="white">Calendar</VuiButton>
              </VuiBox>
            </DetailCard>

            <DetailCard title="Phase history" data-job-history>
              {model.history.length ? model.history.map((item, index) => (
                <VuiBox key={`${item.date}-${item.phase}-${index}`} component="div" data-job-history-row={index}>
                  <TimelineItem
                    icon={<IoStatsChart size="16px" color={colors.info.main} />}
                    title={item.phase}
                    dateTime={`${item.date}, ${item.duration}`}
                    lastItem={index === model.history.length - 1}
                  />
                </VuiBox>
              )) : (
                <VuiTypography variant="caption" color="text">
                  No phase changes are recorded yet.
                </VuiTypography>
              )}
            </DetailCard>
          </VuiBox>
        </Grid>

        <Grid item xs={12} lg={4} sx={{ minWidth: 0 }}>
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <DetailCard title="Financials" data-job-financials>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Field
                    id="price"
                    field="price"
                    label="Price, Kč"
                    value={draft.price}
                    inputMode="numeric"
                    onChange={changeDraft}
                    onSave={saveField}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Field
                    id="estimate"
                    field="estimate"
                    label="Estimate"
                    value={draft.estimate}
                    inputMode="numeric"
                    onChange={changeDraft}
                    onSave={saveField}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Field
                    id="deadline"
                    field="deadline"
                    label="Deadline"
                    value={draft.deadline}
                    type="date"
                    onChange={changeDraft}
                    onSave={saveField}
                  />
                </Grid>
              </Grid>
              <VuiBox display="flex" justifyContent="space-between" gap={2} py={1} borderTop={`1px solid ${colors.grey[700]}`}>
                <VuiTypography variant="button" color="text">Paid</VuiTypography>
                <VuiTypography variant="button" color="white" data-job-paid>{money(model.paid)}</VuiTypography>
              </VuiBox>
              <VuiBox display="flex" justifyContent="space-between" gap={2} py={1}>
                <VuiTypography variant="button" color="text">Remaining to invoice</VuiTypography>
                <VuiTypography variant="button" color="white">{money(model.toInvoice)}</VuiTypography>
              </VuiBox>
            </DetailCard>

            <DetailCard title="Owner" data-job-owner-card>
              <ToggleButtonGroup
                exclusive
                value={model.ownerId}
                aria-label="Assign job owner"
                onChange={(_, value) => {
                  if (value === null) return;
                  api().nastavVlastnika(value);
                  refresh();
                }}
              >
                <ToggleButton value="" data-job-owner="anyone" aria-label="Assign to anyone" sx={ownerToggleStyle}>
                  Anyone
                </ToggleButton>
                {model.owners.map((owner) => (
                  <ToggleButton key={owner.id} value={owner.id} data-job-owner={owner.id} aria-label={`Assign to ${owner.jmeno}`} sx={ownerToggleStyle}>
                    {owner.jmeno}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              {!model.owners.length && (
                <VuiTypography variant="caption" color="text" display="block" mt={1}>
                  No team members are configured.
                </VuiTypography>
              )}
            </DetailCard>

            <DetailCard title="Client" data-job-client>
              {client ? (
                <>
                  <VuiBox component="a" href={`#klient:${client.id}`} data-go="klient" data-id={client.id} sx={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "white", textDecoration: "none" }}>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">{client.jmeno}</VuiTypography>
                  </VuiBox>
                  <VuiBox display="flex" justifyContent="space-between" gap={2} py={1} borderTop={`1px solid ${colors.grey[700]}`} mt={1}>
                    <VuiTypography variant="button" color="text">Spent</VuiTypography>
                    <VuiTypography variant="button" color="white">{money(client.utratil)}</VuiTypography>
                  </VuiBox>
                  <VuiBox display="flex" justifyContent="space-between" gap={2} py={1}>
                    <VuiTypography variant="button" color="text">Jobs</VuiTypography>
                    <VuiTypography variant="button" color="white">{window.Etalon.data.cislo(client.zakazek)}</VuiTypography>
                  </VuiBox>
                  <VuiTypography variant="caption" color="text" display="block" mt={1}>
                    {client.kontakt}
                  </VuiTypography>
                </>
              ) : (
                <VuiTypography variant="caption" color="text">No client is linked to this job.</VuiTypography>
              )}
            </DetailCard>

            <PaceCard pace={model.pace} />

            <DetailCard title="Actions" data-job-actions>
              <VuiBox display="flex" flexDirection="column" gap={1}>
                <VuiButton data-job-invoice onClick={() => api().fakturovat()} variant="gradient" color="info" fullWidth>
                  Invoice
                </VuiButton>
                <VuiButton data-job-repeat onClick={() => api().opakuj()} variant="text" color="white" fullWidth>
                  Repeat as a new job
                </VuiButton>
                <VuiButton data-job-delete onClick={openDelete} variant="outlined" color="error" fullWidth>
                  Delete job
                </VuiButton>
              </VuiBox>
            </DetailCard>
          </VuiBox>
        </Grid>
      </Grid>

      <Menu anchorEl={phaseAnchor} open={Boolean(phaseAnchor)} onClose={() => setPhaseAnchor(null)}>
        {model.phases.map((phase) => (
          <MenuItem
            key={phase.index}
            data-job-phase-choice={phase.index}
            selected={phase.index === model.phaseIndex}
            onClick={() => {
              setPhaseAnchor(null);
              api().nastavFazi(phase.index);
              refresh();
            }}
          >
            {phase.name}
          </MenuItem>
        ))}
      </Menu>

      <Dialog
        data-job-checklist-dialog
        open={checklistOpen}
        onClose={() => setChecklistOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="job-checklist-title"
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogTitle id="job-checklist-title">
          <VuiTypography variant="lg" color="white" fontWeight="bold">
            {checklist?.name || "Checklist"}
          </VuiTypography>
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: colors.grey[700] }}>
          {checklist?.items.length ? checklist.items.map((item) => (
            <FormControlLabel
              key={item.index}
              data-job-checklist-row={item.index}
              sx={{ display: "flex", py: 0.75, color: "white", "& .MuiFormControlLabel-label": { color: "white" } }}
              control={(
                <Checkbox
                  checked={item.done}
                  inputProps={{ "aria-label": item.text, "data-checklist-item": item.index }}
                  onChange={() => {
                    api().prepniPolozkuChecklistu(item.index);
                    refresh();
                  }}
                />
              )}
              label={item.text}
            />
          )) : (
            <VuiTypography variant="button" color="text">
              Nothing to tick for this kind of work.
            </VuiTypography>
          )}
        </DialogContent>
        <DialogActions>
          <VuiButton onClick={() => setChecklistOpen(false)} variant="text" color="white">Done</VuiButton>
        </DialogActions>
      </Dialog>

      <Dialog
        data-job-delete-dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="job-delete-title"
        // MUI 5.18 vnucuje role="presentation" a aria-modal nepřidává,
        // dokud dialog není skutečně modální (keepMounted přepínač výš).
        // Otevřený dialog ale modální je: má závěs na celou obrazovku a
        // zavírá se jen Cancel nebo Escape. Bez týhle dvojice říká odečítač
        // "prezentace", Apple, modality: "Always give people an obvious
        // way to dismiss a modal view", a první podmínkou je vědět, že
        // modální okno vůbec je.
        role="dialog"
        aria-modal="true"
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogTitle id="job-delete-title">
          <VuiTypography variant="lg" color="white" fontWeight="bold">Delete job</VuiTypography>
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: colors.grey[700] }}>
          <VuiTypography variant="button" color="text">
            The job and its unpaid invoices will be deleted. Paid payments stay in Cash. Undo is available from Jobs for a short time.
          </VuiTypography>
        </DialogContent>
        <DialogActions>
          <VuiButton onClick={() => setDeleteOpen(false)} variant="text" color="white">Cancel</VuiButton>
          <VuiButton
            ref={deleteConfirm}
            data-job-delete-confirm
            className="q-btn drzeni"
            variant="outlined"
            color="error"
            onClick={() => {
              if (typeof window.Etalon?.pohyb?.drzeni !== "function") confirmDelete();
            }}
            sx={{
              position: "relative",
              overflow: "hidden",
              color: "#ffffff",
              borderColor: colors.error?.main || "#7f1d1d",
              "& > span:not(.q-btn-drzeni-plneni)": { position: "relative", zIndex: 1 },
            }}
          >
            <span
              aria-hidden="true"
              className="q-btn-drzeni-plneni"
              style={{
                position: "absolute",
                inset: 0,
                zIndex: 0,
                transform: "scaleX(0)",
                transformOrigin: "left",
                backgroundColor: "rgba(255,255,255,0.12)",
              }}
            />
            <span>Hold to delete</span>
          </VuiButton>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
