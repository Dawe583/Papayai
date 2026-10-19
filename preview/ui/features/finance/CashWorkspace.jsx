import { useRef, useState } from "react";
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Drawer, Grid, Stack } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";
import InvoiceWorkspace from "./InvoiceWorkspace.jsx";

const annualSheetControlSx = {
  color: theme => theme.palette.text.secondary,
  "&:hover": { color: theme => theme.palette.text.primary },
  "&:focus": { color: theme => theme.palette.text.primary },
  "@media (prefers-color-scheme: dark)": {
    color: visionColors.dark,
    "&:hover": { color: visionColors.dark },
    "&:focus": { color: visionColors.dark }
  }
};
const cashflowActionSx = {
  color: visionColors.dark,
  borderColor: visionColors.brand,
  "&:hover": {
    borderColor: visionColors.brand,
    backgroundColor: "rgba(0,117,255,0.04)"
  },
  "@media (prefers-color-scheme: dark)": {
    color: visionColors.brandOnDark,
    "&:hover": { color: visionColors.brandOnDark }
  }
};

function Panel({ title, children, action }) {
  return (
    <VuiBox
      component="section"
      aria-label={title}
      borderRadius={0}
      boxShadow="none"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      height="100%"
      sx={{ borderTop: "1px solid #d0d5dd", borderRadius: 0, backgroundColor: "transparent" }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} mb={2}>
        <VuiTypography component="h2" variant="button" color="dark" fontWeight="bold">
          {title}
        </VuiTypography>
        {action}
      </Stack>
      {children}
    </VuiBox>
  );
}

function ReceivablesPosition({ items, periodLabel }) {
  return (
    <VuiBox
      component="section"
      aria-label="Receivables position"
      sx={{ borderTop: "2px solid #344054", borderBottom: "1px solid #d0d5dd", py: { xs: 2, sm: 2.5 }, mb: 2 }}
    >
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "baseline" }} gap={0.5}>
        <VuiTypography component="h2" variant="button" color="dark" fontWeight="bold">
          Receivables position
        </VuiTypography>
        <VuiTypography variant="caption" color="dark">Cash collected and still to bill in {periodLabel}.</VuiTypography>
      </Stack>
      <VuiBox
        component="dl"
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
          m: 0,
          mt: 1,
          "& > div": { minWidth: 0, px: { xs: 1, sm: 2 }, py: 1.5, borderTop: { xs: "1px solid #d0d5dd", md: "none" } },
          "& > div:nth-of-type(even)": { borderLeft: { xs: "1px solid #d0d5dd", md: "none" } },
          "& > div + div": { borderLeft: { md: "1px solid #d0d5dd" } }
        }}
      >
        {items.map(item => (
          <VuiBox component="div" data-cash-value={item.key} key={item.key} bgColor="white">
            <VuiTypography component="dt" variant="caption" color="dark" display="block">
              {item.label}
            </VuiTypography>
            <VuiTypography
              component="dd"
              variant="body1"
              color="dark"
              fontWeight="bold"
              sx={{ m: 0, mt: 1, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}
            >
              {item.valueText} CZK
            </VuiTypography>
          </VuiBox>
        ))}
      </VuiBox>
    </VuiBox>
  );
}

function formatMoney(value) {
  if (value === null || value === undefined || value === "") return "Not recorded";
  if (value === "Not recorded" || value === "Unknown") return value;
  return `${value} CZK`;
}

function MoneyValue({ label, value }) {
  return (
    <VuiBox display="flex" justifyContent="space-between" alignItems="baseline" gap={2} py={0.75}>
      <VuiTypography variant="body2" color="dark">{label}</VuiTypography>
      <VuiTypography variant="body2" color="dark" fontWeight="medium" sx={{ textAlign: "right" }}>{formatMoney(value)}</VuiTypography>
    </VuiBox>
  );
}

