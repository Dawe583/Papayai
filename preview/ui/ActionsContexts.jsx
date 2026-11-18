import { Card, ToggleButton } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import Table from "examples/Tables/Table";
import colors from "assets/theme/base/colors";

const OVERVIEW_COLUMNS = [
  { name: "Area", align: "left", width: "20%" },
  { name: "Item", align: "left" },
  { name: "Details", align: "right", width: "34%" },
];

const TABLE_BORDERS = {
  "& th": {
    borderBottom: ({ borders: { borderWidth }, palette: { grey } }) => `${borderWidth[1]} solid ${grey[700]}`,
  },
  "& .MuiTableRow-root:not(:last-child)": {
    "& td": {
      borderBottom: ({ borders: { borderWidth }, palette: { grey } }) => `${borderWidth[1]} solid ${grey[700]}`,
    },
  },
};

function tableItem(item) {
  if (!item.route && !item.taskId) return item.label;
  return (
    <VuiBox
      component={item.route ? "a" : "span"}
      href={item.route ? `#${item.route}${item.id ? `:${item.id}` : ""}` : undefined}
      data-go={item.route || undefined}
      data-id={item.id || undefined}
      data-actions-task={item.taskId || undefined}
      display="inline-block"
      sx={{ color: "white", textDecoration: "none", overflowWrap: "anywhere" }}
    >
      {item.label}
    </VuiBox>
  );
}

function addGroup(rows, context, title, summary, detail, items, empty) {
  rows.push({
    key: `${context}-summary`,
    Area: (
      <VuiTypography
        component="span"
        variant="button"
        color="white"
        fontWeight="medium"
        data-actions-context={context}
      >
        {title}
      </VuiTypography>
    ),
    Item: summary,
    Details: detail || "",
  });

  const visibleItems = items.length ? items : [{ key: "empty", label: empty }];
  visibleItems.forEach((item, index) => {
    rows.push({
      key: item.key || `${context}-${index}`,
      Area: "",
      Item: tableItem(item),
      Details: item.detail || "",
    });
  });
}

function overviewRows(model, data) {
  const rows = [];
  const tasks = model.tasks.items.map((task) => ({
    key: task.id,
    taskId: task.id,
    label: task.text,
    detail: [task.jobLabel || "No job", task.priorityLabel, task.dueLabel].filter(Boolean).join(" · "),
    route: task.jobId ? "zakazka" : "",
    id: task.jobId,
  }));
  addGroup(
    rows,
    "tasks",
    "Tasks",
    `${data.cislo(model.tasks.count)} open tasks`,
    "",
    tasks,
    model.tasks.emptyFiltered ? "Nothing in that priority. Clear a priority filter to see the rest." : "Tasks are written down in Operations."
  );

  const inbox = model.inbox.items.map((item, index) => ({
    key: `inbox-${index}`,
    label: item.label,
    detail: item.detail,
  }));
  if (model.inbox.remaining) inbox.push({
    key: "inbox-remaining",
    label: `${data.cislo(model.inbox.remaining)} more notes`,
  });
  addGroup(rows, "inbox", "In Inbox", `${data.cislo(model.inbox.count)} notes`, "", inbox, "Nothing is waiting.");

  const invoices = model.invoices.items.map((item) => ({
    key: item.id,
    label: item.label,
    detail: `${data.cislo(item.amount)} Kč`,
  }));
  addGroup(
    rows,
    "invoices",
    "To invoice",
    `${data.cislo(model.invoices.total)} Kč`,
    `${data.cislo(invoices.length)} jobs`,
    invoices,
    "No finished work."
  );

  const week = model.week.empty ? [] : [
    { label: "Phase moves", detail: String(model.week.phaseMoves) },
    { label: "Promises kept", detail: String(model.week.promisesKept) },
    { label: "Invoices issued", detail: String(model.week.invoicesIssued) },
    ...(model.week.invoiced ? [{ label: "Invoiced", detail: `${data.cislo(model.week.invoiced)} Kč` }] : []),
  ];
  addGroup(rows, "week", "Last week", model.week.range || "Last week", "", week, "Nothing happened last week.");

  addGroup(
    rows,
    "acting",
    "Acting as",
    model.acting.name,
    `${data.kusy(model.acting.workItems, "work item")} assigned`,
    [{ label: data.kusy(model.acting.tasks, "own task"), detail: "Who is a display filter, not access control." }],
    "No current owner."
  );

  const blockers = model.blockers.items.map((item, index) => ({
    key: `blocker-${index}`,
    label: item.label,
    detail: item.detail,
  }));
  if (!blockers.length) blockers.push({ key: "blockers-empty", label: "No blockers." });
  blockers.push({ key: "blockers-open", label: "Open Jobs", route: "zakazky" });
  addGroup(rows, "blockers", "Blockers", data.cislo(model.blockers.count), "", blockers, "");

  const upcoming = model.upcoming.items.map((item, index) => ({
    key: `upcoming-${index}`,
    label: item.title,
    detail: [item.owner, item.date].filter(Boolean).join(", "),
  }));
  if (!upcoming.length) upcoming.push({ key: "upcoming-empty", label: "No upcoming deadlines." });
  upcoming.push({ key: "upcoming-calendar", label: "Open Calendar", route: "kalendar" });
  addGroup(
    rows,
    "upcoming",
    "Upcoming deadlines",
    data.cislo(model.upcoming.items.length),
    "",
    upcoming,
    ""
  );

  const activity = model.activity.items.map((item, index) => ({
    key: `activity-${index}`,
    label: `${item.actor}: ${item.text}`,
    detail: item.dateLabel,
  }));
  if (!activity.length) activity.push({ key: "activity-empty", label: "No activity yet." });
  activity.push({ key: "activity-github", label: "Open GitHub", route: "github" });
  addGroup(
    rows,
    "activity",
    "Activity",
    data.cislo(model.activity.items.length),
    model.activity.shared,
    activity,
    ""
  );

  rows.forEach((row, index) => {
    row.hasBorder = index < rows.length - 1;
  });
  return rows;
}

export default function ActionsContexts({ model, onTogglePriority, onClearPriorities }) {
  const data = window.Etalon.data;

  return (
    <Card data-actions-overview sx={{ minWidth: 0 }}>
      <VuiBox display="flex" justifyContent="space-between" alignItems="center">
        <VuiTypography variant="lg" color="white">Work overview</VuiTypography>
      </VuiBox>
      {model.tasks.filters.length > 0 && (
        <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1} my={2}>
          {model.tasks.filters.map((filter) => (
            <ToggleButton
              key={filter.priority}
              value={filter.priority}
              selected={filter.selected}
              aria-pressed={filter.selected}
              data-actions-priority={filter.priority}
              onClick={() => onTogglePriority(filter.priority)}
              sx={{ minHeight: "var(--apa-touch)", color: "white", borderColor: colors.grey[700], textTransform: "none" }}
            >
              {filter.label} {filter.count}
            </ToggleButton>
          ))}
          {model.tasks.filterCount > 0 && (
            <VuiButton
              data-actions-clear-priorities
              size="small"
              variant="outlined"
              color="white"
              onClick={onClearPriorities}
              sx={{ minHeight: "var(--apa-touch)" }}
            >
              Clear filters
            </VuiButton>
          )}
        </VuiBox>
      )}
      <VuiBox sx={TABLE_BORDERS}>
        <Table columns={OVERVIEW_COLUMNS} rows={overviewRows(model, data)} />
      </VuiBox>
    </Card>
  );
}
