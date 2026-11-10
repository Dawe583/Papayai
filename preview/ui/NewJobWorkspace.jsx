import { useEffect, useRef, useState } from "react";
import { Card, Grid } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiProgress from "components/VuiProgress";
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";
import { subscribeDataChanged } from "./data-events.js";
import AppIcon from "./AppIcon.jsx";
import NewJobForm, { SectionCard, WorkSummary } from "./NewJobForm.jsx";

function api() {
  const route = window.Etalon?.obrazovky?.nova;
  if (!route || typeof route.ctiModel !== "function" || typeof route.vytvor !== "function") {
    throw new Error("Papayai New Job data is unavailable");
  }
  return route;
}

function money(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

function ValueRow({ label, value, last = false }) {
  return (
    <VuiBox
      display="flex"
      justifyContent="space-between"
      alignItems="baseline"
      gap={2}
      py={1}
      borderBottom={last ? "none" : `1px solid ${colors.grey[700]}`}
      minWidth={0}
    >
      <VuiTypography variant="button" color="text" sx={{ overflowWrap: "anywhere" }}>
        {label}
      </VuiTypography>
      <VuiTypography variant="button" color="white" textAlign="right" sx={{ flex: "none" }}>
        {value}
      </VuiTypography>
    </VuiBox>
  );
}

function ProgressCard({ step }) {
  const steps = ["What it is", "For how much", "Create"];
  return (
    <Card data-new-job-steps>
      <VuiBox display="flex" justifyContent="space-between" gap={1.5} mb={1.5}>
        {steps.map((label, index) => {
          const number = index + 1;
          const active = step === number;
          const complete = step > number;
          return (
            <VuiBox
              key={label}
              display="flex"
              alignItems="center"
              gap={1}
              minWidth={0}
              data-new-job-step={number}
              sx={{
                "@media (max-width: 419.98px)": {
                  flex: "1 1 0",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 1,
                },
              }}
            >
              <VuiBox
                component="span"
                display="grid"
                flex="none"
                width={28}
                height={28}
                borderRadius="50%"
                alignItems="center"
                justifyContent="center"
                color={active || complete ? "var(--neu-akcent-tuz)" : "var(--neu-ink-2)"}
                sx={{ backgroundColor: active || complete ? "var(--akcent)" : "var(--mat-fill-1)" }}
              >
                {number}
              </VuiBox>
              <VuiTypography
                variant="caption"
                color={active || complete ? "var(--neu-akcent-tuz)" : "var(--neu-ink-2)"}
                sx={{
                  overflowWrap: "anywhere",
                  "@media (max-width: 419.98px)": {
                    width: "100%",
                    textAlign: "center",
                    overflowWrap: "normal",
                  },
                }}
              >
                {label}
              </VuiTypography>
            </VuiBox>
          );
        })}
      </VuiBox>
      <VuiProgress value={Math.round((step / steps.length) * 100)} color="info" label={false} sx={{ background: "var(--mat-fill-1)" }} />
    </Card>
  );
}

function NewJobContext({ model }) {
  return (
    <VuiBox display="flex" flexDirection="column" gap={3}>
      <SectionCard title="Price list" data-new-job-context="prices">
        {model.priceList.length ? model.priceList.map((item, index) => (
          <ValueRow key={item.key} label={item.label} value={money(item.amount)} last={index === model.priceList.length - 1} />
        )) : (
          <VuiBox display="flex" flexDirection="column" alignItems="center" gap={1} py={2}>
            <AppIcon name="wallet" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography role="status" variant="button" color="text" display="block" mb={0.5}>
              Set your prices in Settings
            </VuiTypography>
          </VuiBox>
        )}
      </SectionCard>
      <SectionCard title="Recent jobs" data-new-job-context="recent">
        {model.recentJobs.length ? model.recentJobs.map((job, index) => (
          <ValueRow key={job.id} label={`${job.number} ${job.name}`} value={money(job.amount)} last={index === model.recentJobs.length - 1} />
        )) : (
          <VuiBox display="flex" flexDirection="column" alignItems="center" gap={1} py={2}>
            <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography role="status" variant="button" color="text" display="block" mb={0.5}>
              No prices yet
            </VuiTypography>
          </VuiBox>
        )}
      </SectionCard>
      <SectionCard title="On the bench" data-new-job-context="bench">
        <ValueRow label="Live jobs" value={window.Etalon.data.cislo(model.bench.count)} />
        <ValueRow label="Agreed" value={money(model.bench.agreed)} />
        <ValueRow label="Next deadline" value={model.bench.nextDeadline} last />
      </SectionCard>
    </VuiBox>
  );
}

export default function NewJobWorkspace() {
  const [model, setModel] = useState(() => api().ctiModel());
  const [draft, setDraft] = useState(() => model.values);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const form = api().ctiFormular(draft);

  useEffect(() => subscribeDataChanged(() => setModel(api().ctiModel())), []);

  function change(field, value) {
    const next = { ...draft, [field]: value };
    api().synchronizuj(next);
    setDraft(next);
    setErrors((current) => {
      if (!current[field]) return current;
      const updated = { ...current };
      delete updated[field];
      return updated;
    });
  }

  function createJob() {
    if (saving) return;
    setSaving(true);
    const result = api().vytvor(draft);
    if (result?.error) {
      setErrors((current) => ({ ...current, [result.error]: result.message }));
      setSaving(false);
      formRef.current?.querySelector(`[data-new-job-field="${result.error}"]`)?.focus();
    } else if (!result?.id) {
      setSaving(false);
    }
  }

  return (
    <VuiBox ref={formRef} className="vision-react-surface new-job-workspace" data-ui="vision-new-job" minWidth={0}>

      <VuiBox display="flex" flexDirection="column" gap={3}>
        <ProgressCard step={form.step} />
        {model.copiedFrom && (
          <Card data-new-job-prefill role="status">
            <VuiTypography variant="button" color="white" fontWeight="bold" display="block" mb={0.5}>
              Copied from {model.copiedFrom}
            </VuiTypography>
            <VuiTypography variant="caption" color="text">
              No deadline came over, everything else did. Change what differs before you create it.
            </VuiTypography>
          </Card>
        )}

        <Grid container spacing={3} alignItems="stretch">
          <Grid item xs={12} xl={8} sx={{ minWidth: 0 }}>
            <VuiBox display="flex" flexDirection="column" gap={3}>
              <NewJobForm
                model={model}
                draft={draft}
                errors={errors}
                form={form}
                saving={saving}
                onChange={change}
                onCreate={createJob}
                onStepEstimate={(value, direction) => String(api().posunOdhad(value, direction))}
              />
              <WorkSummary work={form.work} />
            </VuiBox>
          </Grid>
          <Grid item xs={12} xl={4} sx={{ minWidth: 0 }}>
            <NewJobContext model={model} />
          </Grid>
        </Grid>
      </VuiBox>
    </VuiBox>
  );
}