function AnnualSheet({ open, onClose, model }) {
  const [section, setSection] = useState("income");
  const actual = Array.isArray(model?.annualIncome) ? model.annualIncome : [];
  const forecast = Array.isArray(model?.annualForecast) ? model.annualForecast : [];
  const year = model?.calendarYear;

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      sx={{ width: "100vw" }}
      PaperProps={{
        role: "dialog",
        "aria-labelledby": "annual-sheet-title",
        sx: {
          width: "100vw",
          maxWidth: "100vw",
          height: "auto",
          minHeight: 0,
          margin: 0,
          maxHeight: "min(86vh, 900px)",
          overflowY: "auto",
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)",
          backgroundColor: visionColors.white,
          backgroundImage: "none",
          border: "1px solid #d0d5dd",
          color: visionColors.dark
        }
      }}
    >
      <VuiBox sx={{ width: "min(100%, 1080px)", mx: "auto" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} mb={2}>
          <VuiBox>
            <VuiTypography id="annual-sheet-title" component="h2" variant="h5" color="dark" fontWeight="bold">
              Annual sheet
            </VuiTypography>
            <VuiTypography variant="caption" color="dark">Twelve actual months beside the owner forecast.</VuiTypography>
          </VuiBox>
          <Button onClick={onClose} aria-label="Close annual sheet" sx={annualSheetControlSx}>Close</Button>
        </Stack>

        <Grid container spacing={2}>
          <Grid item xs={12} md={4}>
            <Panel title={`Calendar year ${year?.year || ""}`}>
              <VuiTypography variant="h5" color="dark" fontWeight="bold" mb={1}>{formatMoney(year?.turnoverText)}</VuiTypography>
              <VuiTypography variant="caption" color="dark" display="block" mb={2}>Paid invoice turnover for the calendar year.</VuiTypography>
              <MoneyValue label="Tax base" value={year?.baseText} />
              <MoneyValue label="VAT recorded" value={year?.vatText} />
              <MoneyValue label="VAT threshold" value={year?.limitText} />
              <MoneyValue label="Remaining to threshold" value={year?.remainingText} />
              {year?.exceeds && <VuiTypography role="status" variant="body2" color="dark">Recorded turnover is above the configured threshold.</VuiTypography>}
            </Panel>
          </Grid>
          <Grid item xs={12} md={8}>
            <Panel title="Twelve-month record">
              <Stack direction="row" spacing={1} mb={2}>
                <Button
                  aria-pressed={section === "income"}
                  variant={section === "income" ? "contained" : "text"}
                  sx={section === "income" ? undefined : annualSheetControlSx}
                  onClick={() => setSection("income")}
                >
                  Paid income
                </Button>
                <Button
                  aria-pressed={section === "forecast"}
                  variant={section === "forecast" ? "contained" : "text"}
                  sx={section === "forecast" ? undefined : annualSheetControlSx}
                  onClick={() => setSection("forecast")}
                >
                  Forecast balance
                </Button>
              </Stack>
              {section === "income" ? (
                <>
                  <VuiTypography variant="h5" color="dark" fontWeight="bold" mb={1}>{formatMoney(model?.annualIncomeTotalText)}</VuiTypography>
                  <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                    {actual.map(month => (
                      <VuiBox component="li" key={month.label} data-annual-month={month.label} display="flex" justifyContent="space-between" gap={2} py={0.75}>
                        <VuiTypography variant="body2" color="dark">{month.label}</VuiTypography>
                        <VuiTypography variant="body2" color="dark" fontWeight="medium">{formatMoney(month.amountText)}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </>
              ) : (
                <>
                  {!model?.hasBalance && <VuiTypography role="status" variant="body2" color="dark" mb={1}>The account balance is not recorded; projected balances remain unknown.</VuiTypography>}
                  <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                    {forecast.map(month => (
                      <VuiBox component="li" key={month.label} data-forecast-month={month.label} display="flex" justifyContent="space-between" gap={2} py={0.75}>
                        <VuiTypography variant="body2" color="dark">{month.label}</VuiTypography>
                        <VuiTypography variant="body2" color="dark" fontWeight="medium">{formatMoney(month.balanceText)}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </>
              )}
            </Panel>
          </Grid>
        </Grid>
      </VuiBox>
    </Drawer>
  );
}

export default function CashWorkspace({ model, finance, onNavigate, onMarkPaid }) {
  const [annualOpen, setAnnualOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceTarget, setInvoiceTarget] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceError, setInvoiceError] = useState("");
  const [invoiceNotice, setInvoiceNotice] = useState("");
  const deleteTriggerRef = useRef(null);
  if (!model) return <VuiBox role="status" py={2}>Cash data is unavailable.</VuiBox>;

  const metrics = Array.isArray(model.metrics) ? model.metrics : [];
  const invoices = Array.isArray(model.invoices) ? model.invoices : [];
  const invoiceDrafts = Array.isArray(model.invoiceDrafts) ? model.invoiceDrafts : [];
  const year = model.calendarYear;
  const invoice = invoiceOpen ? finance?.ctiInvoice?.(invoiceTarget) : null;

  const openInvoice = target => {
    setInvoiceTarget(target ?? null);
    setInvoiceError("");
    setInvoiceNotice("");
    setDeleteOpen(false);
    setInvoiceOpen(true);
  };
  const closeInvoice = () => {
    if (invoiceBusy) return;
    setInvoiceOpen(false);
    setDeleteOpen(false);
    setInvoiceTarget(null);
    setInvoiceError("");
    setInvoiceNotice("");
  };
  const issueManualInvoice = async fields => {
    setInvoiceBusy(true);
    setInvoiceError("");
    setInvoiceNotice("");
    try {
      const result = await finance?.issueManualInvoice?.(fields);
      if (!result?.id) {
        setInvoiceError(result?.error || "The invoice was not issued.");
        return;
      }
      setInvoiceTarget(result.id);
      setInvoiceNotice("Invoice issued.");
    } catch (cause) {
      setInvoiceError(cause instanceof Error ? cause.message : "The invoice could not be issued.");
    } finally {
      setInvoiceBusy(false);
    }
  };
  const issueJobInvoice = async id => {
    setInvoiceBusy(true);
    setInvoiceError("");
    setInvoiceNotice("");
    try {
      const result = await finance?.issueJobInvoice?.(id);
      if (!result?.id) {
        setInvoiceError(result?.error || "The invoice was not issued.");
        return;
      }
      setInvoiceTarget(result.id);
      setInvoiceNotice("Invoice issued.");
    } catch (cause) {
      setInvoiceError(cause instanceof Error ? cause.message : "The invoice could not be issued.");
    } finally {
      setInvoiceBusy(false);
    }
  };
  const markInvoicePaid = id => {
    const marked = finance?.zaplatiFakturu?.(id);
    setInvoiceError(marked ? "" : "The invoice could not be marked paid.");
    setInvoiceNotice("");
  };
  const copyInvoiceDetails = async id => {
    const text = finance?.textFaktury?.(id);
    if (!text) {
      setInvoiceNotice("Invoice details are unavailable to copy.");
      return;
    }
    const clipboard = typeof navigator === "undefined" ? null : navigator.clipboard;
    if (typeof clipboard?.writeText !== "function") {
      setInvoiceNotice("Clipboard access is unavailable in this browser.");
      return;
    }
    try {
      await clipboard.writeText(text);
      setInvoiceNotice("Invoice details copied.");
    } catch {
      setInvoiceNotice("Invoice details could not be copied.");
    }
  };
  const requestInvoiceDelete = id => {
    if (!id) return;
    setInvoiceTarget(id);
    setInvoiceError("");
    setDeleteOpen(true);
  };
  const cancelInvoiceDelete = () => {
    setDeleteOpen(false);
    window.requestAnimationFrame(() => deleteTriggerRef.current?.focus());
  };
  const confirmInvoiceDelete = () => {
    const removed = finance?.smazFakturu?.(invoiceTarget);
    if (!removed) {
      setInvoiceError("The invoice could not be deleted.");
      setDeleteOpen(false);
      return;
    }
    setDeleteOpen(false);
    setInvoiceOpen(false);
    setInvoiceTarget(null);
    setInvoiceError("");
    setInvoiceNotice("");
  };
  const navigateFromInvoice = (route, id) => onNavigate?.(route, id);

  return (
    <VuiBox component="section" aria-label="Cash invoice ledger" data-cash-period={model.periodLabel || ""}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={2} mb={2.5}>
        <VuiBox>
          <VuiTypography component="h2" variant="h5" color="text" fontWeight="bold">Invoice ledger</VuiTypography>
          <VuiTypography variant="caption" color="text">Collected, outstanding, and due in {model.periodLabel}.</VuiTypography>
        </VuiBox>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button variant="contained" onClick={() => openInvoice(null)} sx={{ minHeight: 44 }}>New invoice</Button>
          <Button variant="contained" onClick={() => setAnnualOpen(true)} aria-label="Open annual sheet">Annual sheet</Button>
          <Button variant="outlined" onClick={() => onNavigate?.("cashflow")} aria-label="Open Cashflow" sx={cashflowActionSx}>Cashflow</Button>
        </Stack>
      </Stack>

      <ReceivablesPosition items={metrics} periodLabel={model.periodLabel} />
      <Grid container spacing={2}>
        <Grid item xs={12} lg={7} xl={8} sx={{ minWidth: 0 }}>
          <Panel title="Issued invoices" action={<VuiTypography variant="caption" color="dark">Outstanding: {model.openAmountText} CZK</VuiTypography>}>
            {!invoices.length ? (
              <VuiBox role="status" py={2}>
                <VuiTypography variant="h6" color="dark" fontWeight="medium">No invoices recorded</VuiTypography>
                <VuiTypography variant="body2" color="dark">Create an invoice here, or finish work to make it ready for billing.</VuiTypography>
              </VuiBox>
            ) : (
              <VuiBox component="ul" role="list" aria-label="Invoice records" display="grid" gap={1.5} sx={{ listStyle: "none", p: 0, m: 0, minWidth: 0 }}>
                {invoices.map(invoice => (
                  <VuiBox
                    component="li"
                    key={invoice.id}
                    data-cash-invoice={invoice.id}
                    sx={{ borderTop: "1px solid rgba(16,24,40,0.12)", borderRadius: 0, py: { xs: 1.5, sm: 2 }, minWidth: 0 }}
                  >
                    <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "flex-start" }} gap={1.5}>
                      <VuiBox minWidth={0} flex={1}>
                        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={1} mb={1}>
                          <VuiBox minWidth={0}>
                            <Button
                              type="button"
                              variant="text"
                              onClick={() => openInvoice(invoice.id)}
                              aria-label={`Open invoice ${invoice.number}`}
                              sx={{ minHeight: 44, minWidth: 44, p: 0, fontWeight: 700, textTransform: "none", color: visionColors.dark }}
                            >
                              {invoice.number}
                            </Button>
                            <VuiTypography variant="caption" color="dark" display="block" sx={{ overflowWrap: "anywhere" }}>
                              {invoice.client} · Issued {invoice.issued}
                            </VuiTypography>
                          </VuiBox>
                          <Chip size="small" label={invoice.status} color={invoice.status === "Past due" ? "error" : invoice.paid ? "success" : "default"} sx={{ color: invoice.status === "Past due" ? visionColors.white : visionColors.dark }} />
                        </Stack>
                        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1.5}>
                          <VuiTypography variant="caption" color="dark">Due {invoice.due}</VuiTypography>
                          <VuiTypography variant="caption" color="dark">Tax base {invoice.baseText} CZK</VuiTypography>
                          <VuiTypography variant="caption" color="dark">VAT {invoice.vatText} CZK</VuiTypography>
                          <VuiTypography variant="body2" color="dark" fontWeight="medium">Total {invoice.amountText} CZK</VuiTypography>
                        </Stack>
                      </VuiBox>
                      {!invoice.paid && (
                        <Button
                          size="small"
                          color="success"
                          sx={{ minHeight: 44, color: visionColors.success, backgroundColor: visionColors.dark, "&:hover, &:focus, &:active, &:active:focus, &:active:hover": { color: visionColors.success, backgroundColor: visionColors.dark, opacity: 1 } }}
                          onClick={() => onMarkPaid?.(invoice.id)}
                          aria-label={`Mark ${invoice.number} paid`}
                        >
                          Mark paid
                        </Button>
                      )}
                    </Stack>
                  </VuiBox>
                ))}
              </VuiBox>
            )}
          </Panel>
        </Grid>
        <Grid item xs={12} lg={5} xl={4} sx={{ minWidth: 0 }}>
          <Panel title="Ready to invoice">
            {!invoiceDrafts.length ? (
              <VuiBox role="status" py={2}>
                <VuiTypography variant="h6" color="dark" fontWeight="medium">No work is ready to invoice</VuiTypography>
                <VuiTypography variant="body2" color="dark">Completed work with an uninvoiced balance will appear here.</VuiTypography>
              </VuiBox>
            ) : (
              <VuiBox component="ul" role="list" display="grid" gap={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
                {invoiceDrafts.map(draft => (
                  <VuiBox
                    component="li"
                    key={draft.id}
                    data-invoice-job={draft.id}
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    flexWrap="wrap"
                    gap={2}
                    sx={{ borderTop: "1px solid rgba(16,24,40,0.08)", pt: 1.5, minWidth: 0 }}
                  >
                    <VuiBox minWidth={0}>
                      <VuiTypography variant="body2" color="dark" fontWeight="medium">{draft.title || `Job ${draft.jobNumber}`}</VuiTypography>
                      <VuiTypography variant="caption" color="dark" display="block">{draft.client} · {draft.baseText} CZK before VAT</VuiTypography>
                    </VuiBox>
                    <Stack direction="row" alignItems="center" gap={1}>
                      <VuiTypography variant="body2" color="dark" fontWeight="medium">{draft.amountText} CZK total</VuiTypography>
                      <Button
                        type="button"
                        variant="outlined"
                        onClick={() => openInvoice(draft.id)}
                        aria-label={`Prepare invoice for ${draft.jobNumber || draft.title}`}
                        sx={{ minHeight: 44, color: visionColors.dark, borderColor: visionColors.brand }}
                      >
                        Prepare invoice
                      </Button>
                    </Stack>
                  </VuiBox>
                ))}
              </VuiBox>
            )}
          </Panel>
        </Grid>
        <Grid item xs={12} lg={12} sx={{ minWidth: 0 }}>
          <Panel title={`Calendar-year turnover ${year?.year || ""}`}>
            <VuiTypography variant="h4" color="dark" fontWeight="bold" mb={0.5}>{formatMoney(year?.turnoverText)}</VuiTypography>
            <VuiTypography variant="caption" color="dark" display="block" mb={2}>Only paid invoices count toward the calendar-year figure.</VuiTypography>
            <MoneyValue label="Tax base" value={year?.baseText} />
            <MoneyValue label="VAT on paid invoices" value={year?.vatText} />
            <MoneyValue label="Configured threshold" value={year?.limitText} />
            <MoneyValue label="Remaining to threshold" value={year?.remainingText} />
            {year?.exceeds && <VuiTypography role="status" variant="body2" color="dark" mt={1}>Recorded turnover is above the configured threshold.</VuiTypography>}
          </Panel>
        </Grid>
      </Grid>
      <AnnualSheet open={annualOpen} onClose={() => setAnnualOpen(false)} model={model} />
      <Dialog
        open={invoiceOpen}
        onClose={() => deleteOpen ? cancelInvoiceDelete() : closeInvoice()}
        data-invoice-print-dialog={invoiceOpen ? "" : undefined}
        aria-labelledby={deleteOpen ? "delete-invoice-title" : "invoice-workspace-title"}
        fullWidth
        maxWidth={deleteOpen ? "xs" : "md"}
        scroll="paper"
      >
        <DialogTitle id={deleteOpen ? "delete-invoice-title" : "invoice-workspace-title"}>
          {deleteOpen ? "Delete invoice?" : "Invoice workspace"}
        </DialogTitle>
        <DialogContent dividers>
          {deleteOpen ? (
            <VuiBox role="alert" py={1}>
              <VuiTypography variant="body2" color="text">
                This permanently deletes invoice {invoice?.number || ""} for everyone who shares this database. This cannot be undone.
              </VuiTypography>
            </VuiBox>
          ) : (
            <>
              {invoiceError && invoice?.state !== "create" && (
                <VuiTypography role="alert" variant="body2" color="error" mb={1}>{invoiceError}</VuiTypography>
              )}
              {invoiceNotice && <VuiTypography role="status" variant="body2" color="success" mb={1}>{invoiceNotice}</VuiTypography>}
              <InvoiceWorkspace
                invoice={invoice}
                onIssue={issueJobInvoice}
                onCreate={issueManualInvoice}
                onMarkPaid={markInvoicePaid}
                onCopy={copyInvoiceDetails}
                onPrint={() => typeof window !== "undefined" && window.print()}
                onDelete={requestInvoiceDelete}
                onCancel={closeInvoice}
                onNavigate={navigateFromInvoice}
                busy={invoiceBusy}
                error={invoiceError}
                deleteButtonRef={deleteTriggerRef}
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          {deleteOpen ? (
            <>
              <Button onClick={cancelInvoiceDelete} sx={{ minHeight: 44 }}>Cancel</Button>
              <Button color="error" variant="contained" onClick={confirmInvoiceDelete} sx={{ minHeight: 44 }}>
                Delete invoice for everyone
              </Button>
            </>
          ) : (
            <Button onClick={closeInvoice} disabled={invoiceBusy} sx={{ minHeight: 44 }}>Close</Button>
          )}
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
