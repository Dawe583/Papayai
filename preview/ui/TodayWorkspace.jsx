import { useEffect, useState } from "react";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import { subscribeDataChanged } from "./data-events.js";

const DEADLINE_GROUPS = [
  ["overdue", "Overdue"],
  ["today", "Due today"],
  ["upcoming", "Next seven days"],
];
const EVENT_LABELS = {
  zakazka: "Job",
  faktura: "Invoice",
  slib: "Promise",
  radar: "Radar",
  schuzka: "Meeting",
  ukol: "Task",
  povinnost: "Statutory date",
  followup: "Proposal follow-up",
};

function eventLabel(kind) {
  return EVENT_LABELS[kind] || "Dated item";
}
function readModel() {
  const api = window.Etalon?.obrazovky?.prehled;
  if (!api || typeof api.ctiModel !== "function") throw new Error("Papayai Today data is unavailable");
  return api.ctiModel();
}
const FINDING_CATEGORIES = {
  "ztráta": "Loss",
  posun: "Timing",
  riziko: "Risk",
  "příležitost": "Opportunity",
};

function formatMoney(value) {
  return `${window.Etalon.data.cislo(Number(value) || 0)} Kč`;
}

function FindingRow({ item }) {
  const [finding, setFinding] = useState(null);
  const openFinding = (event) => {
    if (event.currentTarget.open && !finding) {
      setFinding(window.Etalon.data.nalez(item.id));
    }
  };
  return (
    <li className="today-finding" data-today-finding-id={item.id}>
      <details className="today-finding-details" onToggle={openFinding}>
        <summary>
          <div className="today-finding-copy">
            <span className="today-finding-category">
              {FINDING_CATEGORIES[item.category] || "Exception"} · {item.rule}
            </span>
            <strong>{item.title}</strong>
            <span>{item.text}</span>
          </div>
          <strong className="today-finding-amount">{formatMoney(item.amount)}</strong>
        </summary>
        {finding && (
          <div className="today-finding-detail" data-today-finding-detail>
            <p>{finding.veta}</p>
            <dl>
              <div><dt>Category</dt><dd>{FINDING_CATEGORIES[item.category] || "Exception"}</dd></div>
              <div><dt>Amount</dt><dd>{formatMoney(finding.castka)}</dd></div>
              {finding.zaRok !== finding.castka && finding.zaRok > 0 && (
                <div><dt>Per year</dt><dd>{formatMoney(finding.zaRok)}</dd></div>
              )}
              {finding.vzorek > 0 && (
                <div><dt>Sample</dt><dd>{window.Etalon.data.kusy(finding.vzorek, "case")}</dd></div>
              )}
              <div><dt>Rule</dt><dd>{finding.pravidlo}</dd></div>
            </dl>
            {finding.rozpad?.length > 0 && (
              <div className="today-finding-breakdown">
                <h4>How it was calculated</h4>
                <ul>
                  {finding.rozpad.map((part, index) => (
                    <li key={`${part.text}-${index}`}>
                      <span>{part.text}</span><strong>{part.hodnota}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {item.snoozed && (
              <p className="today-finding-snoozed">Snoozed {item.snoozed}, now back.</p>
            )}
            {item.route && (
              <button
                className="today-action"
                type="button"
                onClick={() => navigate(item.route, item.target)}
              >
                {item.actionLabel}
              </button>
            )}
            <div className="today-finding-snooze">
              <button
                className="today-action"
                type="button"
                data-today-snooze
                onClick={() => window.Etalon.data.odlozNalez(item.id)}
              >
                Snooze for 90 days
              </button>
              <p>It returns early only if its amount grows by 30 percent.</p>
            </div>
          </div>
        )}
      </details>
    </li>
  );
}


function navigate(route, id) {
  const app = window.Etalon?.app;
  if (app && typeof app.jdi === "function") app.jdi(route, id || undefined);
}

function complete(item) {
  if (item.kind === "slib") {
    window.Etalon.data.splnSlib(item.id);
  } else if (item.kind === "ukol") {
    window.Etalon.ukoly?.spln(item.id);
  }
}

function EventRow({ item }) {
  const action = item.kind === "slib" ? "Mark kept" : item.kind === "ukol" ? "Complete" : "Open";
  return (
    <li className={`today-event today-event-${item.state}`} data-today-event-id={item.id}>
      <div className="today-event-date">
        <span>{item.dateLabel}</span>
        <time dateTime={item.date}>{item.date}</time>
      </div>
      <div className="today-event-copy">
        <VuiTypography component="p" variant="caption" color="text" className="today-event-kind">
          {eventLabel(item.kind)}
        </VuiTypography>
        <VuiTypography component="h4" variant="button" color="white" fontWeight="bold">
          {item.title}
        </VuiTypography>
        {item.detail && <VuiTypography component="p" variant="caption" color="text">{item.detail}</VuiTypography>}
      </div>
      {item.kind === "slib" ? (
        <button
          className="today-action"
          type="button"
          data-today-complete-promise={item.id}
          onClick={() => complete(item)}
        >
          {action}
        </button>
      ) : item.kind === "ukol" ? (
        <button
          className="today-action"
          type="button"
          data-today-complete-task={item.id}
          onClick={() => complete(item)}
        >
          {action}
        </button>
      ) : (
        <button className="today-action" type="button" onClick={() => navigate(item.route, item.id)}>
          {action}
        </button>
      )}
    </li>
  );
}

function DeadlineGroup({ name, label, items }) {
  if (!items.length) return null;
  return (
    <section className={`today-deadline-group today-deadline-${name}`} data-today-deadline-group={name}>
      <h3>{label}</h3>
      <ol className="today-list">
        {items.map(item => <EventRow key={`${item.kind}-${item.id}`} item={item} />)}
      </ol>
    </section>
  );
}

export default function TodayWorkspace() {
  const [model, setModel] = useState(readModel);

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);

  return (
    <VuiBox className="vision-react-surface today-workspace" data-ui="today-workspace" minWidth={0}>
      <header className="today-header">
        <div>
          <p className="today-date">{model.date}</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">
            What needs your attention?
          </VuiTypography>
          <p className="today-intro">Commitments first. Then the next useful move.</p>
        </div>
        <div className="today-header-actions">
          <button className="today-action today-action-primary" type="button" onClick={() => navigate("zapis")}>
            Capture a thought
          </button>
          <button className="today-action" type="button" onClick={() => navigate("ridic")}>
            Weekly review
          </button>
        </div>
      </header>

      <div className="today-columns">
        <main className="today-main-column">
          <section className="today-section" data-today-deadlines>
            <div className="today-section-heading">
              <div>
                <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">
                  Commitments and dates
                </VuiTypography>
                <p>Past due first, followed by today and the days ahead.</p>
              </div>
              <button className="today-text-action" type="button" onClick={() => navigate("terminy")}>
                All deadlines
              </button>
            </div>
            {DEADLINE_GROUPS.some(([key]) => model.deadlines[key].length) ? (
              DEADLINE_GROUPS.map(([key, label]) => (
                <DeadlineGroup key={key} name={key} label={label} items={model.deadlines[key]} />
              ))
            ) : (
              <div className="today-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
                <AppIcon name="calendar" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
                <VuiTypography variant="button" color="text" fontWeight="medium">No overdue or near-term dates.</VuiTypography>
              </div>
            )}
            <div className="today-section-heading">
              <div>
                <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">
                  Next move on a job
                </VuiTypography>
                <p>Active work ordered by its next deadline.</p>
              </div>
              <button className="today-text-action" type="button" onClick={() => navigate("zakazky")}>
                All jobs
              </button>
            </div>
            {model.jobs.length ? (
              <ol className="today-list">
                {model.jobs.map(job => (
                  <li className="today-job" key={job.id}>
                    <div className="today-job-copy">
                      <VuiTypography component="h3" variant="button" color="white" fontWeight="bold">
                        {job.title}
                      </VuiTypography>
                      <p>{job.client}{job.deadline ? ` · ${job.deadline}` : ""}</p>
                      <p className="today-next-step">{job.nextStep || "Set the next step"}</p>
                    </div>
                    <button className="today-action" type="button" onClick={() => navigate("zakazka", job.id)}>
                      Open job
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="today-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
                <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
                <VuiTypography variant="button" color="text" fontWeight="medium">No active jobs.</VuiTypography>
              </div>
            )}
          </section>
        </main>

        <aside className="today-side-column">
          <section className="today-section" data-today-capture>
            <div className="today-section-heading">
              <div>
                <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">
                  Capture to file
                </VuiTypography>
                <p>{model.captures.length ? "Unprocessed notes still need a home." : "Nothing is waiting in Inbox."}</p>
              </div>
              <button className="today-text-action" type="button" data-today-open-inbox onClick={() => navigate("hromadka")}>
                Open Inbox
              </button>
            </div>
            {model.captures.length ? (
              <ol className="today-list">
                {model.captures.map(item => (
                  <li className="today-capture" data-today-capture-id={item.id} key={item.id}>
                    <VuiTypography component="h3" variant="button" color="white" fontWeight="bold">
                      {item.title}
                    </VuiTypography>
                    {item.text !== item.title && <p>{item.text}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <div className="today-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
                <AppIcon name="inbox" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
                <VuiTypography variant="button" color="text" fontWeight="medium">Capture stays empty until you add something.</VuiTypography>
              </div>
            )}
          </section>

          <section className="today-section" data-today-exceptions>
            <div className="today-section-heading">
              <div>
                <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">
                  Exceptions
                </VuiTypography>
                <p>Only conditions raised by current records.</p>
              </div>
            </div>
            {model.exceptions.length || model.findings.length ? (
              <ol className="today-list">
                {model.exceptions.map(item => (
                  <li className={`today-exception today-exception-${item.level}`} key={`${item.route}-${item.id}`}>
                    <span className="today-exception-level">{item.level === "alert" ? "Alert" : "Warning"}</span>
                    <p>{item.text}</p>
                    <button className="today-text-action" type="button" onClick={() => navigate(item.route, item.target)}>
                      Open source
                    </button>
                  </li>
                ))}
                {model.findings.map(item => <FindingRow item={item} key={item.id} />)}
              </ol>
            ) : (
              <div className="today-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
                <AppIcon name="radar" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
                <VuiTypography variant="button" color="text" fontWeight="medium">No active exceptions.</VuiTypography>
              </div>
            )}
          </section>
        </aside>
      </div>
    </VuiBox>
  );
}
