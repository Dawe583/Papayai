/* D87/D98 - obrazovka Jobs s Apple JobInspectorem a zivym checklistem.
   Vsechna data jen ze store.data, zadna vymyslena cisla. UI anglicky, jen ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../components/ui/Button";
import { cisloFaze } from "../data/financeCore";
import { BriefcaseBusiness, ChevronRight, FolderPlus, Search } from "lucide-react";
import BigNumber from "../components/BigNumber";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import JobForm from "../components/JobForm";
import { unbilledJobsQueue, buildSessionInvoice, markSessionsBilled } from "../data/timeBilling";
import { resolveNextInvoiceNumber } from "../data/invoiceNumbering";
import { getSupabaseAsync } from "../data/client";
import { readCompanyProfile } from "../data/companyProfile";
import JobInspector from "../components/JobInspector";
import FocusTimerBar from "../components/FocusTimerBar";
import JobsKanban from "../components/JobsKanban";
import { useStore } from "../data/store";
import { checklistStats, finalInvoiceStatus, jobDepositInvoice, jobFinalInvoice } from "../data/finance";
import { money } from "../data/format";
import { jobEffectiveHourlyRate, jobFocusMinutes, localDate } from "../data/records";
import {
  JOBS_VIEW_OPTIONS,
  JOB_PHASES,
  readJobsView,
  writeJobsView,
  wipLimitStatus,
} from "../data/kanban";
import { weeklyCapacityAnalysis } from "../data/capacity.js";

import { KANBAN_WIP_LIMITS } from "../components/JobsKanban";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

/* Poradi fazi je kopii glosare z preview/data.js. Popisky jsou cast UI,
   cisla fazi zustavaji skutecnymi daty z databaze. */
const FAZE_LABELS = JOB_PHASES;

const FAZE_HANDOVER = 5; // predani dila, v UI "In delivery"
const FAZE_PAID = 6; // doplaceno, v UI "Paid"

const FILTERS = ["All", "Active", "Paid"];


/* Smazane zakazky se v seznamu ani v metrikach nepocitaji. */
function jeZivy(job) {
  return Boolean(job) && !job.smazano;
}

/* Aktivni = zahajena, ale jeste ne doplacena zakazka. */
function jeAktivni(job) {
  const f = cisloFaze(job);
  return f >= 0 && f < FAZE_PAID;
}

/* Popisek faze pro radek seznamu. */
function statusFaze(job) {
  return FAZE_LABELS[cisloFaze(job)] || "Inquiry";
}

function formatWorked(minutes) {
  if (!minutes || minutes <= 0) return "";
  const hours = Math.round((minutes / 60) * 10) / 10;
  return hours + "h";
}

/* D95/D98/D100 - cely radek otevre JobInspector, ukazuje checklist i odpracovany cas. */
function JobRow({ job, klient, workedMinutes, hourlyRate, onInspect }) {
  const nazev = job.nazev || "Untitled job";
  const faze = statusFaze(job);
  const cena = money(job.cena);
  const chk = checklistStats(job.checklist);
  const workedLabel = formatWorked(workedMinutes);
  const phaseAndTime = [
    faze,
    workedLabel,
    hourlyRate ? money(hourlyRate) + "/h" : "",
  ]
    .filter(Boolean)
    .join(" | ");
  return (
    <button
      type="button"
      className="app-list-item record-row"
      onClick={onInspect}
      aria-label={"Inspect job: " + [nazev, klient, phaseAndTime, cena].join(", ")}
    >
      <span className="app-list-main record-row__grid record-row__grid--job">
        <span className="record-row__name record-row__title-group">
          <span className="record-row__title-text">{nazev}</span>
          {chk.total > 0 ? (
            <span
              className="inspector-chk-badge"
              aria-label={"Checklist " + chk.done + " of " + chk.total}
            >
              {chk.done}/{chk.total}
            </span>
          ) : null}
        </span>
        <span className="app-kpi-hint record-row__client">{klient}</span>
        <span className="app-kpi-hint record-row__phase">{phaseAndTime}</span>
        <span className="app-list-value record-row__price record-row__end">{cena}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  );
}

