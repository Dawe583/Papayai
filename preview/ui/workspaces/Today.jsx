import { useEffect, useMemo, useState } from "react";
import { Box, Card, CardContent, Chip, List, ListItem, Typography } from "@mui/material";
import { Button } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { EmptyState, MetricCard, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./today.css";

// S1: Today cte model pres obrazovku prehled, tedy pres verifikovany
// kontrakt window.Etalon. Zadny zaznam ani popisek se nevymysli. Rad
// ctyr metrik prebira rozvrzeni MUI Dashboard (docs/31:224-239).
// W17 (audity 181 G4, 196): opakované a vágní názvy tlačítek („All deadlines“,
// „Open Inbox“, „All jobs“, „Open job“, „Open source“, „Open“ v řádku) dostávají
// unikátní aria-label. Viditelný text, trasy, 44bodové cíle a primární Capture
// (D76) zůstávají netknuté. Nový název vždy obsahuje původní text (WCAG 2.5.3).

const DEADLINE_GROUPS = [
  ["overdue", "Overdue"],
  ["today", "Due today"],
  ["upcoming", "Upcoming"],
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

const FINDING_CATEGORIES = {
  "ztráta": "Loss",
  posun: "Timing",
  riziko: "Risk",
  "příležitost": "Opportunity",
};

function data() {
  const D = window.Etalon?.data || window.Etalon?.D;
  if (!D) throw new Error("Papayai data contract is unavailable");
  return D;
}

function navigate(route, id) {
  window.Etalon?.app?.jdi(route, id || undefined);
}

function readModel() {
  const api = window.Etalon?.obrazovky?.prehled;
  if (!api || typeof api.ctiModel !== "function") {
    throw new Error("Papayai Today data is unavailable");
  }
  return api.ctiModel();
}

function eventLabel(kind) {
  return EVENT_LABELS[kind] || "Dated item";
}

function categoryLabel(category) {
  return FINDING_CATEGORIES[category] || "Exception";
}

function money(value) {
  return `${data().cislo(Number(value) || 0)} Kč`;
}

function Metric({ slot, label, value, caption, action, actionAriaLabel, onClick, highlighted }) {
  return (
    <div className={highlighted ? "s1-metric s1-metric-callout" : "s1-metric"} data-p={slot}>
      <MetricCard label={label} value={value} hint={caption} />
      {action && (
        <Button className="s1-hit" variant="text" size="small" onClick={onClick}
          aria-label={actionAriaLabel}
          data-p={`${slot}Action`}>
          {action}
        </Button>
      )}
    </div>
  );
}

function complete(item) {
  if (item.kind === "slib") data().splnSlib(item.id);
  else if (item.kind === "ukol") window.Etalon?.ukoly?.spln(item.id);
}

function EventRow({ item }) {
  const action = item.kind === "slib" ? "Mark kept" : item.kind === "ukol" ? "Complete" : "Open";
  const completeAttr = item.kind === "slib"
    ? { "data-today-complete-promise": item.id }
    : item.kind === "ukol"
      ? { "data-today-complete-task": item.id }
      : {};
  return (
    <ListItem disableGutters className="s1-row" data-today-event-id={item.id}>
      <div className="s1-row-main">
        <Typography variant="caption" color="text.secondary">
          {eventLabel(item.kind)}
        </Typography>
        <Typography className="s1-row-title" variant="subtitle1" component="h4">
          {item.title}
        </Typography>
        {item.detail && (
          <Typography className="s1-row-sub" variant="body2" color="text.secondary">
            {item.detail}
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary">
          {item.dateLabel} · <time dateTime={item.date}>{item.date}</time>
        </Typography>
      </div>
      <div className="s1-row-side">
        <Button className="s1-hit" size="small" variant="secondary" {...completeAttr}
          aria-label={`${action}: ${item.title}`}
          onClick={() => (item.kind === "slib" || item.kind === "ukol"
            ? complete(item)
            : navigate(item.route, item.id))}>
          {action}
        </Button>
      </div>
    </ListItem>
  );
}

function DeadlineGroup({ name, label, items }) {
  if (!items.length) return null;
  return (
    <Box component="section" data-today-deadline-group={name}>
      <Typography variant="subtitle2" component="h3">{label}</Typography>
      <List className="s1-list">
        {items.map((item) => (
          <EventRow key={`${item.kind}-${item.id}`} item={item} />
        ))}
      </List>
    </Box>
  );
}

function FindingRow({ item }) {
  const [finding, setFinding] = useState(null);
  return (
    <ListItem disableGutters className="s1-row" data-today-finding-id={item.id}>
      <details
        className="s1-row-main"
        onToggle={(event) => {
          if (event.currentTarget.open && !finding) setFinding(data().nalez(item.id));
        }}
      >
        <summary>
          <Typography variant="caption" color="text.secondary">
            {categoryLabel(item.category)} · {item.rule}
          </Typography>
          <Typography className="s1-row-title" variant="subtitle1" component="h4">
            {item.title}
          </Typography>
          <Typography className="s1-measure" variant="body2">{item.text}</Typography>
          <Typography variant="caption">{money(item.amount)}</Typography>
        </summary>
        {finding && (
          <Box className="s1-measure" data-today-finding-detail>
            <Typography variant="body2">{finding.veta}</Typography>
            {finding.rozpad?.length > 0 && (
              <Box component="ul" className="s1-list">
                {finding.rozpad.map((part, index) => (
                  <Box component="li" className="s1-row" key={`${part.text}-${index}`}>
                    <span>{part.text}</span>
                    <strong>{part.hodnota}</strong>
                  </Box>
                ))}
              </Box>
            )}
            {item.snoozed && (
              <Typography variant="caption">Snoozed {item.snoozed}, now back.</Typography>
            )}
            <div className="s1-actions">
              {item.route && (
                <Button className="s1-hit" size="small" variant="secondary"
                  aria-label={`${item.actionLabel}: ${item.title}`}
                  onClick={() => navigate(item.route, item.target)}>
                  {item.actionLabel}
                </Button>
              )}
              <Button className="s1-hit" size="small" variant="secondary" data-today-snooze
                aria-label={`Snooze for 90 days: ${item.title}`}
                onClick={() => data().odlozNalez(item.id)}>
                Snooze for 90 days
              </Button>
            </div>
          </Box>
        )}
      </details>
    </ListItem>
  );
}

export function TodayWorkspace() {
  const [version, setVersion] = useState(0);
  const model = useMemo(readModel, [version]);

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);

  const deadlines = model.deadlines || { overdue: [], today: [], upcoming: [] };
  const captures = model.captures || [];
  const jobs = model.jobs || [];
  const exceptions = model.exceptions || [];
  const findings = model.findings || [];
  const hasDates = DEADLINE_GROUPS.some(([key]) => deadlines[key].length > 0);

  // shoda 402 proti 1440: .s1-row mel flex-wrap:wrap, takze se s1-row-side
  // na telefonu prelomil pod s1-row-main a pridal 52 bodu (44 tlacitko plus
  // 8 mezera). Zmereno 17. 11. 2026: radky #1 az #4 a #6 az #8 byly 162,5
  // proti 110,5 a #5 153,5 proti 101,5. nowrap drzi oba sloupce vedle sebe
  // na obou sirinkach, po oprave je 110,5 a 101,5 i na 402.
  return (
    <Box component="main" className="s1-workspace s1-today" data-view="prehled" data-p="prehled"
      sx={{ '& .s1-row': { flexWrap: 'nowrap' } }}>
      <header className="s1-header">
        <div className="s1-header-copy">
          <Typography className="s1-eyebrow" variant="caption" color="text.secondary">
            Today
          </Typography>
          {/* W17 (audit 181): původní component="h1" duplikoval h1 z AppShell,
              takže stránka měla dva h1. Změna na h2 ponechává titulek v osnově
              a nemění vzhled, který řídí třída s1-title a varianta h4. */}
          <Typography className="s1-title" variant="h4" component="h2">
            What needs your attention?
          </Typography>
          <Typography className="s1-intro" variant="body2" color="text.secondary">
            {model.date} · Commitments first. Then the next useful move.
          </Typography>
        </div>
        <div className="s1-actions">
          <Button className="s1-hit" variant="primary" onClick={() => navigate("zapis")}>
            Capture a thought
          </Button>
          <Button className="s1-hit" variant="secondary" onClick={() => navigate("ridic")}>
            Weekly review
          </Button>
        </div>
      </header>

      <MetricRow className="s1-metrics">
        {/* W17 (audit 181): tři metriky měly stejný přístupný název "All deadlines",
            takže čtečka obrazovky nerozlišila, který termín otevírá. Unikátní
            aria-label rozlišuje 3 cíle; viditelný text ani trasa se nemění. */}
        <Metric slot="deadlinesOverdue" label="Overdue" value={deadlines.overdue.length}
          caption="Past due dates" action="All deadlines" actionAriaLabel="All deadlines (overdue)"
          onClick={() => navigate("terminy")} />
        <Metric slot="deadlinesToday" label="Due today" value={deadlines.today.length}
          caption="Today" action="All deadlines" actionAriaLabel="All deadlines (today)"
          onClick={() => navigate("terminy")} />
        <Metric slot="deadlinesUpcoming" label="Upcoming" value={deadlines.upcoming.length}
          caption="Next seven days" action="All deadlines" actionAriaLabel="All deadlines (upcoming)"
          onClick={() => navigate("terminy")} />
        {/* W17: i Inbox metrika dostává unikátní název, aby se odlišila od
            tlačítka „Open Inbox“ v sekci Capture to file. */}
        <Metric slot="inbox" label="Inbox" value={captures.length} caption="Waiting in Inbox"
          action="Open Inbox" actionAriaLabel="Open Inbox (waiting captures)"
          onClick={() => navigate("hromadka")} highlighted />
      </MetricRow>

      <div className="s1-columns">
        <div className="s1-main">
          <Card variant="outlined" className="s1-section" data-today-deadlines data-p="deadlines">
            <CardContent>
              <div className="s1-section-head">
                <div className="s1-section-head-copy">
                  <Typography variant="h5" component="h2">Commitments and dates</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Past due first, followed by today and the days ahead.
                  </Typography>
                </div>
                <Button className="s1-hit" size="small" variant="text"
                  aria-label="All deadlines (overview)"
                  onClick={() => navigate("terminy")}>All deadlines</Button>
              </div>
              {hasDates ? (
                DEADLINE_GROUPS.map(([key, label]) => (
                  <DeadlineGroup key={key} name={key} label={label} items={deadlines[key]} />
                ))
              ) : (
                <EmptyState
                  title="No overdue or near-term dates."
                  action={<Button className="s1-hit" size="small" variant="secondary"
                    aria-label="All deadlines (empty state)"
                    onClick={() => navigate("terminy")}>All deadlines</Button>}
                />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="jobs">
            <CardContent>
              <div className="s1-section-head">
                <div className="s1-section-head-copy">
                  <Typography variant="h5" component="h2">Next move on a job</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Active work ordered by its next deadline.
                  </Typography>
                </div>
                <Button className="s1-hit" size="small" variant="text"
                  aria-label="All jobs (overview)"
                  onClick={() => navigate("zakazky")}>All jobs</Button>
              </div>
              {jobs.length ? (
                <List className="s1-list">
                  {jobs.map((job) => (
                    <ListItem disableGutters className="s1-row" key={job.id}>
                      <div className="s1-row-main">
                        <Typography className="s1-row-title" variant="subtitle1" component="h3">
                          {job.title}
                        </Typography>
                        <Typography className="s1-row-sub" variant="body2" color="text.secondary">
                          {job.client}{job.deadline ? ` · ${job.deadline}` : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {job.nextStep || "Set the next step"}
                        </Typography>
                      </div>
                      <div className="s1-row-side">
                        <Button className="s1-hit" size="small" variant="secondary"
                          aria-label={`Open job: ${job.title}`}
                          onClick={() => navigate("zakazka", job.id)}>Open job</Button>
                      </div>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <EmptyState title="No active jobs."
                  action={<Button className="s1-hit" size="small" variant="secondary"
                    aria-label="All jobs (empty state)"
                    onClick={() => navigate("zakazky")}>All jobs</Button>} />
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="s1-rail">
          <Card variant="outlined" className="s1-section" data-p="captures" data-today-capture>
            <CardContent>
              <div className="s1-section-head">
                <Typography variant="h6" component="h2">Capture to file</Typography>
                <Button className="s1-hit" size="small" variant="text" data-today-open-inbox
                  aria-label="Open Inbox (captures)"
                  onClick={() => navigate("hromadka")}>Open Inbox</Button>
              </div>
              {captures.length ? (
                <List className="s1-list">
                  {captures.map((item) => (
                    <ListItem disableGutters className="s1-row" key={item.id}
                      data-today-capture-id={item.id}>
                      <div className="s1-row-main">
                        <Typography className="s1-row-title" variant="subtitle2" component="h3">
                          {item.title}
                        </Typography>
                        {item.text !== item.title && (
                          <Typography className="s1-measure" variant="body2">{item.text}</Typography>
                        )}
                      </div>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <EmptyState title="Nothing is waiting in Inbox."
                  action={<Button className="s1-hit" size="small" variant="secondary"
                    aria-label="Capture a thought (Inbox empty state)"
                    onClick={() => navigate("zapis")}>Capture a thought</Button>} />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="exceptions" data-today-exceptions>
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>Exceptions</Typography>
              {exceptions.length || findings.length ? (
                <List className="s1-list">
                  {exceptions.map((item) => (
                    <ListItem key={`${item.route}-${item.id}`} disableGutters className="s1-row">
                      <div className="s1-row-main">
                        {/* W17 (audit 196 G4): u levelu „alert“ se item.text dříve
                            renderoval dvakrát (v UiAlert i v Typography), takže
                            čtečka oznámila stejnou výjimku dvakrát za sebou.
                            Nyní nese větu jediný uzel; text ani trasa se nemění. */}
                        {item.level === "alert" ? (
                          <UiAlert severity="warning" label="Exception" className="s1-measure">
                            {item.text}
                          </UiAlert>
                        ) : (
                          <>
                            <Chip size="small" label="Warning" />
                            <Typography className="s1-measure" variant="body2">{item.text}</Typography>
                          </>
                        )}
                        <Button className="s1-hit" size="small" variant="text"
                          aria-label={`Open source for ${item.text}`}
                          onClick={() => navigate(item.route, item.target)}>Open source</Button>
                      </div>
                    </ListItem>
                  ))}
                  {findings.map((item) => <FindingRow item={item} key={item.id} />)}
                </List>
              ) : (
                <EmptyState title="No active exceptions." />
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </Box>
  );
}

export default TodayWorkspace;
