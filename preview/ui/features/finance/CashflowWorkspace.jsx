import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, Stack, Switch, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";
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
      sx={{ borderTop: "1px solid #d0d5dd", backgroundColor: "transparent" }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} mb={2}>
        <VuiTypography component="h2" variant="button" color="dark" fontWeight="bold">{title}</VuiTypography>
        {action}
      </Stack>
      {children}
    </VuiBox>
  );
}

function Amount({ label, value, emphasis = false }) {
  return (
    <VuiBox display="flex" justifyContent="space-between" alignItems="baseline" gap={2} py={0.75}>
      <VuiTypography variant="body2" color="dark">{label}</VuiTypography>
      <VuiTypography variant="body2" color="dark" fontWeight={emphasis ? "bold" : "medium"} sx={{ textAlign: "right" }}>{value} CZK</VuiTypography>
    </VuiBox>
  );
}

function SubscriptionDialog({ open, onClose, onAdd, initialDate }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [nextDate, setNextDate] = useState(initialDate || "");
  const [note, setNote] = useState("");
  const submit = event => {
    event.preventDefault();
    const result = onAdd?.({ nazev: name, castka: Number(amount), dalsi: nextDate, poznamka: note });
    if (!result) return;
    setName("");
    setAmount("");
    setNextDate(initialDate || "");
    setNote("");
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="subscription-dialog-title">
      <form onSubmit={submit}>
        <DialogTitle id="subscription-dialog-title">New subscription</DialogTitle>
        <DialogContent>
          <Stack spacing={2} pt={1}>
            <TextField label="Subscription name" value={name} onChange={event => setName(event.target.value)} required autoFocus fullWidth />
            <TextField label="Monthly amount" type="number" value={amount} onChange={event => setAmount(event.target.value)} inputProps={{ min: 1, step: 1 }} required fullWidth />
            <TextField label="Next date" type="date" value={nextDate} onChange={event => setNextDate(event.target.value)} InputLabelProps={{ shrink: true }} required fullWidth />
            <TextField label="Note" value={note} onChange={event => setNote(event.target.value)} multiline minRows={2} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!name.trim() || !(Number(amount) > 0) || !nextDate}>Add subscription</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function CashflowWorkspace({ model, actions }) {
  const [addOpen, setAddOpen] = useState(false);
  const [removeId, setRemoveId] = useState(null);
  const [reminderId, setReminderId] = useState(null);
  if (!model) return <VuiBox role="status" py={2}>Cashflow data is unavailable.</VuiBox>;

  const subscriptions = Array.isArray(model.subscriptions) ? model.subscriptions : [];
  const overdue = Array.isArray(model.overdue) ? model.overdue : [];
  const reminder = overdue.find(item => item.id === reminderId);
  const removeTarget = subscriptions.find(item => item.id === removeId);
  const dueItems = [
    ...subscriptions.map(item => ({
      kind: "subscription",
      item,
      sortDate: item.nextDate === "Not recorded" ? "" : item.rawNextDate
    })),
    ...overdue.map(item => ({
      kind: "invoice",
      item,
      sortDate: item.dueDate === "Not recorded" ? "" : item.rawDueDate
    }))
  ].sort((left, right) => (left.sortDate || "9999-12-31").localeCompare(right.sortDate || "9999-12-31"));
  return (
    <VuiBox component="section" aria-label="Cashflow obligations">
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={2} mb={2.5}>
        <VuiBox>
          <VuiTypography component="h2" variant="h5" color="dark" fontWeight="bold">Recurring obligations</VuiTypography>
          <VuiTypography variant="caption" color="dark">Manage recurring costs, invoice follow-up, and VAT settings.</VuiTypography>
        </VuiBox>
        <Button variant="contained" onClick={() => setAddOpen(true)} aria-label="Add subscription">Add subscription</Button>
      </Stack>

      <Grid container spacing={2}>
        <Grid item xs={12} lg={4}>
          <Panel title="Monthly commitments">
            <VuiTypography variant="caption" color="dark" display="block" mb={1}>Recurring retainer income and recorded recurring costs.</VuiTypography>
            <Amount label="Retainer income" value={model.recurring.incomeText} />
            <Amount label="Recurring costs" value={model.recurring.expensesText} />
            <VuiBox sx={{ borderTop: "1px solid #d0d5dd", mt: 1, pt: 1 }}>
              <Amount label="Difference" value={model.recurring.balanceText} emphasis />
            </VuiBox>
          </Panel>
        </Grid>
        <Grid item xs={12} lg={8}>
          <Panel
            title="Due ledger"
            action={<VuiTypography variant="caption" color="dark">{subscriptions.length} recurring · {overdue.length} overdue</VuiTypography>}
          >
            {!subscriptions.length && (
              <VuiTypography variant="caption" color="dark" display="block" mb={1}>
                No recurring subscriptions recorded. Add one to track its next date.
              </VuiTypography>
            )}
            {!dueItems.length ? (
              <VuiTypography variant="body2" color="dark">No upcoming subscriptions or overdue invoices.</VuiTypography>
            ) : (
              <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {dueItems.map(({ kind, item }) => {
                  const subscription = kind === "subscription" ? item : null;
                  const invoice = kind === "invoice" ? item : null;
                  const entryName = subscription?.name || `${invoice.number} · ${invoice.client}`;
                  const entryDate = subscription?.nextDate || invoice.dueDate;
                  const entryDateTime = subscription ? subscription.rawNextDate : invoice.rawDueDate;

                  return (
                    <VuiBox
                      component="li"
                      key={`${kind}-${item.id}`}
                      data-due-entry={kind}
                      data-subscription-id={subscription?.id}
                      data-overdue-invoice={invoice?.id}
                      display="grid"
                      gridTemplateColumns={{ xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) auto" }}
                      alignItems="center"
                      gap={1.5}
                      py={1.5}
                      sx={{ borderTop: "1px solid rgba(16,24,40,0.12)" }}
                    >
                      <VuiBox minWidth={0}>
                        <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={1} flexWrap="wrap">
                          <VuiTypography variant="caption" color={invoice ? "error" : "dark"} fontWeight="medium">
                            {invoice ? `${invoice.daysLate} days past due` : "Recurring commitment"}
                          </VuiTypography>
                          <VuiTypography component="time" dateTime={entryDateTime || undefined} variant="caption" color="dark">
                            {entryDate}
                          </VuiTypography>
                        </Stack>
                        <VuiTypography variant="body2" color="dark" fontWeight="medium">{entryName}</VuiTypography>
                        <VuiTypography variant="caption" color="dark" display="block">
                          {subscription ? `${subscription.amountText} CZK / month` : `${invoice.amountText} CZK · reminder ${invoice.reminderStage}/2`}
                        </VuiTypography>
                        {invoice && <VuiTypography component="p" variant="body2" color="dark" sx={{ mt: 1, whiteSpace: "pre-wrap" }}>{invoice.reminderDraft}</VuiTypography>}
                      </VuiBox>
                      <Stack direction={{ xs: "row", sm: "column" }} justifyContent="flex-end" flexWrap="wrap" spacing={1}>
                        {subscription ? (
                          <>
                            <Button size="small" sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }} onClick={() => actions?.advanceSubscription?.(subscription.id)} aria-label={`Advance next date for ${subscription.name}`}>Advance next date</Button>
                            <Button size="small" sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }} onClick={() => setRemoveId(subscription.id)} aria-label={`Remove ${subscription.name}`}>Remove</Button>
                          </>
                        ) : invoice.reminderStage < 2
                          ? <Button size="small" sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }} onClick={() => setReminderId(invoice.id)} aria-label="Mark reminder sent">Mark reminder sent</Button>
                          : <VuiTypography variant="caption" color="dark">Two reminders recorded</VuiTypography>}
                      </Stack>
                    </VuiBox>
                  );
                })}
              </VuiBox>
            )}
          </Panel>
        </Grid>
        <Grid item xs={12}>
          <Panel title="VAT and payment structure">
            <FormControlLabel
              control={<Switch checked={model.vat.payer} onChange={() => actions?.toggleVat?.()} inputProps={{ "aria-label": "VAT payer" }} />}
              label={<VuiTypography variant="body2" color="dark">{model.vat.payer ? "VAT payer recorded" : "Not recorded as a VAT payer"}</VuiTypography>}
            />
            <VuiTypography variant="caption" color="dark" display="block" mb={1}>This changes the stored VAT setting and recalculates shared outflow; it does not file a return.</VuiTypography>
            <Amount label="VAT outflow" value={model.vat.dueText} />
            <Amount label="Outflow without VAT" value={model.vat.operatingOutflowText} />
            <Amount label="Outflow with VAT" value={model.vat.totalOutflowText} />
            <VuiBox sx={{ borderTop: "1px solid #d0d5dd", mt: 1, pt: 1 }}>
              <Amount label="Recorded deposits" value={model.advances.depositsText || model.advances.deposits.toLocaleString("en-US")} />
              <Amount label="Recorded balances" value={model.advances.balancesText || model.advances.balances.toLocaleString("en-US")} />
            </VuiBox>
            {model.advances.aging.length > 0 && (
              <VuiTypography variant="caption" color="dark" display="block" mt={1}>
                {model.advances.aging.length} first invoices are over 14 days old without a later invoice.
              </VuiTypography>
            )}
          </Panel>
        </Grid>
      </Grid>

      <SubscriptionDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={actions?.addSubscription} initialDate={model.today} />
      <Dialog open={Boolean(removeTarget)} onClose={() => setRemoveId(null)} aria-labelledby="remove-subscription-title">
        <DialogTitle id="remove-subscription-title">Remove subscription?</DialogTitle>
        <DialogContent><VuiTypography variant="body2">Remove {removeTarget?.name || "this subscription"} from recurring commitments?</VuiTypography></DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoveId(null)} sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }}>Cancel</Button>
          <Button onClick={() => { actions?.removeSubscription?.(removeTarget.id); setRemoveId(null); }} sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }}>Remove subscription</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(reminder)} onClose={() => setReminderId(null)} aria-labelledby="record-reminder-title">
        <DialogTitle id="record-reminder-title">Record reminder</DialogTitle>
        <DialogContent>
          <VuiTypography variant="body2" mb={1}>Only continue if you sent this reminder yourself. Papayai does not send email.</VuiTypography>
          <VuiTypography variant="body2" color="dark">{reminder?.number} · {reminder?.amountText} CZK</VuiTypography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReminderId(null)} sx={{ color: visionColors.dark, "&:hover": { color: visionColors.dark } }}>Cancel</Button>
          <Button variant="contained" onClick={() => { actions?.recordReminder?.(reminder.id); setReminderId(null); }}>I sent it</Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
