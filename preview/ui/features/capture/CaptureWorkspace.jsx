import React, { useEffect, useRef, useState } from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const SAVE_ERROR = "Note could not be saved. Try again.";
const SPEECH_UNAVAILABLE = "Voice transcription isn't supported in this browser. You can still type.";

function speechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
  return typeof Constructor === "function" ? Constructor : null;
}

function appendTranscript(base, transcript) {
  const existing = typeof base === "string" ? base.trimEnd() : "";
  const spoken = typeof transcript === "string" ? transcript.trim() : "";
  return existing && spoken ? existing + "\n" + spoken : existing || spoken;
}

function speechErrorMessage(code) {
  switch (code) {
    case "not-allowed":
      return "Microphone permission was denied. You can still type or change browser permissions.";
    case "service-not-allowed":
      return "The browser speech service is unavailable. You can still type this note.";
    case "audio-capture":
      return "No microphone is available. You can still type this note.";
    case "no-speech":
      return "No speech was detected. You can still type this note.";
    case "network":
      return "Voice transcription could not connect. Your draft is still available; you can type instead.";
    default:
      return "Voice transcription stopped. Your draft is still available; you can type instead.";
  }
}

export default function CaptureWorkspace({
  recentNotes,
  onCapture,
  onOpenInbox,
  microphoneEnabled = false,
  onMicrophoneEnabledChange
}) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [status, setStatus] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const recognitionRef = useRef(null);
  const baseDraftRef = useRef("");
  const notes = Array.isArray(recentNotes) ? recentNotes : [];
  const trimmedDraft = draft.trim();
  const speechSupported = Boolean(speechRecognitionConstructor());

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      return;
    }
  }, []);

  async function saveNote(event) {
    event.preventDefault();
    if (!trimmedDraft || saving || listening) return;

    setSaving(true);
    setError("");
    setVoiceError("");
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
    setVoiceError("");
    setStatus("");
    setVoiceStatus("");
  }

  function abortVoice() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    baseDraftRef.current = "";
    setListening(false);
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      return;
    }
  }

  async function changeMicrophone(enabled) {
    if (enabled === false) abortVoice();
    if (typeof onMicrophoneEnabledChange !== "function") return;
    setVoiceError("");
    setVoiceStatus("");
    try {
      const result = await onMicrophoneEnabledChange(enabled);
      if (result === false || result === null || result === undefined) {
        setVoiceError("Microphone setting could not be changed. Text capture is still available.");
        return;
      }
      setVoiceStatus(enabled
        ? "Microphone transcription is enabled for this session."
        : "Microphone transcription is off.");
    } catch {
      setVoiceError("Microphone setting could not be changed. Text capture is still available.");
    }
  }

  function startVoice() {
    if (!microphoneEnabled || listening || saving) return;
    const SpeechRecognition = speechRecognitionConstructor();
    if (!SpeechRecognition) {
      setVoiceError(SPEECH_UNAVAILABLE);
      return;
    }

    let recognition;
    try {
      recognition = new SpeechRecognition();
      recognition.lang = "cs-CZ";
      recognition.continuous = true;
      recognition.interimResults = true;
    } catch {
      setVoiceError("Voice transcription could not start. You can still type this note.");
      return;
    }

    baseDraftRef.current = draft;
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition) return;
      const results = event?.results;
      if (!results || !Number.isInteger(results.length)) return;
      let transcript = "";
      for (let index = 0; index < results.length; index++) {
        const segment = results[index]?.[0]?.transcript;
        if (typeof segment === "string") transcript += segment;
      }
      setDraft(appendTranscript(baseDraftRef.current, transcript));
    };
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      baseDraftRef.current = "";
      setListening(false);
      setVoiceStatus("");
      setVoiceError(speechErrorMessage(event?.error));
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      baseDraftRef.current = "";
      setListening(false);
      setVoiceStatus("Dictation stopped. Review the editable draft before saving.");
    };
    recognitionRef.current = recognition;
    setVoiceError("");
    setVoiceStatus("");
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      baseDraftRef.current = "";
      setListening(false);
      try {
        recognition.abort();
      } catch {
        setVoiceError("Voice transcription could not start. You can still type this note.");
        return;
      }
      setVoiceError("Voice transcription could not start. You can still type this note.");
    }
  }

  function stopVoice() {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setListening(false);
      return;
    }
    try {
      recognition.stop();
    } catch {
      abortVoice();
      setVoiceError("Voice transcription could not stop cleanly. Your draft is still available.");
    }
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
        borderRadius="xl"
        shadow="xxl"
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
                "aria-describedby": "capture-note-hint capture-voice-hint",
                disabled: saving,
                readOnly: listening
              }}
              sx={{ width: "100%", minHeight: 132 }}
            />
            <VuiTypography id="capture-note-hint" variant="caption" color="text">
              Your text stays here until you save it to Inbox.
            </VuiTypography>
            <VuiBox component="section" aria-labelledby="capture-voice-title" display="grid" gap={1}>
              <VuiTypography id="capture-voice-title" variant="caption" color="white" fontWeight="bold">
                Voice capture
              </VuiTypography>
              <VuiTypography id="capture-voice-hint" variant="caption" color="text">
                {microphoneEnabled
                  ? "Your browser may process spoken audio online. Papayai does not store audio; the transcript stays in this editable draft until you save it."
                  : "Voice is off until you enable it. Your browser may process spoken audio online. Papayai does not store audio."}
              </VuiTypography>
              <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1}>
                {microphoneEnabled && (
                  <VuiButton
                    type="button"
                    variant="outlined"
                    color="white"
                    onClick={() => changeMicrophone(false)}
                    disabled={saving}
                    sx={{ minHeight: 44 }}
                  >
                    Disable microphone
                  </VuiButton>
                )}
                {!speechSupported ? (
                  <VuiTypography role="status" variant="caption" color="text">
                    {SPEECH_UNAVAILABLE}
                  </VuiTypography>
                ) : microphoneEnabled ? (
                  <VuiButton
                    type="button"
                    variant="contained"
                    color="primary"
                    onClick={listening ? stopVoice : startVoice}
                    disabled={saving}
                    sx={{ minHeight: 44 }}
                  >
                    {listening ? "Stop voice capture" : "Start voice capture"}
                  </VuiButton>
                ) : (
                  <VuiButton
                    type="button"
                    variant="outlined"
                    color="white"
                    onClick={() => changeMicrophone(true)}
                    disabled={saving || typeof onMicrophoneEnabledChange !== "function"}
                    sx={{ minHeight: 44 }}
                  >
                    Enable microphone
                  </VuiButton>
                )}
              </VuiBox>
              {listening && (
                <VuiTypography role="status" aria-live="polite" variant="caption" color="success">
                  Listening in Czech. Stop to edit and save.
                </VuiTypography>
              )}
              {voiceStatus && <VuiTypography role="status" aria-live="polite" variant="caption" color="success">{voiceStatus}</VuiTypography>}
              {voiceError && <VuiTypography role="alert" variant="caption" color="error">{voiceError}</VuiTypography>}
            </VuiBox>
            <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1.5}>
              <VuiButton type="submit" variant="contained" color="primary" disabled={!trimmedDraft || saving || listening} sx={{ minHeight: 44 }}>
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
        borderRadius="xl"
        shadow="xxl"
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
