import { useState } from "react";
import Alert from "@mui/material/Alert";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const MODE_COPY = {
  "sign-in": {
    title: "Welcome back",
    description: "Sign in to continue to Papayai.",
    submit: "Sign in"
  },
  recover: {
    title: "Reset your password",
    description: "Enter the email address for your Papayai account.",
    submit: "Send reset instructions"
  },
  "change-password": {
    title: "Choose a new password",
    description: "Enter a new password for your account.",
    submit: "Update password"
  }
};

export default function SignInWorkspace({
  mode: requestedMode,
  canChangePassword = false,
  canResendConfirmation = false,
  passwordMinimum = 8,
  embedded = false,
  busy = false,
  error = "",
  notice = "",
  onModeChange,
  onSignIn,
  onRecover,
  onChangePassword,
  onResendConfirmation
}) {
  const [internalMode, setInternalMode] = useState("sign-in");
  const requested = Object.prototype.hasOwnProperty.call(MODE_COPY, requestedMode)
    ? requestedMode
    : internalMode;
  const mode = requested === "change-password" && !canChangePassword ? "sign-in" : requested;
  const copy = MODE_COPY[mode];
  const needsEmail = mode !== "change-password";
  const needsPassword = mode !== "recover";
  const emailId = `auth-${mode}-email`;
  const passwordId = `auth-${mode}-password`;

  function changeMode(nextMode) {
    if (busy || nextMode === mode || !Object.prototype.hasOwnProperty.call(MODE_COPY, nextMode)) return;
    if (nextMode === "change-password" && !canChangePassword) return;
    setInternalMode(nextMode);
    onModeChange?.(nextMode);
  }

  function submit(event) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const clearPassword = () => {
      const field = form.elements.namedItem("password");
      if (field) field.value = "";
    };

    if (mode === "sign-in") {
      const payload = {
        email: String(values.get("email") || ""),
        password: String(values.get("password") || "")
      };
      clearPassword();
      onSignIn?.(payload);
    } else if (mode === "recover") {
      onRecover?.({ email: String(values.get("email") || "") });
    } else {
      const payload = { password: String(values.get("password") || "") };
      clearPassword();
      onChangePassword?.(payload);
    }
  }

  return (
    <VuiBox
      component={embedded ? "section" : "main"}
      minHeight={embedded ? "auto" : "100vh"}
      display="grid"
      sx={{ placeItems: embedded ? "stretch" : "center", px: embedded ? 0 : { xs: 2, sm: 3 }, py: embedded ? 0 : { xs: 3, sm: 5 } }}
    >
      <VisionCard
        component="section"
        aria-labelledby="auth-title"
        borderRadius="xl"
        shadow="xxl"
        p={{ xs: 3, sm: 4 }}
        sx={{ width: "100%", maxWidth: 440, border: "1px solid rgba(255, 255, 255, 0.08)" }}
      >
        <VuiTypography variant="button" color="info" fontWeight="bold" textTransform="uppercase" display="block" mb={1}>
          Papayai
        </VuiTypography>
        <VuiTypography id="auth-title" component="h1" variant="h4" color="white" fontWeight="bold" mb={0.5}>
          {copy.title}
        </VuiTypography>
        <VuiTypography variant="body2" color="text" mb={3}>
          {copy.description}
        </VuiTypography>

        {error && <Alert id="auth-error" severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
        {notice && <Alert severity="info" role="status" aria-live="polite" sx={{ mb: 2 }}>{notice}</Alert>}

        <VuiBox component="form" onSubmit={submit} aria-busy={busy || undefined}>
          {needsEmail && (
            <VuiBox mb={2}>
              <VuiTypography
                id={`${emailId}-label`}
                component="label"
                htmlFor={emailId}
                variant="caption"
                color="text"
                fontWeight="medium"
                display="block"
                mb={0.75}
              >
                Email address
              </VuiTypography>
              <VuiInput
                id={emailId}
                name="email"
                type="email"
                autoComplete="email"
                required
                disabled={busy}
                inputProps={{ "aria-describedby": error ? "auth-error" : undefined }}
                sx={{ width: "100%", minHeight: 44 }}
              />
            </VuiBox>
          )}

          {needsPassword && (
            <VuiBox mb={2}>
              <VuiTypography
                id={`${passwordId}-label`}
                component="label"
                htmlFor={passwordId}
                variant="caption"
                color="text"
                fontWeight="medium"
                display="block"
                mb={0.75}
              >
                {mode === "sign-in" ? "Password" : "New password"}
              </VuiTypography>
              <VuiInput
                id={passwordId}
                name="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                required
                disabled={busy}
                inputProps={{
                  "aria-describedby": error ? "auth-error" : undefined,
                  minLength: mode === "change-password" ? passwordMinimum : undefined
                }}
                sx={{ width: "100%", minHeight: 44 }}
              />
            </VuiBox>
          )}

          <VuiButton
            type="submit"
            variant="gradient"
            color="info"
            fullWidth
            disabled={busy}
            sx={{ minHeight: 44, mt: 1 }}
          >
            {copy.submit}
          </VuiButton>

          <VuiBox display="flex" flexWrap="wrap" justifyContent="center" gap={0.5} mt={2}>
            {mode === "sign-in" && (
              <>
                <VuiButton type="button" variant="text" color="info" disabled={busy} onClick={() => changeMode("recover")} sx={{ minHeight: 44 }}>
                  Forgot password?
                </VuiButton>
                {canResendConfirmation && (
                  <VuiButton
                    type="button"
                    variant="text"
                    color="info"
                    disabled={busy}
                    onClick={event => {
                      const form = event.currentTarget.closest("form");
                      const values = form ? new FormData(form) : null;
                      onResendConfirmation?.({ email: String(values?.get("email") || "") });
                    }}
                    sx={{ minHeight: 44 }}
                  >
                    Resend confirmation email
                  </VuiButton>
                )}
              </>
            )}
            {mode === "recover" && (
              <>
                <VuiButton type="button" variant="text" color="info" disabled={busy} onClick={() => changeMode("sign-in")} sx={{ minHeight: 44 }}>
                  Back to sign in
                </VuiButton>
                {canChangePassword && (
                  <VuiButton type="button" variant="text" color="info" disabled={busy} onClick={() => changeMode("change-password")} sx={{ minHeight: 44 }}>
                    I have a reset link
                  </VuiButton>
                )}
              </>
            )}
            {mode === "change-password" && (
              <VuiButton type="button" variant="text" color="info" disabled={busy} onClick={() => changeMode("sign-in")} sx={{ minHeight: 44 }}>
                Back to sign in
              </VuiButton>
            )}
          </VuiBox>
        </VuiBox>
        {busy && (
          <VuiTypography
            variant="body2"
            color="text"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            textAlign="center"
            mt={1}
          >
            Please wait...
          </VuiTypography>
        )}
      </VisionCard>
    </VuiBox>
  );
}
