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
      sx={{ minWidth: 0, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark, "--vision-text-strong": visionColors.white }}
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

function contactAction(label, value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;
  if ((label === "Email" || label === "Primary contact") && /^[^\s@/?#]+@[^\s@/?#]+\.[^\s@/?#]+$/.test(text)) {
    return { href: `mailto:${encodeURIComponent(text).replace(/%40/gi, "@")}`, label: `Email ${text}` };
  }
  if (label === "Phone") {
    const number = text.replace(/[^\d+]/g, "");
    if (/^\+?\d{3,15}$/.test(number)) return { href: `tel:${number}`, label: `Call ${text}` };
  }
  if (label === "Website") {
    try {
      const url = new URL(text);
      if (url.protocol === "http:" || url.protocol === "https:") {
        return { href: url.href, label: `Visit ${text}` };
      }
    } catch {}
  }
  return null;
}

function ContactValue({ label, value }) {
  const action = contactAction(label, value);
  return action
    ? <VuiTypography component="a" href={action.href} variant="body2" color="white" aria-label={action.label}
      sx={{ minHeight: 44, display: "inline-flex", alignItems: "center", overflowWrap: "anywhere", textAlign: "right", textDecoration: "underline", textUnderlineOffset: "0.18em" }}>{value}</VuiTypography>
    : <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere", textAlign: "right" }}>{value}</VuiTypography>;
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
    <Card component="section" aria-labelledby={headingId} sx={{ minWidth: 0, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark, "--vision-text-strong": visionColors.white }}>
      <VuiTypography id={headingId} component="h3" variant="lg" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

function ClientDetailWorkspace({ client, requestedId, onBack, onUpdateClient, onUpdateAgreement, onLogActivity, onCreateContact, onUpdateContact, onRemoveContact, onNewJobForClient, onPromiseForClient, onOpenJob, headingRef }) {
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
  const [editOpen, setEditOpen] = useState(false);
  const [editDraft, setEditDraft] = useState(null);
  const [editError, setEditError] = useState("");
  const [activityType, setActivityType] = useState("note");
  const [activityNextStep, setActivityNextStep] = useState("");
  const [activityDueDate, setActivityDueDate] = useState("");
  const [activityNote, setActivityNote] = useState("");
  const [activityError, setActivityError] = useState("");
  const [contactDraft, setContactDraft] = useState({ jmeno: "", role: "", mail: "", tel: "" });
  const [contactError, setContactError] = useState("");
  const [editingContactId, setEditingContactId] = useState("");
  const [contactEditDraft, setContactEditDraft] = useState(null);
  const [contactEditError, setContactEditError] = useState("");
  const [contactToRemove, setContactToRemove] = useState(null);
  const [contactRemovalError, setContactRemovalError] = useState("");
  const [agreementDraft, setAgreementDraft] = useState({ sla: client?.sla || "", rating: String(client?.rating ?? 0) });
  const [agreementError, setAgreementError] = useState("");

  useEffect(() => {
    setAgreementDraft({ sla: client?.sla || "", rating: String(client?.rating ?? 0) });
    setAgreementError("");
  }, [client?.id, client?.sla, client?.rating]);

  function openContactRemoval(person) {
    setContactToRemove(person);
    setContactRemovalError("");
  }
  function closeContactRemoval() {
    setContactToRemove(null);
    setContactRemovalError("");
  }
  function confirmContactRemoval() {
    if (!client || !contactToRemove?.id || typeof onRemoveContact !== "function") {
      setContactRemovalError("This contact is no longer available. Refresh the client details.");
      return;
    }
    try {
      if (!onRemoveContact(client.id, contactToRemove.id)) {
        setContactRemovalError("This contact was already removed. Refresh the client details.");
        return;
      }
      closeContactRemoval();
    } catch {
      setContactRemovalError("Could not remove the contact. Check the connection and retry.");
    }
  }

  function openContactEdit(person) {
    setEditingContactId(person.id);
    setContactEditDraft({ jmeno: person.name || "", role: person.role || "", mail: person.email || "", tel: person.phone || "" });
    setContactEditError("");
  }
  function cancelContactEdit() {
    setEditingContactId("");
    setContactEditDraft(null);
    setContactEditError("");
  }
  function saveContactEdit(event, person) {
    event.preventDefault();
    if (!client || !person.id || typeof onUpdateContact !== "function" ||
        !onUpdateContact(client.id, person.id, contactEditDraft)) {
      setContactEditError("The contact was not saved. Check the details and try again.");
      return;
    }
    cancelContactEdit();
  }

  function saveAgreement(event) {
    event.preventDefault();
    const rating = Number(agreementDraft.rating);
    if (!client || !Number.isInteger(rating) || rating < 0 || rating > 5 ||
        typeof onUpdateAgreement !== "function" ||
        !onUpdateAgreement(client.id, { sla: agreementDraft.sla, hodnoceni: rating })) {
      setAgreementError("The agreement was not saved. Check the service level and rating.");
      return;
    }
    setAgreementError("");
  }

  function addContact(event) {
    event.preventDefault();
    if (!client || typeof onCreateContact !== "function" || !onCreateContact(client.id, contactDraft)) {
      setContactError("The contact was not saved. Check the details and try again.");
      return;
    }
    setContactDraft({ jmeno: "", role: "", mail: "", tel: "" });
    setContactError("");
  }
  function logActivity(event) {
    event.preventDefault();
    if (!client || typeof onLogActivity !== "function" ||
        !onLogActivity(client.id, activityNote, {
          type: activityType,
          nextStep: activityNextStep,
          dueDate: activityDueDate
        })) {
      setActivityError("The activity note was not saved. Check the note and try again.");
      return;
    }
    setActivityNote("");
    setActivityNextStep("");
    setActivityDueDate("");
    setActivityError("");
  }


  function openEdit() {
    if (!client) return;
    setEditDraft({
      name: client.name,
      contact: client.contact,
      email: client.email,
      phone: client.phone,
      website: client.web,
      city: client.city,
      tags: client.tags.join(", ")
    });
    setEditError("");
    setEditOpen(true);
  }

  function saveEdit(event) {
    event.preventDefault();
    if (!client || !editDraft || !onUpdateClient) return;
    const saved = onUpdateClient(client.id, {
      jmeno: editDraft.name,
      kontakt: editDraft.contact,
      mail: editDraft.email,
      tel: editDraft.phone,
      web: editDraft.website,
      mesto: editDraft.city,
      stitky: editDraft.tags.split(",")
    });
    if (!saved) {
      setEditError("The client profile was not saved. Check the values and try again.");
      return;
    }
    setEditOpen(false);
    setEditError("");
  }

  return (
    <VuiBox
      component="section"
      aria-label="Client detail"
      data-client-detail-id={client?.id || requestedId}
      sx={{ minWidth: 0 }}
    >
      <Card component="header" aria-label="Client overview" sx={{ minWidth: 0, mb: 2, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark, "--vision-text-strong": visionColors.white }}>
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap" mb={2}>
          <Button type="button" variant="outlined" color="white" onClick={onBack} sx={{ minHeight: 44 }}>
            Back to clients
          </Button>
          <VuiBox display="flex" alignItems="center" justifyContent="flex-end" gap={1} flexWrap="wrap">
            {client && onUpdateClient && (
              <Button type="button" variant="outlined" color="white" onClick={openEdit} sx={{ minHeight: 44 }}>
                Edit client
              </Button>
            )}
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
        </VuiBox>
        <VuiTypography ref={headingRef} component="h2" tabIndex={-1} variant="h4" color="white" fontWeight="bold" mb={0.5}>
          {client?.name || "Client not found"}
        </VuiTypography>
        {client && <VuiTypography variant="body2" color="text">{clientStatus(client)}</VuiTypography>}
      </Card>
      {client && (
        <DetailSection title="Open commitments">
          <VuiBox display="grid" gridTemplateColumns={{ xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))", xl: "repeat(6, minmax(0, 1fr))" }} gap={1}>
            {[
              ["Unpaid invoices", String(client.openItems.unpaidInvoices)],
              ["Overdue invoices", String(client.openItems.overdueInvoices)],
              ["Owed (CZK)", client.openItems.owedText],
              ["Open promises", String(client.openItems.openPromises)],
              ["Proposals out", String(client.openItems.outgoingProposals)],
              ["Proposal value (CZK)", client.openItems.outgoingProposalValueText]
            ].map(([label, value]) => (
              <VuiBox key={label} role="group" aria-label={label} display="grid" alignContent="space-between" gap={1}
                sx={{ minWidth: 0, minHeight: 76, p: 1.25, borderRadius: 1, backgroundColor: visionColors.body }}>
                <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{label}</VuiTypography>
                <VuiTypography variant="h6" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>{value}</VuiTypography>
              </VuiBox>
            ))}
          </VuiBox>
        </DetailSection>
      )}
      {client ? (
        <VuiBox display="grid" gridTemplateColumns={{ xs: "minmax(0, 1fr)", lg: "minmax(0, 0.8fr) minmax(0, 1.2fr)" }} gap={2}>
          <VuiBox display="grid" gap={2} alignContent="start">
            <DetailSection title="Contact details">
              {fields.length
                ? fields.map(([label, value]) => (
                  <VuiBox key={label} display="flex" justifyContent="space-between" alignItems="center" gap={2} mb={1}>
                    <VuiTypography variant="caption" color="text">{label}</VuiTypography>
                    <ContactValue label={label} value={value} />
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
            <DetailSection title="Agreement">
              <form aria-label="Edit client agreement" onSubmit={saveAgreement}>
                <VuiBox display="grid" gap={1.5}>
                  <TextField
                    fullWidth
                    label="Service level"
                    value={agreementDraft.sla}
                    onChange={event => setAgreementDraft(current => ({ ...current, sla: event.target.value }))}
                    inputProps={{ maxLength: 120 }}
                  />
                  <TextField
                    fullWidth
                    select
                    label="Client rating"
                    value={agreementDraft.rating}
                    onChange={event => setAgreementDraft(current => ({ ...current, rating: event.target.value }))}
                    SelectProps={{ native: true }}
                  >
                    <option value="0">Not rated</option>
                    {[1, 2, 3, 4, 5].map(rating => <option key={rating} value={String(rating)}>{rating} of 5</option>)}
                  </TextField>
                  {agreementError && <VuiTypography variant="caption" color="error" role="alert">{agreementError}</VuiTypography>}
                  <Button type="submit" variant="contained" sx={{ minHeight: 44, justifySelf: "start" }}>
                    Save agreement
                  </Button>
                </VuiBox>
              </form>
            </DetailSection>
            <DetailSection title="Related jobs">
              {client.jobs.length
                ? <VuiBox display="grid" gap={1}>
                  {client.jobs.map(job => (
                    <VuiBox
                      key={job.id}
                      data-client-job={job.id}
                      display="grid"
                      gridTemplateColumns="minmax(0, 1fr) auto"
                      alignItems="center"
                      gap={1}
                    >
                      <VuiBox sx={{ minWidth: 0 }}>
                        <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>
                          {[job.number, job.title].filter(Boolean).join(" ") || "Untitled job"}
                        </VuiTypography>
                        <VuiTypography variant="caption" color="text">
                          {[job.phaseLabel, job.priceText].filter(Boolean).join(" · ")}
                        </VuiTypography>
                      </VuiBox>
                      <Button
                        type="button"
                        variant="outlined"
                        aria-label={`Open job ${job.number} ${job.title}`.trim()}
                        onClick={() => onOpenJob?.(job.id)}
                        sx={{ minHeight: 44 }}
                      >
                        Open
                      </Button>
                    </VuiBox>
                  ))}
                </VuiBox>
                : <VuiTypography variant="body2" color="text">No jobs linked to this client.</VuiTypography>}
            </DetailSection>
            <DetailSection title="People">
              {client.people === null
                ? <VuiTypography variant="body2" color="text">People data is unavailable.</VuiTypography>
                : client.people.length
                  ? <VuiBox role="list" display="grid" gap={1.5}>
                    {client.people.map((person, index) => (
                      <VuiBox key={`${person.id}-${index}`} data-client-person={person.id} role="listitem" display="grid" gap={1} sx={{ minWidth: 0 }}>
                        <VuiBox display="grid" gridTemplateColumns="minmax(0, 1fr) auto" alignItems="start" gap={1}>
                          <VuiBox display="grid" gap={0.25} sx={{ minWidth: 0 }}>
                            <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>{person.name || "Unnamed contact"}</VuiTypography>
                            {person.role && <VuiTypography variant="caption" color="text">{person.role}</VuiTypography>}
                            {person.email && <ContactValue label="Email" value={person.email} />}
                            {person.phone && <ContactValue label="Phone" value={person.phone} />}
                          </VuiBox>
                          <VuiBox display="flex" flexDirection="column" gap={0.5}>
                            <Button type="button" variant="outlined" aria-label={`Edit ${person.name || "contact"}`} onClick={() => openContactEdit(person)} sx={{ minHeight: 44 }}>
                              Edit
                            </Button>
                            <Button type="button" color="error" variant="outlined" aria-label={`Remove ${person.name || "contact"}`} onClick={() => openContactRemoval(person)} sx={{ minHeight: 44 }}>
                              Remove
                            </Button>
                          </VuiBox>
                        </VuiBox>
                        {editingContactId === person.id && contactEditDraft && (
                          <form aria-label={`Edit contact person ${person.name || "contact"}`} onSubmit={event => saveContactEdit(event, person)}>
                            <VuiBox display="grid" gap={1.5}>
                              <TextField
                                fullWidth
                                required
                                label="Name"
                                value={contactEditDraft.jmeno}
                                onChange={event => setContactEditDraft(current => ({ ...current, jmeno: event.target.value }))}
                                inputProps={{ maxLength: 80 }}
                              />
                              <TextField
                                fullWidth
                                label="Role"
                                value={contactEditDraft.role}
                                onChange={event => setContactEditDraft(current => ({ ...current, role: event.target.value }))}
                                inputProps={{ maxLength: 80 }}
                              />
                              <TextField
                                fullWidth
                                type="email"
                                label="Email"
                                value={contactEditDraft.mail}
                                onChange={event => setContactEditDraft(current => ({ ...current, mail: event.target.value }))}
                                inputProps={{ maxLength: 120 }}
                              />
                              <TextField
                                fullWidth
                                type="tel"
                                label="Phone"
                                value={contactEditDraft.tel}
                                onChange={event => setContactEditDraft(current => ({ ...current, tel: event.target.value }))}
                                inputProps={{ maxLength: 40 }}
                              />
                              {contactEditError && <VuiTypography variant="caption" color="error" role="alert">{contactEditError}</VuiTypography>}
                              <VuiBox display="flex" gap={1} flexWrap="wrap">
                                <Button type="submit" variant="contained" sx={{ minHeight: 44 }}>Save contact</Button>
                                <Button type="button" onClick={cancelContactEdit} sx={{ minHeight: 44 }}>Cancel edit</Button>
                              </VuiBox>
                            </VuiBox>
                          </form>
                        )}
                      </VuiBox>
                    ))}
                  </VuiBox>
                  : <VuiTypography variant="body2" color="text">No contact persons saved.</VuiTypography>}
              <form aria-label="Add contact person" onSubmit={addContact}>
                <VuiBox display="grid" gap={1.5} mt={2}>
                  <TextField
                    fullWidth
                    required
                    label="Name"
                    value={contactDraft.jmeno}
                    onChange={event => setContactDraft(current => ({ ...current, jmeno: event.target.value }))}
                    inputProps={{ maxLength: 80 }}
                  />
                  <TextField
                    fullWidth
                    label="Role"
                    value={contactDraft.role}
                    onChange={event => setContactDraft(current => ({ ...current, role: event.target.value }))}
                    inputProps={{ maxLength: 80 }}
                  />
                  <TextField
                    fullWidth
                    type="email"
                    label="Email"
                    value={contactDraft.mail}
                    onChange={event => setContactDraft(current => ({ ...current, mail: event.target.value }))}
                    inputProps={{ maxLength: 120 }}
                  />
                  <TextField
                    fullWidth
                    type="tel"
                    label="Phone"
                    value={contactDraft.tel}
                    onChange={event => setContactDraft(current => ({ ...current, tel: event.target.value }))}
                    inputProps={{ maxLength: 40 }}
                  />
                  {contactError && <VuiTypography variant="caption" color="error" role="alert">{contactError}</VuiTypography>}
                  <Button type="submit" variant="contained" sx={{ minHeight: 44, justifySelf: "start" }}>
                    Add contact
                  </Button>
                </VuiBox>
              </form>
            </DetailSection>

          </VuiBox>
          <DetailSection title="Activity">
            <form onSubmit={logActivity}>
              <VuiBox display="grid" gap={1} mb={2}>
                <TextField
                  select
                  fullWidth
                  label="Activity type"
                  value={activityType}
                  onChange={event => setActivityType(event.target.value)}
                >
                  <MenuItem value="note">Note</MenuItem>
                  <MenuItem value="call">Call</MenuItem>
                  <MenuItem value="meeting">Meeting</MenuItem>
                  <MenuItem value="email">Email</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  required
                  label="Activity note"
                  value={activityNote}
                  onChange={event => setActivityNote(event.target.value)}
                  inputProps={{ maxLength: 500 }}
                />
                <TextField
                  fullWidth
                  label="Next step"
                  value={activityNextStep}
                  onChange={event => setActivityNextStep(event.target.value)}
                  inputProps={{ maxLength: 120 }}
                />
                <TextField
                  fullWidth
                  type="date"
                  label="Follow-up date"
                  value={activityDueDate}
                  onChange={event => setActivityDueDate(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
                {activityError && <VuiTypography variant="caption" color="error" role="alert">{activityError}</VuiTypography>}
                <Button type="submit" variant="contained" disabled={!activityNote.trim()} sx={{ minHeight: 44, justifySelf: "start" }}>
                  Log activity
                </Button>
              </VuiBox>
            </form>
            {client.timeline.length
              ? <VuiBox role="list" display="grid" gap={1.5}>
                {client.timeline.map((event, index) => (
                  <VuiBox key={`${event.type}-${event.id}-${event.date}-${event.time}-${index}`} role="listitem" display="grid" gap={0.25}>
                    <VuiTypography variant="body2" color="white">{event.title}</VuiTypography>
                    <VuiTypography variant="caption" color="text">{event.dateText || event.date}{event.time ? ` at ${event.time}` : ""}</VuiTypography>
                    {event.nextStep && <VuiTypography variant="caption" color="text">Next step: {event.nextStep}{event.nextDate ? ` by ${event.nextDate}` : ""}</VuiTypography>}
                  </VuiBox>
                ))}
              </VuiBox>
              : <VuiTypography variant="body2" color="text">No recorded activity yet.</VuiTypography>}
          </DetailSection>
        </VuiBox>
      ) : (
        <VuiTypography variant="body2" color="text">This client is no longer available.</VuiTypography>
      )}
      <Dialog open={editOpen} onClose={() => setEditOpen(false)} fullWidth maxWidth="sm" aria-labelledby="edit-client-title">
        <form onSubmit={saveEdit}>
          <DialogTitle id="edit-client-title">Edit {client?.name || "client"}</DialogTitle>
          <DialogContent sx={{ display: "grid", gap: 2, pt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              required
              label="Client name"
              value={editDraft?.name || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, name: event.target.value }))}
              inputProps={{ maxLength: 60 }}
            />
            <TextField fullWidth label="Primary contact" value={editDraft?.contact || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, contact: event.target.value }))}
              inputProps={{ maxLength: 120 }} />
            <TextField fullWidth type="email" label="Email" value={editDraft?.email || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, email: event.target.value }))}
              inputProps={{ maxLength: 254 }} />
            <TextField fullWidth label="Phone" value={editDraft?.phone || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, phone: event.target.value }))}
              inputProps={{ maxLength: 80 }} />
            <TextField fullWidth label="Website" placeholder="example.com" value={editDraft?.website || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, website: event.target.value }))}
              inputProps={{ maxLength: 500 }} />
            <TextField fullWidth label="City" value={editDraft?.city || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, city: event.target.value }))}
              inputProps={{ maxLength: 80 }} />
            <TextField
              fullWidth
              label="Tags (comma separated)"
              value={editDraft?.tags || ""}
              onChange={event => setEditDraft(draft => ({ ...draft, tags: event.target.value }))}
              helperText="Separate tags with commas. Leave empty to clear all tags."
            />
            {editError && <VuiTypography variant="caption" color="error" role="alert">{editError}</VuiTypography>}
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button type="button" onClick={() => setEditOpen(false)} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={!editDraft?.name.trim()} sx={{ minHeight: 44 }}>
              Save changes
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      <Dialog
        open={Boolean(contactToRemove)}
        onClose={closeContactRemoval}
        fullWidth
        maxWidth="xs"
        aria-labelledby="remove-client-contact-title"
        aria-describedby="remove-client-contact-description"
      >
        <DialogTitle id="remove-client-contact-title">Remove contact {contactToRemove?.name || "contact"}</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <VuiTypography id="remove-client-contact-description" variant="body2" color="text">
            This removes only the contact person. The client and its work stay.
          </VuiTypography>
          {contactRemovalError && <VuiTypography variant="caption" color="error" role="alert">{contactRemovalError}</VuiTypography>}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button type="button" onClick={closeContactRemoval} sx={{ minHeight: 44 }}>Keep contact</Button>
          <Button type="button" color="error" variant="contained" onClick={confirmContactRemoval} sx={{ minHeight: 44 }}>
            Remove contact
          </Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}

export default function ClientsWorkspace({ clients, selectedClientId, clientDetail, onOpenClient, onBack, onCreateClient, onUpdateClient, onUpdateAgreement, onLogActivity, onCreateContact, onUpdateContact, onRemoveContact, onNewJobForClient, onPromiseForClient, onOpenJob }) {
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
    return <ClientDetailWorkspace client={clientDetail} requestedId={selectedClientId} onBack={onBack} onUpdateClient={onUpdateClient} onUpdateAgreement={onUpdateAgreement} onLogActivity={onLogActivity} onCreateContact={onCreateContact} onUpdateContact={onUpdateContact} onRemoveContact={onRemoveContact} onNewJobForClient={onNewJobForClient} onPromiseForClient={onPromiseForClient} onOpenJob={onOpenJob} headingRef={detailHeadingRef} />;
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
