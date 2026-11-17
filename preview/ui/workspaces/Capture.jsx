import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Card, CardContent, Chip, List, ListItem, Typography } from "@mui/material";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { EmptyState, MetricCard, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import AppIcon from "../AppIcon.jsx";
import "./today.css";

// S1: Capture zapisuje pres D.novyZapis, tedy jedinou cestu do Supabase.
// Zdroj "psaní" je strojovy klic z data.js a nesmi se prelozit. Dnesni
// soucet, posledni zapisy a napoveda syntaxe drzi puvodni data-p sloty.

function data() {
  const D = window.Etalon?.data || window.Etalon?.D;
  if (!D) throw new Error("Papayai data contract is unavailable");
  return D;
}

function navigate(route, id) {
  window.Etalon?.app?.jdi(route, id || undefined);
}

function readModel() {
  const D = data();
  const notes = (D.db.zapisy || []).filter(Boolean).slice().sort((a, b) =>
    (Number(b.cas) || 0) - (Number(a.cas) || 0)
  );
  return {
    notes,
    inbox: notes.filter((note) => !note.zarazeno),
    filed: notes.filter((note) => !!note.zarazeno),
  };
}

function dateLabel(timestamp) {
  const date = new Date(Number(timestamp));
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" })
    .format(date);
}

function sourceLabel(source) {
  if (source === "hlas") return "Voice";
  if (source === "psaní") return "Typed";
  return source || "Capture";
}

export function CaptureWorkspace() {
  const [version, setVersion] = useState(0);
  const model = useMemo(readModel, [version]);
  const [draft, setDraft] = useState("");
  const [voicePreview, setVoicePreview] = useState("");
  const [voiceState, setVoiceState] = useState("");
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");
  const microphone = useRef(null);

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);
  useEffect(() => () => {
    microphone.current?.stop();
    microphone.current = null;
  }, []);

  const save = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setError("Write or dictate a note before saving it.");
      return;
    }
    const id = data().novyZapis(text, "psaní");
    if (!id) {
      setError("The note was not saved. Keep the text here and try again.");
      return;
    }
    setDraft("");
    setVoicePreview("");
    setError("");
    setVoiceState("");
    setSavedId(id);
    window.Etalon?.app?.rekni?.("In Inbox");
  };

  const toggleVoice = () => {
    if (microphone.current) {
      const active = microphone.current;
      active.stop((transcript) => {
        microphone.current = null;
        setVoicePreview("");
        if (!transcript) {
          setVoiceState("No speech was captured. The text field is still ready.");
          return;
        }
        setDraft((current) => [current.trim(), transcript.trim()].filter(Boolean).join(" "));
        setVoiceState("Transcript added to the editable note.");
      });
      setVoiceState("Finishing the transcript.");
      return;
    }
    const voice = window.Etalon?.zapis;
    if (!voice?.jde?.() || typeof voice.prepis !== "function") {
      setVoiceState("Voice input is not available here. Type the note instead.");
      return;
    }
    const controller = voice.prepis((text) => setVoicePreview(text));
    if (!controller.start()) {
      setVoiceState("Microphone access did not start. Type the note instead.");
      return;
    }
    microphone.current = controller;
    setVoiceState("Listening. Select Stop dictation when you are done.");
  };

  const recent = model.notes.slice(0, 4);

  return (
    <Box component="main" className="s1-workspace s1-capture" data-view="zapis" data-p="zapis">
      <header className="s1-header">
        <div className="s1-header-copy">
          <Typography className="s1-eyebrow" variant="caption" color="text.secondary">
            Capture / keep / retrieve
          </Typography>
          <Typography className="s1-title" variant="h4" component="h1">Quick capture</Typography>
          <Typography className="s1-intro s1-measure" variant="body2" color="text.secondary">
            Catch the thought before it turns into another open loop.
          </Typography>
        </div>
        <div className="s1-actions">
          <Button className="s1-hit" variant="secondary" onClick={() => navigate("hromadka")}>
            Open Inbox
          </Button>
        </div>
      </header>

      <MetricRow className="s1-metrics" data-p="zapisDnes">
        <div className="s1-metric"><MetricCard label="Captured" value={model.notes.length} /></div>
        <div className="s1-metric" data-p="inbox">
          <MetricCard label="Waiting in Inbox" value={model.inbox.length} />
        </div>
        <div className="s1-metric"><MetricCard label="Filed" value={model.filed.length} /></div>
        <div className="s1-metric s1-metric-callout">
          <MetricCard label="Capture first" hint="New notes go to Inbox. Nothing is assigned without your action." />
          <Button className="s1-hit" size="small" variant="text" onClick={() => navigate("hromadka")}>
            Sort later
          </Button>
        </div>
      </MetricRow>

      <div className="s1-columns">
        <div className="s1-main">
          <Card variant="outlined" className="s1-section">
            <CardContent>
              <div className="s1-section-head">
                <Typography variant="h5" component="h2">Put it somewhere safe</Typography>
                <Chip size="small" label="Note" />
              </div>
              <form onSubmit={save}>
                <div data-p="psaniRukou">
                  {/* Sdileny TextField si aria-describedby sestavi sam z helperText
                      (Controls.jsx:197-206). Puvodni rucni odkaz na #capture-hint
                      se v nem prepisal na undefined, takze pole nemelo dostupny
                      popis, ackoliv viditelna napoveda existovala. Slovni zneni
                      napovedy zustava doslovne stejne. */}
                  <TextField
                    className="s1-field"
                    id="capture-note"
                    label="A note, a promise, a question"
                    placeholder="Write in your own words. This stays editable until you file it."
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setError("");
                      setSavedId("");
                    }}
                    multiline
                    rows={7}
                    fullWidth
                    helperText="New notes go to Inbox. Nothing is assigned without your action."
                    inputProps={{ "data-capture-draft": true }}
                  />
                </div>
                {voicePreview && (
                  <Typography className="s1-measure" variant="body2" aria-live="polite">
                    {voicePreview}
                  </Typography>
                )}
                <div className="s1-actions">
                  {/* Mikrofon je trvala znacka akce z lokalni outline sady
                      (AppIcon / ikony.js, audit 196 G8), ne druha ikonova
                      knihovna. AppIcon skryva svuj svg pred cteckou, text
                      tlacitka zustava anglicky a cil 44 bodu se nemeni. */}
                  <Button className="s1-hit" variant="secondary" type="button" data-capture-voice
                    aria-pressed={!!microphone.current} onClick={toggleVoice}
                    startIcon={<AppIcon name="mic" size={20} />}>
                    {microphone.current ? "Stop dictation" : "Dictate"}
                  </Button>
                  <Button className="s1-hit" variant="primary" type="submit" data-capture-save
                    disabled={!draft.trim()}>
                    Save to Inbox
                  </Button>
                </div>
                {voiceState && (
                  <UiAlert urgency="status" severity="info" className="s1-status">{voiceState}</UiAlert>
                )}
                {error && (
                  <UiAlert severity="error" className="s1-status">{error}</UiAlert>
                )}
                {/* Potvrzeni pouziva action slot sdileneho UiAlert, aby akce
                    nebyla soucasti textu zpravy (audit 196 G4). */}
                {savedId && (
                  <UiAlert urgency="status" severity="success" className="s1-status"
                    data-capture-saved={savedId}
                    action={<Button size="small" variant="text" onClick={() => navigate("hromadka")}>
                      Review it
                    </Button>}>
                    Note saved to Inbox.
                  </UiAlert>
                )}
              </form>
            </CardContent>
          </Card>
        </div>

        <aside className="s1-rail">
          <Card variant="outlined" className="s1-section" data-p="zapisPosledni">
            <CardContent>
              <div className="s1-section-head">
                <Typography variant="h6" component="h2">Recent notes</Typography>
                {/* Cip popisuje seznam pod nadpisem, ne pocet Inboxu (ten
                    uz ukazuje samostatna metrika). Drive se cislo s nadpisem
                    nesedelo, byly-li mezi poslednimi zaznamy i zarazene. */}
                <Chip size="small" label={String(recent.length)} />
              </div>
              {/* Sdileny EmptyState vystupoval drive bez symbolu (audit 196
                  G1). Ikona file-text prichazi z lokalni sady pres AppIcon,
                  barvu --apa-text-tertiary urcuje uz sdilena komponenta. */}
              {recent.length ? (
                <List className="s1-list">
                  {recent.map((note) => (
                    <ListItem disableGutters className="s1-row" key={note.id}
                      data-capture-recent={note.id}>
                      <div className="s1-row-main">
                        <Typography variant="caption" color="text.secondary">
                          {dateLabel(note.cas)}
                        </Typography>
                        <Typography className="s1-row-title" variant="subtitle2" component="h3">
                          {note.text || "Untitled note"}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {sourceLabel(note.zdroj)}{note.zarazeno ? " · Filed" : " · Inbox"}
                        </Typography>
                      </div>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <EmptyState icon="file-text"
                  title="No notes yet. The next thought starts here."
                  action={<Button className="s1-hit" size="small" variant="secondary"
                    onClick={() => navigate("hromadka")}>Open Inbox</Button>} />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="zapisMost">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>Inbox workspace</Typography>
              <div className="s1-actions">
                <Button className="s1-hit" size="small" variant="text" data-go="hromadka"
                  onClick={() => navigate("hromadka")}>Open Inbox</Button>
                <Button className="s1-hit" size="small" variant="text" data-go="zakazky"
                  onClick={() => navigate("zakazky")}>Jobs</Button>
                <Button className="s1-hit" size="small" variant="text" data-go="klienti"
                  onClick={() => navigate("klienti")}>Clients</Button>
                <Button className="s1-hit" size="small" variant="text" data-go="kalendar"
                  onClick={() => navigate("kalendar")}>Calendar</Button>
              </div>
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="zapisSyntax">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>Syntax · Quick note</Typography>
              <Typography className="s1-measure" variant="body2" color="text.secondary">
                Name a client or a job in the text and the note files itself.
                Anything else waits in Inbox.
              </Typography>
            </CardContent>
          </Card>
        </aside>
      </div>
    </Box>
  );
}

export default CaptureWorkspace;
