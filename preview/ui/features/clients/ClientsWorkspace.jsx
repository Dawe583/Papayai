import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Card,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableContainer,
  TableRow,
  TextField
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const PAGE_SIZE = 30;
const CLIENT_ORIGINS = [
  ["doporučení", "Referral"],
  ["formulář na webu", "Web form"],
  ["osobně", "In person"],
  ["LinkedIn", "LinkedIn"],
  ["jinak", "Other"]
];
const CLIENT_FILTERS = [
  ["all", "All clients"],
  ["client", "Clients"],
  ["lead", "Leads"],
  ["lost", "Lost"]
];

function Surface({ title, children, headingRef }) {
  return (
    <Card
      component="section"
      aria-labelledby="client-directory-title"
      sx={{ minWidth: 0, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark }}
    >
      <VuiTypography ref={headingRef} id="client-directory-title" component="h2" tabIndex={-1} variant="lg" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

function clientStatus(client) {
  if (client.state === "lead") return "Lead";
  if (client.state === "ztraceny" || client.state === "lost") return "Lost";
  return "Client";
}

function matchesStatus(client, filter) {
  if (filter === "lead") return client.state === "lead";
  if (filter === "lost") return client.state === "ztraceny" || client.state === "lost";
  if (filter === "client") return client.state !== "lead" && client.state !== "ztraceny" && client.state !== "lost";
  return true;
}

function ClientTable({ rows, onOpenClient }) {
  const rowBorder = "1px solid #2d3748";
  const headerStyle = {
    pt: 1.5,
    pb: 1.25,
    color: visionColors.textOnDark,
    opacity: 0.7,
    fontSize: "0.7rem",
    fontWeight: "bold",
    textTransform: "uppercase",
    borderBottom: rowBorder
  };
  const cellStyle = { p: 1, borderBottom: rowBorder, color: visionColors.textOnDark };
  return (
    <TableContainer
      role="region"
      aria-label="Client records"
      sx={{ width: "100%", maxWidth: "100%", minWidth: 0, overflowX: "auto" }}
    >
      <Table aria-label="Client directory" size="small" sx={{ width: "100%", tableLayout: "fixed" }}>
        <VuiBox component="thead">
          <TableRow>
            <VuiBox component="th" scope="col" width={{ xs: "46%", sm: "30%", md: "24%" }} pl={3} pr={3} sx={headerStyle}>Client</VuiBox>
            <VuiBox component="th" scope="col" display={{ xs: "none", sm: "table-cell" }} width={{ sm: "26%", md: "22%" }} pl={1} pr={1} sx={headerStyle}>Contact</VuiBox>
            <VuiBox component="th" scope="col" width={{ xs: "25%", sm: "16%", md: "14%" }} pl={1} pr={1} sx={headerStyle}>Status</VuiBox>
            <VuiBox component="th" scope="col" width={{ xs: "29%", sm: "17%", md: "14%" }} textAlign="right" pl={3} pr={3} sx={headerStyle}>Spent</VuiBox>
            <VuiBox component="th" scope="col" display={{ xs: "none", sm: "table-cell" }} width={{ sm: "11%", md: "8%" }} textAlign="right" pl={3} pr={3} sx={headerStyle}>Jobs</VuiBox>
            <VuiBox component="th" scope="col" display={{ xs: "none", md: "table-cell" }} width="18%" pl={1} pr={1} sx={headerStyle}>Last contact</VuiBox>
          </TableRow>
        </VuiBox>
        <TableBody>
          {rows.map(client => (
            <TableRow key={client.id} hover data-client-row={client.id}>
              <VuiBox component="td" sx={cellStyle}>
                <Button
                  type="button"
                  id={`client-profile-${client.id}`}
                  variant="text"
                  color="primary"
                  aria-label={`Open ${client.name || "unnamed client"} client profile`}
                  onClick={() => onOpenClient?.(client.id)}
                  sx={{ minHeight: 44, maxWidth: "100%", justifyContent: "flex-start", px: 0, textAlign: "left", textTransform: "none" }}
                >
                  <VuiTypography variant="button" color="white" fontWeight="medium" display="block" sx={{ overflowWrap: "anywhere" }}>
                    {client.name || "Unnamed client"}
                  </VuiTypography>
                </Button>
                {client.city && <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>{client.city}</VuiTypography>}
              </VuiBox>
              <VuiBox component="td" display={{ xs: "none", sm: "table-cell" }} sx={cellStyle}>
                <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
                  {client.email || client.contact || client.phone || client.web || "No contact yet"}
                </VuiTypography>
              </VuiBox>
              <VuiBox component="td" sx={cellStyle}>
                <VuiTypography variant="caption" color="text">{clientStatus(client)}</VuiTypography>
              </VuiBox>
              <VuiBox component="td" textAlign="right" sx={cellStyle}>
                <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{client.spentText}</VuiTypography>
              </VuiBox>
              <VuiBox component="td" display={{ xs: "none", sm: "table-cell" }} textAlign="right" sx={cellStyle}>
                <VuiTypography variant="caption" color="text">{client.jobCount}</VuiTypography>
              </VuiBox>
              <VuiBox component="td" display={{ xs: "none", md: "table-cell" }} sx={cellStyle}>
                <VuiTypography variant="caption" color="text">{client.lastContactText || "No contact yet"}</VuiTypography>
              </VuiBox>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function DetailSection({ title, children }) {
  const headingId = "client-detail-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <Card component="section" aria-labelledby={headingId} sx={{ minWidth: 0, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark }}>
      <VuiTypography id={headingId} component="h3" variant="lg" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

function ClientDetailWorkspace({ client, requestedId, onBack, onNewJobForClient, onPromiseForClient, headingRef }) {
  const fields = client ? [
    ["Primary contact", client.contact],
    ["Email", client.email],
    ["Phone", client.phone],
    ["Website", client.web],
    ["City", client.city],
    ["Source", client.sourceText]
  ].filter(([, value]) => Boolean(value)) : [];
  const profileRows = client?.profile?.axes?.map((axis, index) => {
    const value = client.profile.values[index];
    return typeof value === "number" && Number.isFinite(value) ? [axis, value] : null;
  }).filter(Boolean) || [];

  return (
    <VuiBox
      component="section"
      aria-label="Client detail"
      data-client-detail-id={client?.id || requestedId}
      sx={{ minWidth: 0 }}
    >
      <Card component="header" aria-label="Client overview" sx={{ minWidth: 0, mb: 2, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark }}>
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap" mb={2}>
          <Button type="button" variant="outlined" color="white" onClick={onBack} sx={{ minHeight: 44 }}>
            Back to clients
          </Button>
          {client && onNewJobForClient && (
            <Button
              type="button"
              variant="contained"
              aria-label={`New job for ${client.name}`}
              onClick={() => onNewJobForClient(client.id)}
              sx={{ minHeight: 44 }}
            >
              New job
            </Button>
          )}
          {client && onPromiseForClient && (
            <Button
              type="button"
              variant="outlined"
              aria-label={`Promise for ${client.name}`}
              onClick={() => onPromiseForClient(client.id)}
              sx={{ minHeight: 44 }}
            >
              Promise something
            </Button>
          )}
        </VuiBox>
        <VuiTypography ref={headingRef} component="h2" tabIndex={-1} variant="h4" color="white" fontWeight="bold" mb={0.5}>
          {client?.name || "Client not found"}
        </VuiTypography>
        {client && <VuiTypography variant="body2" color="text">{clientStatus(client)}</VuiTypography>}
      </Card>
      {client ? (
        <VuiBox display="grid" gridTemplateColumns={{ xs: "minmax(0, 1fr)", lg: "minmax(0, 0.8fr) minmax(0, 1.2fr)" }} gap={2}>
          <VuiBox display="grid" gap={2} alignContent="start">
            <DetailSection title="Contact details">
              {fields.length
                ? fields.map(([label, value]) => (
                  <VuiBox key={label} display="flex" justifyContent="space-between" gap={2} mb={1}>
                    <VuiTypography variant="caption" color="text">{label}</VuiTypography>
                    <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere", textAlign: "right" }}>{value}</VuiTypography>
                  </VuiBox>
                ))
                : <VuiTypography variant="body2" color="text">No contact details saved.</VuiTypography>}
              <VuiTypography variant="caption" color="text" display="block" mt={1}>
                {client.tags.length ? `Tags: ${client.tags.join(", ")}` : "No tags"}
              </VuiTypography>
            </DetailSection>
            <DetailSection title="Client profile">
              {profileRows.length
                ? profileRows.map(([axis, value]) => (
                  <VuiBox key={axis} display="flex" justifyContent="space-between" gap={2} mb={1}>
                    <VuiTypography variant="body2" color="text">{axis}</VuiTypography>
                    <VuiTypography variant="body2" color="white" fontWeight="bold">{value}%</VuiTypography>
                  </VuiBox>
                ))
                : <VuiTypography variant="body2" color="text">Profile metrics are unavailable.</VuiTypography>}
            </DetailSection>
          </VuiBox>
          <DetailSection title="Activity">
            {client.timeline.length
              ? <VuiBox role="list" display="grid" gap={1.5}>
                {client.timeline.map((event, index) => (
                  <VuiBox key={`${event.type}-${event.id}-${event.date}-${event.time}-${index}`} role="listitem" display="grid" gap={0.25}>
                    <VuiTypography variant="body2" color="white">{event.title}</VuiTypography>
                    <VuiTypography variant="caption" color="text">{event.dateText || event.date}{event.time ? ` at ${event.time}` : ""}</VuiTypography>
                  </VuiBox>
                ))}
              </VuiBox>
              : <VuiTypography variant="body2" color="text">No recorded activity yet.</VuiTypography>}
          </DetailSection>
        </VuiBox>
      ) : (
        <VuiTypography variant="body2" color="text">This client is no longer available.</VuiTypography>
      )}
    </VuiBox>
  );
}

export default function ClientsWorkspace({ clients, selectedClientId, clientDetail, onOpenClient, onBack, onCreateClient, onNewJobForClient, onPromiseForClient }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const returnFocusId = useRef(null);
  const directoryHeadingRef = useRef(null);
  const detailHeadingRef = useRef(null);
  const rows = clients?.rows || [];

  useEffect(() => {
    if (selectedClientId) {
      detailHeadingRef.current?.focus();
      return;
    }
    if (!returnFocusId.current) return;
    const target = document.getElementById(returnFocusId.current) || directoryHeadingRef.current;
    target?.focus();
    returnFocusId.current = null;
  }, [selectedClientId]);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return rows.filter(client => {
      if (!matchesStatus(client, filter)) return false;
      if (!query) return true;
      const searchable = [client.name, client.contact, client.email, client.phone, client.web, client.city, ...(client.tags || [])]
        .filter(Boolean).join(" ").toLocaleLowerCase();
      return searchable.includes(query);
    });
  }, [filter, rows, search]);
  const visible = filtered.slice(0, visibleCount);

  function updateSearch(value) {
    setSearch(value);
    setVisibleCount(PAGE_SIZE);
  }

  function updateFilter(value) {
    setFilter(value);
    setVisibleCount(PAGE_SIZE);
  }

  function openCreateDialog() {
    setName("");
    setOrigin("");
    setDialogOpen(true);
  }

  function openClient(id) {
    returnFocusId.current = `client-profile-${id}`;
    onOpenClient?.(id);
  }

  function createClient() {
    const cleanName = name.trim();
    if (!cleanName || !onCreateClient) return;
    const id = onCreateClient({ jmeno: cleanName, odkud: origin || "ručně" });
    if (!id) return;
    setDialogOpen(false);
    setFilter("all");
    updateSearch(cleanName);
  }

  if (selectedClientId) {
    return <ClientDetailWorkspace client={clientDetail} requestedId={selectedClientId} onBack={onBack} onNewJobForClient={onNewJobForClient} onPromiseForClient={onPromiseForClient} headingRef={detailHeadingRef} />;
  }

  return (
    <VuiBox component="div" sx={{ minWidth: 0 }}>
      <Surface title="Client directory" headingRef={directoryHeadingRef}>
        <VuiBox display="flex" justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} flexDirection={{ xs: "column", sm: "row" }} gap={1.5} mb={2}>
          <VuiTypography variant="body2" color="text">
            {filtered.length} {filtered.length === 1 ? "client" : "clients"}
          </VuiTypography>
          <Button type="button" variant="contained" onClick={openCreateDialog} sx={{ minHeight: 44, alignSelf: { xs: "stretch", sm: "auto" } }}>
            New client
          </Button>
        </VuiBox>
        <VuiBox mb={2}>
          <VuiInput
            type="search"
            value={search}
            onChange={event => updateSearch(event.target.value)}
            placeholder="Search name, email, phone, web, tags, or city"
            inputProps={{ "aria-label": "Search clients" }}
            sx={{
              backgroundColor: "#fff !important",
              color: `${visionColors.dark} !important`,
              border: "1px solid #98a2b3",
              "& input": {
                backgroundColor: "#fff !important",
                color: `${visionColors.dark} !important`,
                "&::placeholder": {
                  color: `${visionColors.dark} !important`,
                  opacity: 0.65
                }
              }
            }}
          />
        </VuiBox>
        <VuiBox role="group" aria-label="Filter clients by status" display="flex" flexWrap="wrap" gap={1} mb={2}>
          {CLIENT_FILTERS.map(([value, label]) => (
            <Button
              key={value}
              type="button"
              variant={filter === value ? "contained" : "outlined"}
              aria-pressed={filter === value}
              onClick={() => updateFilter(value)}
              sx={{ minHeight: 44 }}
            >
              {label}
            </Button>
          ))}
        </VuiBox>
        {visible.length
          ? <ClientTable rows={visible} onOpenClient={openClient} />
          : <VuiBox py={3}>
            <VuiTypography variant="h6" color="white" mb={0.5}>{rows.length ? "Nobody matches" : "No clients yet"}</VuiTypography>
            <VuiTypography variant="body2" color="text" mb={2}>
              {rows.length ? "Change the search or client filter to see more records." : "Add a client to start the CRM directory."}
            </VuiTypography>
            {!rows.length && <Button type="button" variant="outlined" onClick={openCreateDialog} sx={{ minHeight: 44 }}>New client</Button>}
          </VuiBox>}
        {visible.length < filtered.length && (
          <VuiBox display="flex" justifyContent="center" mt={2}>
            <Button type="button" variant="outlined" onClick={() => setVisibleCount(count => count + PAGE_SIZE)} sx={{ minHeight: 44 }}>
              Show more clients
            </Button>
          </VuiBox>
        )}
      </Surface>
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm" aria-labelledby="new-client-title">
        <DialogTitle id="new-client-title">New client</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            required
            label="Client name"
            value={name}
            onChange={event => setName(event.target.value)}
            inputProps={{ maxLength: 60 }}
            sx={{ mt: 1.5, mb: 2 }}
          />
          <FormControl fullWidth>
            <InputLabel id="client-origin-label">Client origin</InputLabel>
            <Select
              labelId="client-origin-label"
              id="client-origin"
              value={origin}
              label="Client origin"
              onChange={event => setOrigin(event.target.value)}
            >
              <MenuItem value=""><em>Manual</em></MenuItem>
              {CLIENT_ORIGINS.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button type="button" onClick={() => setDialogOpen(false)} sx={{ minHeight: 44 }}>Cancel</Button>
          <Button type="button" variant="contained" onClick={createClient} disabled={!name.trim()} sx={{ minHeight: 44 }}>
            Create client
          </Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
