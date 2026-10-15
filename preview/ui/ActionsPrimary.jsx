import { Card } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import Table from "examples/Tables/Table";
import { IoArchive, IoArrowBack, IoCalendar, IoDocumentText, IoStatsChart, IoWallet } from "react-icons/io5";

const ACTIONS = [
  { key: "zapis", title: "Capture a note", button: "Capture note", detail: "Write down something to remember.", icon: IoDocumentText },
  { key: "zaradit", title: "File Inbox", button: "File Inbox", detail: "Move visible notes into the work list.", icon: IoArchive },
  { key: "faktura", title: "Invoice draft", button: "Open invoice draft", detail: "Open the largest invoiceable job.", icon: IoWallet },
  { key: "report", title: "Weekly report", button: "Open report", detail: "Review last week's activity.", icon: IoStatsChart },
  { key: "zakazka", title: "New job", button: "Create job", detail: "Start a job with the client field focused.", icon: IoCalendar },
];
const ACTION_COLUMNS = [
  { name: "Action", align: "left", width: "28%" },
  { name: "Details", align: "left" },
  { name: "Run", align: "right", width: "18%" },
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

function ActionsTable({ model, onRun, onBack }) {
  const statuses = new Map(model.actions.map((action) => [action.key, action]));
  const rows = ACTIONS.map((definition, index) => {
    const status = statuses.get(definition.key);
    const Glyph = definition.icon;
    return {
      key: definition.key,
      Action: (
        <VuiBox component="span" display="inline-flex" alignItems="center" gap={1} sx={{ maxWidth: "100%" }}>
          <VuiBox component="span" display="grid" placeItems="center" flex="none" width="2rem" height="2rem" borderRadius="md" bgColor="info">
            <Glyph size="16px" color="white" aria-hidden="true" />
          </VuiBox>
          <VuiTypography component="span" variant="button" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
            {definition.title}
          </VuiTypography>
        </VuiBox>
      ),
      Details: status?.reason || status?.detail || definition.detail,
      Run: (
        <VuiButton
          data-action-key={definition.key}
          disabled={!status?.available}
          size="small"
          variant="gradient"
          color="info"
          onClick={(event) => onRun(definition.key, event.currentTarget)}
        >
          {definition.button}
        </VuiButton>
      ),
      hasBorder: index < ACTIONS.length - 1,
    };
  });

  return (
    <Card data-actions-shortcuts sx={{ minWidth: 0 }}>
      <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} mb="22px">
        <VuiTypography variant="lg" color="white">Quick actions</VuiTypography>
        <VuiButton
          data-actions-back
          variant="outlined"
          color="white"
          size="small"
          startIcon={<IoArrowBack size="16px" color="inherit" aria-hidden="true" />}
          onClick={onBack}
          sx={{ flex: "none" }}
        >
          Back
        </VuiButton>
      </VuiBox>
      <VuiBox sx={TABLE_BORDERS}>
        <Table columns={ACTION_COLUMNS} rows={rows} />
      </VuiBox>
    </Card>
  );
}


export default function ActionsPrimary({ model, onRun, onBack }) {
  return (
    <VuiBox mb={3}>
      <ActionsTable model={model} onRun={onRun} onBack={onBack} />
    </VuiBox>
  );
}
