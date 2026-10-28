import { useEffect, useRef, useState } from "react";
import { Alert, Card, CardContent } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import SignInWorkspace from "./SignInWorkspace";

const AUTH_ERRORS = Object.freeze({
  invalid_credentials: "Email or password is incorrect.",
  email_not_confirmed: "Confirm your email from the message we sent, then sign in.",
  validation_failed: "Enter a valid email address and password.",
  over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
  over_email_send_rate_limit: "Too many email requests. Wait a minute and try again.",
  otp_expired: "This reset link has expired. Request a new one.",
  access_denied: "This reset link can no longer be used. Request a new one.",
  weak_password: "Choose a stronger password with more characters.",
  same_password: "Choose a password you have not used on this account."
});

function authError(error, fallback) {
  return AUTH_ERRORS[error?.kod] || fallback;
}

function recordCount(value) {
  const count = Number(value);
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
  return `${new Intl.NumberFormat("en-US").format(safeCount)} ${safeCount === 1 ? "record" : "records"}`;
}

export default function AuthWorkspace({ snapshot, auth, sync, onAuthenticated }) {
  const account = snapshot.ucet;
  const [mode, setMode] = useState(account.recovery.required ? "change-password" : "sign-in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(account.recovery.message
    ? "This reset link has expired or is incomplete. Request a new one."
    : "");
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [syncState, setSyncState] = useState("idle");
  const [syncOffer, setSyncOffer] = useState(null);
  const [syncError, setSyncError] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncRetry, setSyncRetry] = useState(0);
  const [restoreAvailable, setRestoreAvailable] = useState(false);
  const [restoreNotice, setRestoreNotice] = useState("");
  const signedInAtMount = useRef(account.prihlasen);
  const firstSyncAttempt = useRef("");
  const onAuthenticatedRef = useRef(onAuthenticated);
  onAuthenticatedRef.current = onAuthenticated;

  useEffect(() => {
    if (!account.prihlasen || !account.uzivatel.uid) return;
    if (signedInAtMount.current && syncRetry === 0) return;

    const attempt = `${account.uzivatel.uid}:${syncRetry}`;
    if (firstSyncAttempt.current === attempt) return;
    firstSyncAttempt.current = attempt;
    let active = true;
    setSyncState("checking");
    setSyncOffer(null);
    setSyncError("");

    Promise.resolve().then(() => sync.firstOffer()).then(offer => {
      if (!active) return;
      if (offer) {
        setSyncOffer(offer);
        setSyncState("choice");
      } else {
        setSyncState("complete");
        onAuthenticatedRef.current?.();
      }
    }).catch(() => {
      if (!active) return;
      setSyncError("Papayai could not check your database before opening the workspace. No local data was replaced. Retry the check before continuing.");
      setSyncState("error");
    });

    return () => { active = false; };
  }, [account.prihlasen, account.uzivatel.uid, sync, syncRetry]);

  useEffect(() => {
    if (account.recovery.required) {
      setMode("change-password");
      setError("");
      setNotice("");
    } else if (account.recovery.message) {
      setMode("recover");
      setError("");
      setNotice("This reset link has expired or is incomplete. Request a new one.");
    }
  }, [account.recovery.required, account.recovery.message]);

  async function signIn({ email, password }) {
    setBusy(true);
    setError("");
    setNotice("");
    setCanResendConfirmation(false);
    try {
      await auth.signIn(email, password);
    } catch (caught) {
      setError(authError(caught, "Papayai could not sign you in. Check your email, password, or connection."));
      setCanResendConfirmation(caught?.kod === "email_not_confirmed");
    } finally {
      setBusy(false);
    }
  }

  async function recover({ email }) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await auth.recover(email);
      setNotice("If this address is linked to a Papayai account, reset instructions will arrive by email.");
    } catch {
      setError("Reset instructions could not be sent. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation({ email }) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await auth.resendConfirmation(email);
      setNotice("If this account needs confirmation, another email will arrive.");
      setCanResendConfirmation(false);
    } catch {
      setError("A confirmation email could not be sent. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword({ password }) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await auth.changePassword(password);
    } catch (caught) {
      setError(authError(caught, "The password could not be updated. Request a new reset link or try again."));
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    if (mode === "change-password" && nextMode === "sign-in") auth.cancelRecovery();
    setMode(nextMode);
    setError("");
    setNotice("");
    setCanResendConfirmation(false);
  }

  async function sendDeviceData() {
    setSyncBusy(true);
    setSyncError("");
    try {
      const result = await sync.sendAll();
      if (result?.veta) throw new Error("sync failed");
      setSyncState("complete");
      onAuthenticatedRef.current?.();
    } catch {
      setSyncError("Papayai could not complete sending the device data. Some records may already be in the database. Review the counts and retry; sending again is safe.");
    } finally {
      setSyncBusy(false);
    }
  }

  async function downloadDatabaseData() {
    setSyncBusy(true);
    setSyncError("");
    try {
      const result = await sync.downloadAll();
      if (result?.veta) throw new Error("sync failed");
      setRestoreAvailable(sync.hasBackup());
      setSyncState("downloaded");
    } catch {
      setRestoreAvailable(sync.hasBackup());
      setSyncError("Papayai could not complete the download. Your current workspace was not replaced. Check your connection and retry.");
    } finally {
      setSyncBusy(false);
    }
  }

  function leaveUnsynced() {
    sync.leaveUnsynced();
    onAuthenticatedRef.current?.();
  }

  function restoreDeviceData() {
    setSyncBusy(true);
    setSyncError("");
    setRestoreNotice("");
    try {
      if (!sync.restoreBackup()) {
        setRestoreAvailable(false);
        setSyncError("The temporary device backup is no longer available. It disappears when this tab closes.");
        return;
      }
      setRestoreNotice("The previous device data was restored. Review it before continuing; changes may sync to the database.");
    } catch {
      setSyncError("The previous device data could not be restored. Review the current workspace before continuing.");
    } finally {
      setSyncBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await auth.signOut();
    } catch {
      setError("Papayai could not sign you out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  let content;
  if (!account.prihlasen) {
    content = (
      <SignInWorkspace
        mode={mode}
        canChangePassword={account.recovery.required}
        canResendConfirmation={canResendConfirmation}
        passwordMinimum={auth.passwordMinimum()}
        embedded
        busy={busy}
        error={error}
        notice={notice}
        onModeChange={changeMode}
        onSignIn={signIn}
        onRecover={recover}
        onChangePassword={changePassword}
        onResendConfirmation={resendConfirmation}
      />
    );
  } else if (syncState === "checking") {
    content = <Alert severity="info" role="status">Checking database records before opening your workspace...</Alert>;
  } else if (syncState === "choice") {
    content = (
      <Card variant="outlined">
        <CardContent>
          <VuiTypography component="h1" variant="h4" fontWeight="bold" mb={1}>
            Compare device and database data
          </VuiTypography>
          <VuiTypography variant="body2" color="text.secondary" mb={3}>
            These records have not been synchronized. Choose how to synchronize them, or leave them unchanged for now.
          </VuiTypography>
          <VuiBox display="grid" sx={{ gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, mb: 3 }}>
            <Card variant="outlined">
              <CardContent>
                <VuiTypography variant="overline" color="text.secondary">On this device</VuiTypography>
                <VuiTypography component="p" variant="h3" fontWeight="bold">
                  {recordCount(syncOffer?.vPristroji)}
                </VuiTypography>
                <VuiTypography variant="body2" color="text.secondary">
                  Sending uploads this copy to the database. Existing records with the same ID are updated.
                </VuiTypography>
              </CardContent>
            </Card>
            <Card variant="outlined">
              <CardContent>
                <VuiTypography variant="overline" color="text.secondary">In the database</VuiTypography>
                <VuiTypography component="p" variant="h3" fontWeight="bold">
                  {recordCount(syncOffer?.nahore)}
                </VuiTypography>
                <VuiTypography variant="body2" color="text.secondary">
                  Download replaces device records. A temporary backup stays in memory until this tab closes.
                </VuiTypography>
              </CardContent>
            </Card>
          </VuiBox>
          {syncError && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{syncError}</Alert>}
          <VuiBox display="grid" sx={{ gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, gap: 1 }}>
            <VuiButton variant="gradient" color="info" disabled={syncBusy} onClick={sendDeviceData} sx={{ minHeight: 44 }}>
              Send device data
            </VuiButton>
            <VuiButton variant="outlined" color="info" disabled={syncBusy} onClick={downloadDatabaseData} sx={{ minHeight: 44 }}>
              Replace with database data
            </VuiButton>
            <VuiButton variant="text" color="info" disabled={syncBusy} onClick={leaveUnsynced} sx={{ minHeight: 44 }}>
              Not now
            </VuiButton>
          </VuiBox>
          {syncBusy && <VuiTypography role="status" aria-live="polite" mt={2}>Transferring data...</VuiTypography>}
        </CardContent>
      </Card>
    );
  } else if (syncState === "error") {
    content = (
      <Card variant="outlined">
        <CardContent>
          <VuiTypography component="h1" variant="h4" fontWeight="bold" mb={2}>Database check needed</VuiTypography>
          <Alert severity="error" role="alert" sx={{ mb: 2 }}>{syncError}</Alert>
          <VuiBox display="flex" gap={1} flexWrap="wrap">
            <VuiButton variant="gradient" color="info" disabled={syncBusy} onClick={() => setSyncRetry(value => value + 1)}>
              Retry database check
            </VuiButton>
            <VuiButton variant="text" color="info" disabled={syncBusy} onClick={signOut}>Sign out</VuiButton>
          </VuiBox>
        </CardContent>
      </Card>
    );
  } else if (syncState === "downloaded") {
    content = (
      <Card variant="outlined">
        <CardContent>
          <VuiTypography component="h1" variant="h4" fontWeight="bold" mb={1}>Database data downloaded</VuiTypography>
          <Alert severity="success" role="status" sx={{ mb: 2 }}>
            The database data is now on this device. A temporary copy of the previous device data is kept in memory until this tab closes.
          </Alert>
          {restoreNotice && <Alert severity="info" role="status" sx={{ mb: 2 }}>{restoreNotice}</Alert>}
          {syncError && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{syncError}</Alert>}
          <VuiBox display="flex" gap={1} flexWrap="wrap">
            {restoreAvailable && (
              <VuiButton variant="outlined" color="info" disabled={syncBusy} onClick={restoreDeviceData}>
                Restore previous device data
              </VuiButton>
            )}
            <VuiButton variant="gradient" color="info" disabled={syncBusy} onClick={() => onAuthenticatedRef.current?.()}>
              Continue to workspace
            </VuiButton>
          </VuiBox>
        </CardContent>
      </Card>
    );
  } else {
    const email = account.uzivatel.mail || "Signed-in account";
    content = (
      <Card variant="outlined">
        <CardContent>
          <VuiTypography component="h1" variant="h4" fontWeight="bold" mb={1}>Papayai account</VuiTypography>
          <VuiTypography variant="body1" mb={3}>{email}</VuiTypography>
          {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
          {restoreNotice && <Alert severity="info" role="status" sx={{ mb: 2 }}>{restoreNotice}</Alert>}
          <VuiBox display="flex" gap={1} flexWrap="wrap">
            {sync.hasBackup() && (
              <VuiButton variant="outlined" color="info" disabled={busy || syncBusy} onClick={restoreDeviceData}>
                Restore previous device data
              </VuiButton>
            )}
            <VuiButton variant="gradient" color="info" disabled={busy || syncBusy} onClick={signOut}>
              {busy ? "Signing out..." : "Sign out"}
            </VuiButton>
          </VuiBox>
          {busy && <VuiTypography role="status" aria-live="polite" mt={2}>Please wait...</VuiTypography>}
        </CardContent>
      </Card>
    );
  }

  return (
    <VuiBox component="section" aria-label="Account and synchronization" sx={{ maxWidth: 900, mx: "auto", pt: { xs: 2, md: 3 } }}>
      {content}
    </VuiBox>
  );
}