/* Vlna 18 - pasovy indikator weekly capacity nad seznamem zakazek.
   Over status zbarveny warning barvou, at je prekmit videt na prvni pohled. */
function CapacityStrip({ jobs }) {
  const analysis = useMemo(() => weeklyCapacityAnalysis(jobs), [jobs]);
  if (analysis.avgWeeklyHours <= 0) return null;
  const over = analysis.status === "over";
  const statusText =
    analysis.status === "over"
      ? "over capacity"
      : analysis.status === "balanced"
        ? "currently balanced"
        : "under capacity";
  return (
    <p
      className="app-kpi-hint"
      data-testid="capacity-strip"
      style={{ margin: "4px 0 10px", color: over ? "var(--warning)" : undefined }}
    >
      Weekly capacity: {analysis.avgWeeklyHours}h avg (max {analysis.maxWeeklyHours}h) -{" "}
      {statusText}
      {analysis.utilizationPct !== null ? " (" + analysis.utilizationPct + "% committed)" : ""}
    </p>
  );
}

export default function Jobs({ intent, onConsumeIntent, onNavigate }) {
  const { data, user, addRecord, updateRecord, removeRecord, logFocusSession, notify } = useStore();
  const [filter, setFilter] = useState("All");
  /* Textove hledani v zakazkach: nazev a klient - dlouhy backlog jinak znamena
     vizualni scanning celeho kanbanu. */
  const [jobSearch, setJobSearch] = useState("");
  const [viewMode, setViewMode] = useState(() => readJobsView());
  /* D95 - null = formular zavreny, { job: null } = nova zakazka, { job } = uprava. */
  const [form, setForm] = useState(null);
  const [inspectedJobId, setInspectedJobId] = useState(null);

  const changeViewMode = (nextView) => {
    setViewMode(writeJobsView(nextView));
  };

  useEffect(() => {
    if (!intent) return;
    if (intent.type === "openJob" && intent.jobId) {
      setInspectedJobId(intent.jobId);
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    } else if (intent.type === "newJob") {
      setForm({ job: null, initialClientId: intent.clientId || "" });
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    }
  }, [intent, onConsumeIntent]);

  const jobs = useMemo(
    () => (Array.isArray(data.jobs) ? data.jobs.filter(jeZivy) : []),
    [data.jobs]
  );

  const inspectedJob = useMemo(
    () => (inspectedJobId ? jobs.find((j) => j.id === inspectedJobId) || null : null),
    [jobs, inspectedJobId]
  );

  /* V databazi je zakazky.klient cizi klic na klienti.id. Jmeno se hleda
     i mezi smazanymi klienty, aby radek neukazoval hole id. */
  const clients = Array.isArray(data.clients) ? data.clients : [];
  const jmenoKlienta = (klic) => {
    if (klic === null || klic === undefined || klic === "") return "Unassigned";
    const klient = clients.find((c) => c && c.id === klic);
    return (klient && (klient.jmeno || klient.name)) || String(klic);
  };

  /* D110 A2: fronta zakazek s nevyfakturovanym casem. Potvrzovaci flow -
     uzivatel vidi hodiny a sazbu a explicitne vystavi fakturu; sessions se
     oznaci billedInvoiceId, takze se z fronty odstrani (idempotence pres data). */
  const unbilledQueue = useMemo(() => unbilledJobsQueue(data && data.jobs), [data]);
  const timeBillInFlight = useRef(new Set());
  /* Profil firmy urcuje vychozi DPH sazbu casovych faktur - cte se az
     v akci, ne v renderu, protoze se muze menit bez remountu. */
  const invoiceTime = async (summary) => {
    if (!summary || !summary.jobId) return;
    if (!(summary.amount > 0)) {
      notify("Set an hourly rate on the job first.", "error");
      return;
    }
    if (timeBillInFlight.current.has(summary.jobId)) return;
    timeBillInFlight.current.add(summary.jobId);
    try {
      const jobsNow = data && data.jobs ? data.jobs : [];
      const job = jobsNow.find((j) => j && j.id === summary.jobId);
      if (!job) return;
      const userId = user && user.id ? user.id : null;
      const sb = userId ? await getSupabaseAsync() : null;
      const fetchServer = sb
        ? async () => {
            const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury");
            if (error) return null;
            return typeof rpcData === "string" ? rpcData : null;
          }
        : undefined;
      const invoicesNow = data && data.invoices ? data.invoices : [];
      const cislo = await resolveNextInvoiceNumber(invoicesNow, { fetchServer });
      const dnes = localDate();
      const splatnostDate = new Date();
      splatnostDate.setDate(splatnostDate.getDate() + 14);
      const splatnost = splatnostDate.toISOString().slice(0, 10);
      const vatPayerProfile = Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer);
      const payload = buildSessionInvoice(job, summary, { cislo, today: dnes, splatnost });
      /* Platce DPH: casova faktura dostane vychozi sazbu 21 % (zpetne
         editovatelna ve formulari). Neplatce nic. */
      if (payload && vatPayerProfile) {
        payload.data = { ...(payload.data || {}), dphSazba: 21 };
      }
      if (!payload) return;
      const created = addRecord("invoices", payload);
      if (!created || !created.id) {
        notify("Invoice could not be created.", "error");
        return;
      }
      const billedData = markSessionsBilled(job, created.id);
      if (billedData) {
        updateRecord("jobs", job.id, { data: billedData });
      }
      /* Unslop: pod hodinu minuty v hlasce - "0h" vypada jako chyba. */
      const billedFor = summary.minutes < 60 ? summary.minutes + " min" : summary.hours + "h";
      notify("Invoice " + cislo + " created for " + billedFor + ".", "success");
    } finally {
      timeBillInFlight.current.delete(summary.jobId);
    }
  };

  /* Zalohova faktura ze zakazky: ceská praxe - vetsi zakazky se fakturuji
     zalohou pred zahajenim. ZAL ciselna rada, castka z job.zaloha, splatnost
     14 dni. Po uhradi ji freelancer oznaci paid stejne jako kazdou fakturu. */
  const invoiceDeposit = async (job) => {
    if (!job || !job.id) return;
    const zaloha = Number(job.zaloha);
    if (!Number.isFinite(zaloha) || zaloha <= 0) {
      notify("This job has no deposit amount set.", "error");
      return;
    }
    const userId = user && user.id ? user.id : null;
    const sb = userId ? await getSupabaseAsync() : null;
    const fetchServer = sb
      ? async () => {
          const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury_zalohy");
          if (error) return null;
          return typeof rpcData === "string" ? rpcData : null;
        }
      : undefined;
    const invoicesNow = data && data.invoices ? data.invoices : [];
    /* Gating duplicit: nezaplacena zalohova faktura uz existuje, nebo je
       zakazka plne pokryta zaplacenymi fakturami - dalsi zaloha je vzdy
       chyba (review E2E 2026-12: tlacitko sla klikat opakovane). */
    const existujiciZaloha = jobDepositInvoice(job.id, invoicesNow);
    if (existujiciZaloha && existujiciZaloha.stav !== "paid" && !existujiciZaloha.zaplaceno) {
      notify("An unpaid deposit invoice already exists for this job.", "error");
      return;
    }
    const kryti = finalInvoiceStatus(job, invoicesNow);
    if (kryti.price > 0 && kryti.remaining <= 0) {
      notify("This job is already fully covered by paid invoices.", "error");
      return;
    }
    const cislo = await resolveNextInvoiceNumber(invoicesNow, { deposit: true, fetchServer });
    const dnes = localDate();
    const splatnostDate = new Date();
    splatnostDate.setDate(splatnostDate.getDate() + 14);
    const splatnost = splatnostDate.toISOString().slice(0, 10);
    const nazev = text(job.nazev || job.title || job.name) || "Job";
    const payload = {
      klient: job.klient || "",
      zakazka: job.id,
      cislo,
      castka: zaloha,
      vystaveno: dnes,
      splatnost,
      stav: "unpaid",
      data: {
        popis: "Deposit for " + nazev,
        deposit: true,
      },
    };
    if (Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)) {
      payload.data.dphSazba = 21;
    }
    const created = addRecord("invoices", payload);
    if (!created || !created.id) {
      notify("Deposit invoice could not be created.", "error");
      return;
    }
    notify("Deposit invoice " + cislo + " created.", "success");
  };

  /* Finalni faktura fixed-price zakazky: castka je zbytek ceny po zaplacenych
     zalohach a dila. Deposits se neodcitaji znovu pres applyDepositDeduction,
     protoze remaining uz je po jejich odecteni - cislo z finalInvoiceStatus
     je jediny zdroj pravdy, aby se neodecetlo dvakrat. */
  const invoiceFinal = async (job) => {
    if (!job || !job.id) return;
    const invoicesNow = data && data.invoices ? data.invoices : [];
    const stav = finalInvoiceStatus(job, invoicesNow);
    if (!stav.canIssue) {
      notify("This job is either fully paid or has no fixed price.", "error");
      return;
    }
    /* Duplicitni gating finalnich faktur: nezaplacena final uz existuje.
       canIssue pocita jen zaplacene, takze bez teto kontroly jde vystavit
       dvoji finalni fakturu (E2E 2026-12). Zaplatí-li se castecne, remaining
       klesne a reissue po smazani/zaplaceni originalu zustane mozny. */
    const existujiciFinal = jobFinalInvoice(job.id, invoicesNow);
    if (existujiciFinal && existujiciFinal.stav !== "paid" && !existujiciFinal.zaplaceno) {
      notify("An unpaid final invoice already exists for this job.", "error");
      return;
    }
    const userId = user && user.id ? user.id : null;
    const sb = userId ? await getSupabaseAsync() : null;
    const fetchServer = sb
      ? async () => {
          const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury");
          if (error) return null;
          return typeof rpcData === "string" ? rpcData : null;
        }
      : undefined;
    const cislo = await resolveNextInvoiceNumber(invoicesNow, { fetchServer });
    const dnes = localDate();
    const splatnostDate = new Date();
    splatnostDate.setDate(splatnostDate.getDate() + 14);
    const splatnost = splatnostDate.toISOString().slice(0, 10);
    const nazev = text(job.nazev || job.title || job.name) || "Job";
    const payload = {
      klient: job.klient || "",
      zakazka: job.id,
      cislo,
      castka: Math.max(0, stav.remaining),
      vystaveno: dnes,
      splatnost,
      stav: "unpaid",
      data: {
        popis: nazev + " - final invoice",
        finalInvoice: true,
        /* Consumption mark pro deposit pool: finalni castka je uz netto
           (finalInvoiceStatus.remaining odecetl zaplacene zalohy), takze
           zaloha je timto plne konzumovana. Bez marku by pool v
           applyDepositDeduction nevedel o spotrebovani a rucni faktura
           pres Cash by zalohu odecetla znovu (cross-flow audit 2026-12). */
        ...(stav.paidDeposits > 0
          ? { depositDeducted: Math.round(stav.paidDeposits * 100) / 100 }
          : {}),
      },
    };
    if (stav.paidDeposits > 0) {
      payload.data.depositDeducted = stav.paidDeposits;
    }
    if (Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)) {
      payload.data.dphSazba = 21;
    }
    const created = addRecord("invoices", payload);
    if (!created || !created.id) {
      notify("Final invoice could not be created.", "error");
      return;
    }
    notify("Final invoice " + cislo + " created.", "success");
  };


  const ulozit = (fields) => {
    if (form.job) updateRecord("jobs", form.job.id, fields);
    else addRecord("jobs", fields);
    setForm(null);
  };

  const smazat = () => {
    if (form && form.job) {
      if (inspectedJobId === form.job.id) setInspectedJobId(null);
      removeRecord("jobs", form.job.id);
    }
    setForm(null);
  };

  const pridat = () => setForm({ job: null });

  const deadlines = Array.isArray(data.deadlines) ? data.deadlines : [];
  const invoices = Array.isArray(data.invoices) ? data.invoices : [];
  const payments = Array.isArray(data.payments) ? data.payments : [];

  const metriky = useMemo(
    () => ({
      active: jobs.filter(jeAktivni).length,
      inDelivery: jobs.filter((job) => cisloFaze(job) === FAZE_HANDOVER).length,
      paid: jobs.filter((job) => cisloFaze(job) === FAZE_PAID).length,
    }),
    [jobs]
  );

  const viditelne = useMemo(() => {
    let zaklad = jobs;
    if (filter === "Active") zaklad = zaklad.filter(jeAktivni);
    else if (filter === "Paid") zaklad = zaklad.filter((job) => cisloFaze(job) === FAZE_PAID);
    const hledat = jobSearch.trim().toLowerCase();
    if (!hledat) return zaklad;
    return zaklad.filter((job) => {
      const nazevT = String((job && (job.nazev || job.title || job.name)) || "").toLowerCase();
      const klientZaznam = (Array.isArray(data.clients) ? data.clients : []).find((c) => c && c.id === job.klient);
      const klientT = String((klientZaznam && (klientZaznam.jmeno || klientZaznam.name)) || "").toLowerCase();
      return nazevT.includes(hledat) || klientT.includes(hledat);
    });
  }, [jobs, filter, jobSearch, data.clients]);

  return (
    <div>
      {/* HERO: tri big number karty v palete Apple Titanium & Cobalt. */}
      <div className="app-grid g-auto-grid">
        <BigNumber
          icon={BriefcaseBusiness}
          label="Active jobs"
          value={metriky.active}
          hint="Not paid yet"
          tone="blue"
        />
        <BigNumber
          icon={BriefcaseBusiness}
          label="In delivery"
          value={metriky.inDelivery}
          hint="Handed over"
          tone="cyan"
        />
        <BigNumber
          icon={BriefcaseBusiness}
          label="Paid"
          value={metriky.paid}
          hint="Fully paid"
          tone="violet"
        />
      </div>

      <FocusTimerBar jobs={jobs} onLogSession={logFocusSession} />

      <CapacityStrip jobs={jobs} />

      {unbilledQueue.length > 0 && (
        <section className="app-section unbilled-panel" aria-labelledby="unbilled-heading" data-testid="unbilled-panel">
          <div className="app-section-head record-head">
            <h2 id="unbilled-heading">
              <BriefcaseBusiness size={20} aria-hidden="true" /> Unbilled time
            </h2>
          </div>
          <p className="app-kpi-hint">
            {unbilledQueue.length} job{unbilledQueue.length === 1 ? "" : "s"} with tracked time waiting for invoicing
            {" - "}confirm to issue:
          </p>
          <div className="app-list">
            {unbilledQueue.map((item) => (
              <div className="app-list-item record-item" key={item.jobId}>
                <div className="record-row record-row--embedded unbilled-panel__row">
                  <span className="app-list-main record-row__grid record-row__grid--invoice">
                    <span className="record-row__name">{item.nazev}</span>
                    <span className="app-kpi-hint record-row__client">{jmenoKlienta(item.klient)}</span>
                    <span className="app-kpi-hint record-row__due">
                      {/* Unslop: pod hodinu zobraz minuty ("1 min"), ne "0h" - nula
                          vypada jako chyba dat. Od hodiny desetinna hodnota. */}
                      {(item.minutes < 60 ? item.minutes + " min" : item.hours + "h")} x {item.hourlyRate === null ? "no rate" : money(item.hourlyRate, "CZK") + "/h"}
                      {" - "}{item.sessionCount} session{item.sessionCount === 1 ? "" : "s"}
                      {/* Transparentnost zaokrouhleni: billable minuty jsou zaokrouhlene,
                          raw ukazeme jako kontext at nedorozumeni "proc 1.3h za 55 minut" */}
                      {item.billingIncrement ? " - rounded up to " + item.billingIncrement + " min (" + item.rawMinutes + " min tracked)" : ""}
                    </span>
                    <span className="app-list-value record-row__price record-row__end">
                      {item.amount === null ? "-" : money(item.amount, "CZK")}
                    </span>
                  </span>
                  {/* Unslop: chybejici sazba neni slepa ulicka - tlacitko otevre
                      rovnou JobForm (jine misto s editaci hourlyRate v appce).
                      Predtim disabled "Set rate first" bez dalsiho kroku. */}
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() =>
                      item.amount === null
                        ? setForm({ job: jobs.find((j) => j && j.id === item.jobId) || null })
                        : invoiceTime(item)
                    }
                  >
                    {item.amount === null ? "Set hourly rate" : "Invoice time"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="app-section">
        <div className="app-section-head record-head">
          <h2>
            <BriefcaseBusiness size={20} aria-hidden="true" /> Jobs
          </h2>
          <div className="record-head__tools">
            <label className="app-nav-btn app-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="text"
                value={jobSearch}
                onChange={(e) => setJobSearch(e.target.value)}
                aria-label="Search jobs"
                placeholder="Search jobs"
              />
            </label>
            <Segmented
              label="Jobs view"
              options={JOBS_VIEW_OPTIONS}
              value={viewMode}
              onChange={changeViewMode}
            />
            <Segmented
              label="Filter jobs"
              options={FILTERS}
              value={filter}
              onChange={setFilter}
            />
            <Button
              variant="contained"
              startIcon={<FolderPlus size={18} aria-hidden="true" />}
              onClick={pridat}
            >
              Add job
            </Button>
          </div>
        </div>

        {jobs.length === 0 ? (
          <EmptyState title="No jobs yet." action={{ label: "Add job", onClick: pridat }} />
        ) : viewMode === "Kanban" ? (
          <JobsKanban
            jobs={viditelne}
            clients={clients}
            phases={FAZE_LABELS}
            onInspect={(job) => setInspectedJobId(job.id)}
            onMovePhase={(id, targetPhase) => {
              /* Faze z drag&drop je externi hodnota; zapis jen validni index
                 do enumu JOB_PHASES, jinak ignorujeme (review views low). */
              const faze = Number(targetPhase);
              if (!Number.isInteger(faze) || faze < 0 || faze >= JOB_PHASES.length) return;
              /* Soft WIP limit: presun nad limit jen varuje toastem, neblokuje. */
              const wipLimit = KANBAN_WIP_LIMITS[faze];
              if (wipLimit) {
                const wip = wipLimitStatus(jobs, JOB_PHASES, KANBAN_WIP_LIMITS);
                const row = wip[faze] || { count: 0 };
                if (row.count + 1 > wipLimit) {
                  notify(
                    "Warning: " +
                      (JOB_PHASES[faze] || "phase") +
                      " is over WIP limit (" +
                      (row.count + 1) +
                      "/" +
                      wipLimit +
                      ").",
                    "error"
                  );
                }
              }
              updateRecord("jobs", id, { faze });
            }}
          />
        ) : viditelne.length === 0 ? (
          <EmptyState title="No matching jobs." />
        ) : (
          <div className="app-list">
            {viditelne.map((job, index) => (
              <JobRow
                job={job}
                klient={jmenoKlienta(job.klient)}
                workedMinutes={jobFocusMinutes(job)}
                hourlyRate={jobEffectiveHourlyRate(job, data.payments, data.invoices)}
                onInspect={() => setInspectedJobId(job.id)}
                key={job.id || index}
              />
            ))}
          </div>
        )}
      </section>

      {inspectedJob ? (
        <JobInspector
          job={inspectedJob}
          clients={clients}
          deadlines={deadlines}
          invoices={invoices}
          payments={payments}
          phases={FAZE_LABELS}
          onClose={() => setInspectedJobId(null)}
          onEdit={(job) => setForm({ job })}
          onDelete={(id) => {
            removeRecord("jobs", id);
            setInspectedJobId(null);
          }}
          onUpdateJob={(id, patch) => updateRecord("jobs", id, patch)}
          onInvoiceDeposit={invoiceDeposit}
          onInvoiceFinal={invoiceFinal}
          onBillTime={invoiceTime}
          onOpenClient={(clientId) => {
            setInspectedJobId(null);
            if (typeof onNavigate === "function") {
              onNavigate("clients", { type: "openClient", clientId });
            }
          }}
          onAddDeadline={(fields) => addRecord("deadlines", fields)}
          onToggleDeadline={(d) => {
            if (d && d.id) updateRecord("deadlines", d.id, { hotovo: !d.hotovo });
          }}
          onNotify={notify}
        />
      ) : null}

      {form ? (
        <JobForm
          job={form.job}
          initialClientId={form.initialClientId}
          clients={clients}
          phases={FAZE_LABELS}
          onSave={ulozit}
          onDelete={smazat}
          onClose={() => setForm(null)}
        />
      ) : null}
    </div>
  );
}
