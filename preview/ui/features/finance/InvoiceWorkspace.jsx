import React, { useEffect, useRef, useState } from "react";
import { Button, Grid, MenuItem, Stack, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const TOUCH_TARGET = { minHeight: 44, minWidth: 44, textTransform: "none" };

function InvoicePanel({ title, children }) {
  return (
    <VisionCard
      component="section"
      aria-label={title}
      borderRadius="xl"
      shadow="xxl"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      height="100%"
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VisionCard>
  );
}

function InvoiceLines({ lines }) {
  if (!lines.length) return null;
  return (
    <VuiBox component="ul" aria-label="Invoice details" display="grid" gap={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
      {lines.map((line, index) => (
        <VuiBox key={line.key || `${line.label}-${index}`} component="li" display="flex" justifyContent="space-between" alignItems="baseline" gap={2} minWidth={0}>
          <VuiBox minWidth={0}>
            <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>{line.label}</VuiTypography>
            {line.detail && <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>{line.detail}</VuiTypography>}
          </VuiBox>
          {line.valueText && <VuiTypography variant="body2" color="white" sx={{ flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{line.valueText}</VuiTypography>}
        </VuiBox>
      ))}
    </VuiBox>
  );
}
function InvoicePaymentCode({ value }) {
  const host = useRef(null);
  const canDraw = typeof window !== "undefined" && typeof window.Etalon?.qr?.kresli === "function";

  useEffect(() => {
    if (!host.current || !value || !canDraw) return undefined;
    host.current.replaceChildren();
    window.Etalon.qr.kresli(host.current, value);
    for (const cell of host.current.children) {
      cell.style.display = "block";
      cell.style.backgroundColor = cell.classList.contains("on") ? "#101828" : "#ffffff";
    }
    return () => host.current?.replaceChildren();
  }, [value, canDraw]);

  if (!value || !canDraw) {
    return <VuiTypography role="status" variant="body2" color="text">QR payment is unavailable.</VuiTypography>;
  }

  return (
    <div
      ref={host}
      className="qr"
      role="img"
      aria-label="QR payment"
      style={{
        boxSizing: "border-box",
        width: 144,
        height: 144,
        margin: "0 auto",
        padding: 8,
        display: "grid",
        overflow: "hidden",
        backgroundColor: "#ffffff",
        border: "1px solid #d0d5dd",
        borderRadius: 3
      }}
    />
  );
}

function ManualInvoiceForm({ invoice, onCreate, onCancel, onNavigate, busy, error }) {
  const clients = Array.isArray(invoice.clients) ? invoice.clients : [];
  const [clientId, setClientId] = useState(clients[0]?.id || "");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(invoice.defaultDueDate || "");

  const submit = event => {
    event.preventDefault();
    onCreate?.({ klient: clientId, castka: amount, nazev: description, splatnost: dueDate });
  };

  return (
    <VuiBox component="section" aria-label="Invoice workspace" data-invoice-state="create" minWidth={0}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={8}>
          <InvoicePanel title="New invoice">
            <VuiBox component="form" onSubmit={submit} display="grid" gap={2}>
              <TextField
                select
                label="Client"
                value={clientId}
                onChange={event => setClientId(event.target.value)}
                required
                disabled={!clients.length || busy}
                fullWidth
                autoFocus
              >
                {clients.map(client => <MenuItem key={client.id} value={client.id}>{client.name}</MenuItem>)}
              </TextField>
              <TextField
                label="Amount (CZK)"
                type="number"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                inputProps={{ min: 1, step: 1 }}
                required
                disabled={busy}
                fullWidth
              />
              <TextField
                label="What for"
                value={description}
                onChange={event => setDescription(event.target.value)}
                inputProps={{ maxLength: 60 }}
                disabled={busy}
                fullWidth
              />
              <TextField
                label="Due date"
                type="date"
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
                InputLabelProps={{ shrink: true }}
                required
                disabled={busy}
                fullWidth
              />
              {error && <VuiTypography role="alert" variant="body2" color="error">{error}</VuiTypography>}
              {!clients.length && (
                <VuiBox role="status" display="grid" gap={1}>
                  <VuiTypography variant="body2" color="text">No clients yet. Add a client before issuing an invoice.</VuiTypography>
                  <Button type="button" onClick={() => onNavigate?.("klienti")} sx={{ justifySelf: "start", minHeight: 44 }}>
                    Add client
                  </Button>
                </VuiBox>
              )}
              <Stack direction={{ xs: "column-reverse", sm: "row" }} justifyContent="flex-end" spacing={1}>
                <Button type="button" onClick={onCancel} disabled={busy} sx={{ minHeight: 44 }}>Cancel</Button>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={busy || !clientId || !(Number(amount) > 0) || !dueDate}
                  sx={{ minHeight: 44 }}
                >
                  {busy ? "Issuing invoice..." : "Issue invoice"}
                </Button>
              </Stack>
            </VuiBox>
          </InvoicePanel>
        </Grid>
        <Grid item xs={12} md={4}>
          <InvoicePanel title="Issue safely">
            <VuiTypography variant="body2" color="text">
              Papayai requests the invoice number from the database. The invoice is created only after a number is issued.
            </VuiTypography>
            <VuiTypography variant="caption" color="text" display="block" mt={1}>
              The amount is the tax base; the saved VAT settings determine the total.
            </VuiTypography>
          </InvoicePanel>
        </Grid>
      </Grid>
    </VuiBox>
  );
}

function InvoiceState({ invoice, onIssue, onMarkPaid, onCopy, onPrint, onDelete, busy, deleteButtonRef }) {
  const isDraft = invoice.state === "draft";
  const isPaid = invoice.state === "paid";
  const title = isDraft ? "Invoice draft" : "Issued invoice";
  const action = isDraft ? onIssue : !isPaid ? onMarkPaid : undefined;
  const actionLabel = isDraft ? (busy ? "Issuing invoice..." : "Issue invoice") : "Mark paid";
  const emailHref = `mailto:?subject=${encodeURIComponent(`Invoice ${invoice.number || ""}`)}&body=${encodeURIComponent(invoice.shareText || "")}`;

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} md={8}>
        <InvoicePanel title={title}>
          <VuiBox display="grid" gap={2}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="flex-start" gap={2}>
              <VuiBox minWidth={0}>
                <VuiTypography component="h3" variant="h5" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>
                  {invoice.clientName || "Client unavailable"}
                </VuiTypography>
                {invoice.contextText && <VuiTypography variant="caption" color="text" display="block" mt={0.5}>{invoice.contextText}</VuiTypography>}
              </VuiBox>
              <VuiTypography variant="h5" color="white" fontWeight="bold" sx={{ flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                {invoice.amountText || "Amount unavailable"}
              </VuiTypography>
            </VuiBox>

            {invoice.number && <VuiTypography variant="body2" color="text">{invoice.number}</VuiTypography>}
            {!isDraft && invoice.stateLabel && (
              <VuiTypography component="span" variant="caption" color="text" data-invoice-status>
                {invoice.stateLabel}
              </VuiTypography>
            )}
            {invoice.dueText && <VuiTypography variant="caption" color="text">{invoice.dueText}</VuiTypography>}
            <InvoiceLines lines={Array.isArray(invoice.lines) ? invoice.lines : []} />
            <Stack direction={{ xs: "column", sm: "row" }} flexWrap="wrap" gap={1}>
              {typeof onCopy === "function" && (
                <Button type="button" onClick={() => onCopy(invoice.recordId)} sx={TOUCH_TARGET}>
                  Copy invoice details
                </Button>
              )}
              {typeof onPrint === "function" && (
                <Button type="button" onClick={onPrint} sx={TOUCH_TARGET}>Save as PDF</Button>
              )}
              {invoice.shareText && (
                <Button component="a" href={emailHref} sx={TOUCH_TARGET}>Send by email</Button>
              )}
            </Stack>
            {typeof action === "function" && (
              <Button
                type="button"
                variant="contained"
                disabled={busy || !invoice.recordId}
                onClick={() => action(invoice.recordId)}
                sx={{ ...TOUCH_TARGET, justifySelf: "start" }}
              >
                {actionLabel}
              </Button>
            )}
            {!isDraft && typeof onDelete === "function" && (
              <Button
                ref={deleteButtonRef}
                type="button"
                color="error"
                onClick={() => onDelete(invoice.recordId)}
                sx={{ ...TOUCH_TARGET, justifySelf: "start" }}
              >
                Delete invoice
              </Button>
            )}
          </VuiBox>
        </InvoicePanel>
      </Grid>
      <Grid item xs={12} md={4}>
        <InvoicePanel title="Payment details">
          <VuiBox display="grid" gap={1.5}>
            {invoice.paymentQr ? <InvoicePaymentCode value={invoice.paymentQr} /> : invoice.state !== "paid" ? <VuiTypography role="status" variant="body2" color="text">QR payment is unavailable.</VuiTypography> : null}
            {invoice.paymentText && <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>{invoice.paymentText}</VuiTypography>}
          </VuiBox>
        </InvoicePanel>
      </Grid>
    </Grid>
  );
}

export default function InvoiceWorkspace({
  invoice,
  onIssue,
  onCreate,
  onMarkPaid,
  onCopy,
  onPrint,
  onDelete,
  deleteButtonRef,
  onCancel,
  onNavigate,
  busy = false,
  error = ""
}) {
  if (!invoice || invoice.state === "unavailable") {
    return <VuiBox role="status" py={2}>Invoice data is unavailable.</VuiBox>;
  }

  if (invoice.state === "create") {
    return (
      <ManualInvoiceForm
        invoice={invoice}
        onCreate={onCreate}
        onCancel={onCancel}
        onNavigate={onNavigate}
        busy={busy}
        error={error}
      />
    );
  }

  if (invoice.state === "empty") {
    return (
      <VuiBox component="section" aria-label="Invoice workspace" data-invoice-state="empty">
        <InvoicePanel title="Invoice">
          <VuiBox role="status" display="grid" gap={1}>
            <VuiTypography variant="body2" color="white" fontWeight="medium">Nothing to invoice</VuiTypography>
            <VuiTypography variant="body2" color="text">No uninvoiced work remains for {invoice.clientName || "this job"}.</VuiTypography>
          </VuiBox>
        </InvoicePanel>
      </VuiBox>
    );
  }

  if (invoice.state !== "draft" && invoice.state !== "issued" && invoice.state !== "paid") {
    return <VuiBox role="status" py={2}>Invoice data is unavailable.</VuiBox>;
  }

  return (
    <VuiBox component="section" aria-label="Invoice workspace" data-invoice-state={invoice.state} minWidth={0}>
      <InvoiceState
        invoice={invoice}
        onIssue={onIssue}
        onMarkPaid={onMarkPaid}
        onCopy={onCopy}
        onPrint={onPrint}
        onDelete={onDelete}
        deleteButtonRef={deleteButtonRef}
        busy={busy}
      />
    </VuiBox>
  );
}
