import React, { useState } from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const SAVE_ERROR = "Note could not be saved. Try again.";

export default function CaptureWorkspace({ recentNotes, onCapture, onOpenInbox }) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const notes = Array.isArray(recentNotes) ? recentNotes : [];
  const trimmedDraft = draft.trim();

  async function saveNote(event) {
    event.preventDefault();
    if (!trimmedDraft || saving) return;

    setSaving(true);
    setError("");
    setStatus("");
    try {
      const noteId = await onCapture(trimmedDraft);
      if (noteId === false || noteId === null || noteId === undefined) {
        setError(SAVE_ERROR);
        return;
      }
      setDraft("");
      setStatus("Saved to Inbox.");
    } catch {
      setError(SAVE_ERROR);
    } finally {
      setSaving(false);
    }
  }

  function updateDraft(event) {
    setDraft(event.target.value);
    setError("");
    setStatus("");
  }

  return (
    <VuiBox
      component="section"
      aria-label="Capture workspace"
      minWidth={0}
      display="grid"
      gap={2}
      gridTemplateColumns={{ xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) minmax(0, 1fr)" }}
    >
      <VuiBox
        component="section"
        aria-labelledby="capture-note-title"
        variant="gradient"
        bgColor="dark"
        borderRadius="lg"
        boxShadow="md"
        p={{ xs: 2, sm: 3 }}
        minWidth={0}
      >
        <VuiTypography id="capture-note-title" component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
          Capture a note
        </VuiTypography>
        <form onSubmit={saveNote} aria-busy={saving}>
          <VuiBox display="grid" gap={1.5}>
            <VuiTypography id="capture-note-label" component="label" htmlFor="capture-note" variant="caption" color="text">
              Write a note
            </VuiTypography>
            <VuiInput
              id="capture-note"
              value={draft}
              onChange={updateDraft}
              multiline
              minRows={5}
              maxRows={12}
              inputProps={{
                "aria-labelledby": "capture-note-label",
                "aria-describedby": "capture-note-hint",
                disabled: saving
              }}
              sx={{ width: "100%", minHeight: 132 }}
            />
            <VuiTypography id="capture-note-hint" variant="caption" color="text">
              Voice capture is not available yet.
            </VuiTypography>
            <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1.5}>
              <VuiButton type="submit" variant="contained" color="primary" disabled={!trimmedDraft || saving} sx={{ minHeight: 44 }}>
                {saving ? "Saving..." : "Save to Inbox"}
              </VuiButton>
              {status && <VuiTypography role="status" aria-live="polite" variant="caption" color="success">{status}</VuiTypography>}
              {error && <VuiTypography role="alert" variant="caption" color="error">{error}</VuiTypography>}
            </VuiBox>
          </VuiBox>
        </form>
      </VuiBox>

      <VuiBox
        component="section"
        aria-labelledby="recent-captures-title"
        variant="gradient"
        bgColor="dark"
        borderRadius="lg"
        boxShadow="md"
        p={{ xs: 2, sm: 3 }}
        minWidth={0}
      >
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} mb={2}>
          <VuiTypography id="recent-captures-title" component="h2" variant="button" color="white" fontWeight="bold">
            Recent captures
          </VuiTypography>
          {typeof onOpenInbox === "function" && (
            <VuiButton type="button" variant="outlined" color="white" onClick={onOpenInbox} sx={{ minHeight: 44 }}>
              Open Inbox
            </VuiButton>
          )}
        </VuiBox>
        {notes.length === 0 ? (
          <VuiTypography role="status" variant="body2" color="text">
            No recent captures yet.
          </VuiTypography>
        ) : (
          <VuiBox component="ul" aria-label="Recent notes" display="grid" gap={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
            {notes.map(note => (
              <VuiBox
                component="li"
                key={note.id}
                display="grid"
                gap={0.5}
                sx={{ minWidth: 0, borderBottom: "1px solid rgba(255, 255, 255, 0.12)", pb: 1.5 }}
              >
                <VuiTypography variant="body2" color="white" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {note.text}
                </VuiTypography>
                <VuiTypography variant="caption" color="text">
                  {note.capturedLabel}
                </VuiTypography>
              </VuiBox>
            ))}
          </VuiBox>
        )}
      </VuiBox>
    </VuiBox>
  );
}
