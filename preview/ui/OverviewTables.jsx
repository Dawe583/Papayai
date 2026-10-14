import Card from "@mui/material/Card";
import { Table as MuiTable, TableBody, TableContainer, TableRow } from "@mui/material";
import TimelineItem from "examples/Timeline/TimelineItem";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";
import { IoCalendar, IoDocumentText } from "react-icons/io5";

const jobStatuses = { ceka: "Waiting", dela: "In progress", hori: "Due now" };

function money(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

export function ProjectsCard({ model }) {
  const columns = [
    { name: "job", align: "left" },
    { name: "client", align: "left" },
    { name: "to invoice", align: "center" },
    { name: "status", align: "center" },
  ];

  return (
    <Card data-overview-projects sx={{ height: "100% !important", minWidth: 0, width: "100%" }}>
      <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb="32px">
        <VuiBox mb="auto">
          <VuiTypography color="white" variant="lg" mb="6px" gutterBottom>
            Projects
          </VuiTypography>
          <VuiBox display="flex" alignItems="center" lineHeight={0}>
            <VuiTypography variant="button" fontWeight="regular" color="text">
              {window.Etalon.data.cislo(model.jobCount)} active jobs
            </VuiTypography>
          </VuiBox>
        </VuiBox>
        <VuiButton component="a" href="#zakazky" data-go="zakazky" variant="text" color="white">
          Open jobs
        </VuiButton>
      </VuiBox>
      <TableContainer sx={{ width: "100%", maxWidth: "100%", overflowX: "auto" }}>
        <MuiTable aria-label="Active jobs" sx={{ minWidth: 520 }}>
          <VuiBox component="thead">
            <TableRow>
              {columns.map((column, index) => {
                const padding = index === 0 || index === columns.length - 1 ? 3 : 1;
                return (
                  <VuiBox
                    key={column.name}
                    component="th"
                    pt={1.5}
                    pb={1.25}
                    pl={column.align === "left" ? padding : 3}
                    pr={column.align === "right" ? padding : 3}
                    textAlign={column.align}
                    fontSize="xxs"
                    fontWeight="bold"
                    color="text"
                    opacity={0.7}
                    borderBottom={`1px solid ${colors.grey[700]}`}
                  >
                    {column.name.toUpperCase()}
                  </VuiBox>
                );
              })}
            </TableRow>
          </VuiBox>
          <TableBody>
            {model.jobs.map((job) => (
              <TableRow key={job.id}>
                <VuiBox component="td" p={1} borderBottom={`1px solid ${colors.grey[700]}`}>
                  <VuiBox
                    component="a"
                    href={`#zakazka:${job.id}`}
                    data-go="zakazka"
                    data-id={job.id}
                    display="flex"
                    alignItems="center"
                    py={0.5}
                    px={1}
                    sx={{ color: "white", textDecoration: "none" }}
                  >
                    <IoDocumentText size="20px" color={colors.info.main} aria-hidden="true" />
                    <VuiTypography pl="16px" color="white" variant="button" fontWeight="medium">
                      {job.name}
                    </VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiBox component="td" p={1} textAlign="left" borderBottom={`1px solid ${colors.grey[700]}`}>
                  <VuiTypography variant="button" fontWeight="regular" color="text">
                    {job.client || "No client linked"}
                  </VuiTypography>
                </VuiBox>
                <VuiBox component="td" p={1} textAlign="center" borderBottom={`1px solid ${colors.grey[700]}`}>
                  <VuiTypography variant="button" fontWeight="regular" color="text">
                    {money(job.toInvoice)}
                  </VuiTypography>
                </VuiBox>
                <VuiBox component="td" p={1} textAlign="center" borderBottom={`1px solid ${colors.grey[700]}`}>
                  <VuiTypography variant="button" fontWeight="regular" color="text">
                    {jobStatuses[job.status] || job.status}
                  </VuiTypography>
                </VuiBox>
              </TableRow>
            ))}
          </TableBody>
        </MuiTable>
      </TableContainer>
      {!model.jobs.length && (
        <VuiBox data-overview-empty-jobs mt={2}>
          <VuiTypography variant="caption" color="text" display="block">No active jobs.</VuiTypography>
          <VuiButton component="a" href="#nova" data-go="nova" variant="text" color="white" sx={{ mt: 1 }}>
            Create a job
          </VuiButton>
        </VuiBox>
      )}
      {model.jobCount > model.jobs.length && (
        <VuiTypography variant="caption" color="text" display="block" mt={2}>
          Showing {model.jobs.length} of {model.jobCount} active jobs.
        </VuiTypography>
      )}
    </Card>
  );
}

export function AgendaCard({ model }) {
  const events = model.agenda.items;
  return (
    <Card data-overview-agenda className="h-100">
      <VuiBox mb="16px">
        <VuiTypography variant="lg" fontWeight="bold" mb="5px" color="white">
          Orders overview
        </VuiTypography>
        <VuiBox mb={2}>
          <VuiTypography variant="button" color="text" fontWeight="regular">
            Next seven days
          </VuiTypography>
        </VuiBox>
      </VuiBox>
      <VuiBox>
        {events.length ? events.map((item, index) => (
          <VuiBox
            key={`${item.date}-${item.title}-${index}`}
            component="a"
            href={`#${item.route}${item.id ? `:${item.id}` : ""}`}
            data-go={item.route}
            data-id={item.id || undefined}
            aria-label={`${item.title}, ${item.date}`}
            sx={{ display: "block", color: "inherit", textDecoration: "none" }}
          >
            <TimelineItem
              icon={<IoCalendar size="16px" color={colors.info.main} />}
              title={item.title}
              dateTime={item.date}
              lastItem={index === events.length - 1}
            />
          </VuiBox>
        )) : (
          <VuiTypography variant="caption" color="text">
            Nothing scheduled in the next seven days.
          </VuiTypography>
        )}
      </VuiBox>
      <VuiButton component="a" href="#kalendar" data-go="kalendar" variant="text" color="white" sx={{ mt: 1 }}>
        Open calendar
      </VuiButton>
    </Card>
  );
}
