import React, { useMemo, useState } from "react";
import {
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
  TableCell,
  TableContainer,
  TableHead,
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

function Surface({ title, children }) {
  return (
    <VuiBox
      component="section"
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      aria-labelledby="client-directory-title"
    >
      <VuiTypography id="client-directory-title" component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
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

function ClientTable({ rows }) {
  return (
    <TableContainer
      role="region"
      aria-label="Client records"
      sx={{ width: "100%", maxWidth: "100%", minWidth: 0, overflowX: "auto" }}
    >
      <Table
        aria-label="Client directory"
        size="small"
        sx={{
          width: "100%",
          tableLayout: "fixed",
          "& .MuiTableCell-root": { borderColor: "rgba(255, 255, 255, 0.12)", px: { xs: 0.75, sm: 1.5 } },
          "& .MuiTableHead-root .MuiTableCell-root": {
            color: visionColors.text,
            fontSize: "0.7rem",
            fontWeight: 700,
            letterSpacing: "0.04em",
            textTransform: "uppercase"
          },
          "& .MuiTableBody-root .MuiTableCell-root": { color: visionColors.white, overflowWrap: "anywhere" }
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ width: { xs: "46%", sm: "30%", md: "24%" } }}>Client</TableCell>
            <TableCell scope="col" sx={{ display: { xs: "none", sm: "table-cell" }, width: { sm: "26%", md: "22%" } }}>Contact</TableCell>
            <TableCell scope="col" sx={{ width: { xs: "25%", sm: "16%", md: "14%" } }}>Status</TableCell>
            <TableCell scope="col" align="right" sx={{ width: { xs: "29%", sm: "17%", md: "14%" } }}>Spent</TableCell>
            <TableCell scope="col" align="right" sx={{ display: { xs: "none", sm: "table-cell" }, width: { sm: "11%", md: "8%" } }}>Jobs</TableCell>
            <TableCell scope="col" sx={{ display: { xs: "none", md: "table-cell" }, width: "18%" }}>Last contact</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(client => (
            <TableRow key={client.id} hover data-client-row={client.id}>
              <TableCell>
                <VuiTypography variant="button" color="white" fontWeight="medium" display="block" sx={{ overflowWrap: "anywhere" }}>
                  {client.name || "Unnamed client"}
                </VuiTypography>
                {client.city && <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{client.city}</VuiTypography>}
              </TableCell>
              <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>
                <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
                  {client.email || client.contact || client.phone || client.web || "No contact yet"}
                </VuiTypography>
              </TableCell>
              <TableCell>
                <VuiTypography variant="caption" color="text">{clientStatus(client)}</VuiTypography>
              </TableCell>
              <TableCell align="right">
                <VuiTypography variant="caption" color="white" sx={{ overflowWrap: "anywhere" }}>{client.spentText}</VuiTypography>
              </TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>
                <VuiTypography variant="caption" color="text">{client.jobCount}</VuiTypography>
              </TableCell>
              <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                <VuiTypography variant="caption" color="text">{client.lastContactText || "No contact yet"}</VuiTypography>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default function ClientsWorkspace({ clients, onCreateClient }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const rows = clients?.rows || [];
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

  function createClient() {
    const cleanName = name.trim();
    if (!cleanName || !onCreateClient) return;
    const id = onCreateClient({ jmeno: cleanName, odkud: origin || "ručně" });
    if (!id) return;
    setDialogOpen(false);
    setFilter("all");
    updateSearch(cleanName);
  }

  return (
    <VuiBox component="div" sx={{ minWidth: 0 }}>
      <Surface title="Client directory">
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
            fullWidth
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
          ? <ClientTable rows={visible} />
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
