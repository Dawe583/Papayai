import { useState } from "react";
import { Button, Chip, Drawer, Grid, Stack } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

function Panel({ title, children, action }) {
  return (
    <VuiBox
      component="section"
      aria-label={title}
      bgColor="white"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      height="100%"
      sx={{ border: "1px solid #d0d5dd" }}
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

function Metric({ item }) {
  return (
    <VuiBox
      component="article"
      data-cash-value={item.key}
      bgColor="white"
      borderRadius="lg"
      sx={{ height: "100%", minHeight: 112, border: "1px solid #d0d5dd", p: 2 }}
    >
      <VuiTypography variant="caption" color="text" display="block" mb={1}>
        {item.label}
      </VuiTypography>
      <VuiTypography variant="h5" color="dark" fontWeight="bold">
        {item.valueText} CZK
      </VuiTypography>
    </VuiBox>
  );
}

function MoneyValue({ label, value }) {
  return (
    <VuiBox display="flex" justifyContent="space-between" alignItems="baseline" gap={2} py={0.75}>
      <VuiTypography variant="body2" color="text">{label}</VuiTypography>
      <VuiTypography variant="body2" color="dark" fontWeight="medium" sx={{ textAlign: "right" }}>{value} CZK</VuiTypography>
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
            <VuiTypography variant="caption" color="text">Twelve actual months beside the owner forecast.</VuiTypography>
          </VuiBox>
          <Button onClick={onClose} aria-label="Close annual sheet" sx={{ color: "text.secondary", "&:hover": { color: "text.primary" } }}>Close</Button>
        </Stack>

        <Grid container spacing={2}>
          <Grid item xs={12} md={4}>
            <Panel title={`Calendar year ${year?.year || ""}`}>
              <VuiTypography variant="h5" color="dark" fontWeight="bold" mb={1}>{year?.turnoverText || "Not recorded"} CZK</VuiTypography>
              <VuiTypography variant="caption" color="text" display="block" mb={2}>Paid invoice turnover for the calendar year.</VuiTypography>
              <MoneyValue label="Tax base" value={year?.baseText || "Not recorded"} />
              <MoneyValue label="VAT recorded" value={year?.vatText || "Not recorded"} />
              <MoneyValue label="VAT threshold" value={year?.limitText || "Not recorded"} />
              <MoneyValue label="Remaining to threshold" value={year?.remainingText || "Not recorded"} />
              {year?.exceeds && <VuiTypography role="status" variant="body2" color="warning">Recorded turnover is above the configured threshold.</VuiTypography>}
            </Panel>
          </Grid>
          <Grid item xs={12} md={8}>
            <Panel title="Twelve-month record">
              <Stack direction="row" spacing={1} mb={2}>
                <Button
                  aria-pressed={section === "income"}
                  variant={section === "income" ? "contained" : "text"}
                  sx={section === "income" ? undefined : { color: "text.secondary", "&:hover": { color: "text.primary" } }}
                  onClick={() => setSection("income")}
                >
                  Paid income
                </Button>
                <Button
                  aria-pressed={section === "forecast"}
                  variant={section === "forecast" ? "contained" : "text"}
                  sx={section === "forecast" ? undefined : { color: "text.secondary", "&:hover": { color: "text.primary" } }}
                  onClick={() => setSection("forecast")}
                >
                  Forecast balance
                </Button>
              </Stack>
              {section === "income" ? (
                <>
                  <VuiTypography variant="h5" color="dark" fontWeight="bold" mb={1}>{model?.annualIncomeTotalText || "Not recorded"} CZK</VuiTypography>
                  <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                    {actual.map(month => (
                      <VuiBox component="li" key={month.label} data-annual-month={month.label} display="flex" justifyContent="space-between" gap={2} py={0.75}>
                        <VuiTypography variant="body2" color="text">{month.label}</VuiTypography>
                        <VuiTypography variant="body2" color="dark" fontWeight="medium">{month.amountText} CZK</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </>
              ) : (
                <>
                  {!model?.hasBalance && <VuiTypography role="status" variant="body2" color="text" mb={1}>The account balance is not recorded; projected balances remain unknown.</VuiTypography>}
                  <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                    {forecast.map(month => (
                      <VuiBox component="li" key={month.label} data-forecast-month={month.label} display="flex" justifyContent="space-between" gap={2} py={0.75}>
                        <VuiTypography variant="body2" color="text">{month.label}</VuiTypography>
                        <VuiTypography variant="body2" color="dark" fontWeight="medium">{month.balanceText} CZK</VuiTypography>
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

export default function CashWorkspace({ model, onNavigate, onMarkPaid }) {
  const [annualOpen, setAnnualOpen] = useState(false);
  if (!model) return <VuiBox role="status" py={2}>Cash data is unavailable.</VuiBox>;

  const metrics = Array.isArray(model.metrics) ? model.metrics : [];
  const invoices = Array.isArray(model.invoices) ? model.invoices : [];
  const year = model.calendarYear;

  return (
    <VuiBox component="section" aria-label="Cash invoice ledger" data-cash-period={model.periodLabel || ""}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={2} mb={2.5}>
        <VuiBox>
          <VuiTypography component="h2" variant="h5" color="dark" fontWeight="bold">Invoice ledger</VuiTypography>
          <VuiTypography variant="caption" color="text">Collected, outstanding, and due in {model.periodLabel}.</VuiTypography>
        </VuiBox>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button variant="contained" onClick={() => setAnnualOpen(true)} aria-label="Open annual sheet">Annual sheet</Button>
          <Button variant="outlined" onClick={() => onNavigate?.("cashflow")} aria-label="Open Cashflow" sx={{ color: visionColors.dark, borderColor: visionColors.brand, "&:hover": { borderColor: visionColors.brand, backgroundColor: "rgba(0,117,255,0.04)" } }}>Cashflow</Button>
        </Stack>
      </Stack>

      <Grid container spacing={2}>
        <Grid item xs={12}>
          <Grid container spacing={1.5}>
            {metrics.map(item => <Grid item xs={12} sm={6} lg={3} key={item.key}><Metric item={item} /></Grid>)}
          </Grid>
        </Grid>
        <Grid item xs={12} lg={8} sx={{ minWidth: 0 }}>
          <Panel title="Issued invoices" action={<VuiTypography variant="caption" color="text">Outstanding: {model.openAmountText} CZK</VuiTypography>}>
            {!invoices.length ? (
              <VuiBox py={2}>
                <VuiTypography variant="h6" color="dark" fontWeight="medium">No invoices recorded</VuiTypography>
                <VuiTypography variant="body2" color="text">Invoices appear here after they are created in the existing billing flow.</VuiTypography>
              </VuiBox>
            ) : (
              <VuiBox sx={{ overflowX: "auto", maxWidth: "100%" }}>
                <table aria-label="Invoice ledger" style={{ borderCollapse: "collapse", minWidth: 680, width: "100%" }}>
                  <thead>
                    <tr>
                      {["Invoice", "Status", "Due date", "Tax base", "VAT", "Total", "Action"].map(label => (
                        <th key={label} scope="col" style={{ padding: "10px 8px", textAlign: label === "Invoice" ? "left" : "right" }}>
                          <VuiTypography variant="caption" color="text">{label}</VuiTypography>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map(invoice => (
                      <tr key={invoice.id} data-cash-invoice={invoice.id}>
                        <td style={{ padding: "12px 8px", borderTop: "1px solid rgba(16,24,40,0.08)" }}>
                          <VuiTypography variant="body2" color="dark" fontWeight="medium">{invoice.number}</VuiTypography>
                          <VuiTypography variant="caption" color="text" display="block">{invoice.client} · issued {invoice.issued}</VuiTypography>
                        </td>
                        <td style={{ padding: "12px 8px", textAlign: "right", borderTop: "1px solid rgba(16,24,40,0.08)" }}>
                          <Chip size="small" label={invoice.status} color={invoice.status === "Past due" ? "error" : invoice.paid ? "success" : "default"} />
                        </td>
                        <td style={{ padding: "12px 8px", textAlign: "right", borderTop: "1px solid rgba(16,24,40,0.08)" }}><VuiTypography variant="body2" color="text">{invoice.due}</VuiTypography></td>
                        <td style={{ padding: "12px 8px", textAlign: "right", borderTop: "1px solid rgba(16,24,40,0.08)" }}><VuiTypography variant="body2" color="text">{invoice.baseText}</VuiTypography></td>
                        <td style={{ padding: "12px 8px", textAlign: "right", borderTop: "1px solid rgba(16,24,40,0.08)" }}><VuiTypography variant="body2" color="text">{invoice.vatText}</VuiTypography></td>
                        <td style={{ padding: "12px 8px", textAlign: "right", borderTop: "1px solid rgba(16,24,40,0.08)" }}><VuiTypography variant="body2" color="dark" fontWeight="medium">{invoice.amountText}</VuiTypography></td>
                        <td style={{ padding: "12px 8px", textAlign: "right", borderTop: "1px solid rgba(16,24,40,0.08)" }}>
                          {!invoice.paid && <Button size="small" color="success" sx={{ color: visionColors.success, "&:hover": { color: visionColors.success } }} onClick={() => onMarkPaid?.(invoice.id)} aria-label={`Mark ${invoice.number} paid`}>Mark paid</Button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </VuiBox>
            )}
          </Panel>
        </Grid>
        <Grid item xs={12} lg={4} sx={{ minWidth: 0 }}>
          <Panel title={`Calendar-year turnover ${year?.year || ""}`}>
            <VuiTypography variant="h4" color="dark" fontWeight="bold" mb={0.5}>{year?.turnoverText || "Not recorded"} CZK</VuiTypography>
            <VuiTypography variant="caption" color="text" display="block" mb={2}>Only paid invoices count toward the calendar-year figure.</VuiTypography>
            <MoneyValue label="Tax base" value={year?.baseText || "Not recorded"} />
            <MoneyValue label="VAT on paid invoices" value={year?.vatText || "Not recorded"} />
            <MoneyValue label="Configured threshold" value={year?.limitText || "Not recorded"} />
            <MoneyValue label="Remaining to threshold" value={year?.remainingText || "Not recorded"} />
            {year?.exceeds && <VuiTypography role="status" variant="body2" color="warning" mt={1}>Recorded turnover is above the configured threshold.</VuiTypography>}
          </Panel>
        </Grid>
      </Grid>
      <AnnualSheet open={annualOpen} onClose={() => setAnnualOpen(false)} model={model} />
    </VuiBox>
  );
}
