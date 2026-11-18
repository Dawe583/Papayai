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

/* D79: kompletni vizualni prestavba v ramci jedineho vlastneneho souboru.
   Kazda hodnota pochazi z --apa-* slovniku (tokens.css): 8px zebarik,
   kontrolni radius, 44bodovy cil, 2px focus prsten a AA barvy, ktere se
   v obou kuzich prepinaji pres prefers-color-scheme. Zadna raw hex, zadny
   Liquid Glass v obsahu (Apple materials.md), zadna zmena datovych haku,
   tras, anglickeho textu ci rohatky. Geometrie se vsak meni, proto integrator
   proveri MEZERY/KOMPOZICE/VZHLED a pripadne pouzije ZNOVU, ne rucni edit. */
const APA = {
  root: {
    fontFamily: "var(--apa-font-family)",
    color: "var(--apa-text)",
    px: { xs: "var(--apa-s2)", sm: "var(--apa-s3)", lg: "var(--apa-s4)" },
    // today.css:185 pouzival currentColor; tokenovy prsten je stejny v obou
    // kuzich a ma 2px + 2px offset podle Apple HIG (focus a accessibility).
    "& :focus-visible": {
      outline: "var(--apa-focus-width) solid var(--apa-focus)",
      outlineOffset: "var(--apa-focus-offset)",
      borderRadius: "var(--apa-radius-control)",
    },
  },
  header: {
    gap: "var(--apa-s3)",
    mb: "var(--apa-s3)",
    alignItems: { xs: "flex-start", sm: "flex-end" },
  },
  headerCopy: { minWidth: 0, maxWidth: "68ch" },
  eyebrow: {
    color: "var(--apa-text-tertiary)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    lineHeight: "var(--apa-line-tight)",
    mb: "var(--apa-s1)",
  },
  // MUI varianta h4 zustava v kodu, velikost ridi token ladder. Dve velikosti
  // drzi 402 az 1920 bez prelomeni titulku (28px telefon, 34px desktop).
  title: {
    color: "var(--apa-text)",
    fontSize: { xs: "var(--apa-font-size-xl)", md: "var(--apa-font-size-hero)" },
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  intro: {
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    mt: "var(--apa-s1)",
  },
  metricRow: { gap: "var(--apa-s2)", mb: "var(--apa-s3)" },
  metric: { minWidth: 0 },
  // Jeden material pro vsechny karty: plna minimalni plocha, separatorovy
  // ramecek a kontrolni radius. Zadny stin ani glass v obsahove vrstve.
  card: {
    bgcolor: "var(--apa-surface-2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    boxShadow: "none",
    overflow: "hidden",
  },
  cardBody: {
    p: "var(--apa-s3)",
    "&:last-child": { pb: "var(--apa-s3)" },
  },
  sectionHead: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "var(--apa-s2)",
    mb: "var(--apa-s3)",
  },
  sectionTitle: {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  railTitle: {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  chip: {
    bgcolor: "var(--apa-surface)",
    color: "var(--apa-text-secondary)",
    border: "1px solid var(--apa-separator)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-medium)",
  },
  // Vstup: popisek, text a helper vse z tokenu. Controls.jsx si sestavi
  // aria-describedby z helperText sam (Controls.jsx:200-206), tady se jen
  // koduje vzhled. Focusovy ramecek pouziva --apa-focus, ne cizi odstin.
  field: {
    "& .MuiInputBase-root": {
      bgcolor: "var(--apa-bg)",
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
      alignItems: "flex-start",
      borderRadius: "var(--apa-radius-control)",
    },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "var(--apa-separator)" },
    "& .MuiInputBase-root:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "var(--apa-text-tertiary)",
    },
    "& .MuiInputBase-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: "var(--apa-focus)",
      borderWidth: "var(--apa-focus-width)",
    },
    "& .MuiInputLabel-root": {
      color: "var(--apa-text-secondary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
    },
    "& .MuiInputLabel-root.Mui-focused": { color: "var(--apa-focus)" },
    "& .MuiFormHelperText-root": {
      color: "var(--apa-text-tertiary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-sm)",
      ml: 0,
    },
    "& textarea": { lineHeight: "var(--apa-line-base)", resize: "vertical" },
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s2)",
    mt: "var(--apa-s3)",
  },
  buttonPrimary: {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
    boxShadow: "none",
    bgcolor: "var(--apa-accent)",
    color: "var(--apa-accent-contrast)",
    "&:hover": { bgcolor: "var(--apa-accent-hover)" },
    // Disabled nesmi vypadat jako aktivni (empty draft): MUI vychozi seda
    // by prekryla akcent, proto stav ridime tokenem a kontrastnim textem.
    "&.Mui-disabled": {
      bgcolor: "var(--apa-action-disabled)",
      color: "var(--apa-text)",
    },
  },
  buttonSecondary: {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-medium)",
    textTransform: "none",
    color: "var(--apa-text)",
    bgcolor: "var(--apa-bg)",
    borderColor: "var(--apa-separator)",
    "&:hover": {
      bgcolor: "var(--apa-action-hover)",
      borderColor: "var(--apa-text-tertiary)",
    },
  },
  buttonText: {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-medium)",
    textTransform: "none",
    color: "var(--apa-accent)",
    px: "var(--apa-s1)",
    "&:hover": { bgcolor: "var(--apa-action-hover)" },
  },
  list: { m: 0, p: 0, listStyle: "none" },
  row: {
    display: "flex",
    gap: "var(--apa-s2)",
    alignItems: "flex-start",
    py: "var(--apa-s2)",
    borderBottom: "1px solid var(--apa-separator)",
    "&:last-child": { borderBottom: 0, pb: 0 },
  },
  rowMain: {
    minWidth: 0,
    flex: "1 1 240px",
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
  },
  rowMeta: {
    color: "var(--apa-text-tertiary)",
    fontSize: "var(--apa-font-size-xs)",
    lineHeight: "var(--apa-line-base)",
  },
  rowTitle: {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },
  measure: { maxWidth: "68ch", overflowWrap: "anywhere", color: "var(--apa-text-secondary)" },
  callout: {
    bgcolor: "var(--apa-surface)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    p: "var(--apa-s2)",
  },
  // Prazdny stav: klidna plocha, symbol + veta + akce (apple-liquid-glass.md).
  // Barvy z tokenu, zadna vystrazna barva, kontrast overen v obou kuzich.
  empty: {
    py: "var(--apa-s5)",
    px: "var(--apa-s3)",
    textAlign: "center",
    bgcolor: "var(--apa-surface)",
    borderRadius: "var(--apa-radius-control)",
    "& .pap-data-empty__title": {
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
      fontWeight: "var(--apa-weight-medium)",
      lineHeight: "var(--apa-line-base)",
    },
    "& .pap-data-empty__detail": {
      color: "var(--apa-text-secondary)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-sm)",
    },
  },
  status: { mt: "var(--apa-s2)" },
  voice: {
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
};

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
    <Box component="main" className="s1-workspace s1-capture" data-view="zapis" data-p="zapis"
      sx={APA.root}>
      <header className="s1-header" sx={APA.header}>
        <div className="s1-header-copy" sx={APA.headerCopy}>
          <Typography className="s1-eyebrow" variant="caption" sx={APA.eyebrow}>
            Capture / keep / retrieve
          </Typography>
          {/* D79 (audit 181): AppShell uz ma jediny h1 (data-ui="app-title").
              Puvodni component="h1" duplikoval h1 stranky; prechod na h2
              ponechava gate-pinnuty text "Quick capture" a osnovu bez zmeny
              vzhledu, ktery ridi APA.title. */}
          <Typography className="s1-title" variant="h4" component="h2" sx={APA.title}>
            Quick capture
          </Typography>
          <Typography className="s1-intro s1-measure" variant="body2" sx={APA.intro}>
            Catch the thought before it turns into another open loop.
          </Typography>
        </div>
        <div className="s1-actions">
          <Button className="s1-hit" variant="secondary" sx={APA.buttonSecondary}
            aria-label="Open Inbox (capture header)"
            onClick={() => navigate("hromadka")}>
            Open Inbox
          </Button>
        </div>
      </header>

      <MetricRow className="s1-metrics" data-p="zapisDnes" sx={APA.metricRow}>
        <div className="s1-metric" sx={APA.metric}>
          <MetricCard label="Captured" value={model.notes.length} />
        </div>
        <div className="s1-metric" data-p="inbox" sx={APA.metric}>
          <MetricCard label="Waiting in Inbox" value={model.inbox.length} />
        </div>
        <div className="s1-metric" sx={APA.metric}>
          <MetricCard label="Filed" value={model.filed.length} />
        </div>
        <div className="s1-metric s1-metric-callout" sx={APA.callout}>
          <MetricCard label="Capture first" hint="New notes go to Inbox. Nothing is assigned without your action." />
          <Button className="s1-hit" size="small" variant="text" sx={APA.buttonText}
            aria-label="Open Inbox to sort captures later"
            onClick={() => navigate("hromadka")}>
            Sort later
          </Button>
        </div>
      </MetricRow>

      <div className="s1-columns" sx={{ gap: "var(--apa-s3)" }}>
        <div className="s1-main">
          <Card variant="outlined" className="s1-section" sx={APA.card}>
            <CardContent sx={APA.cardBody}>
              <div className="s1-section-head" sx={APA.sectionHead}>
                <Typography variant="h5" component="h3" sx={APA.sectionTitle}>
                  Put it somewhere safe
                </Typography>
                <Chip size="small" label="Note" sx={APA.chip} />
              </div>
              <form onSubmit={save}>
                <div data-p="psaniRukou">
                  {/* Sdileny TextField si aria-describedby sestavi sam z helperText
                      (Controls.jsx:200-206). Puvodni rucni odkaz na #capture-hint
                      se v nem prepisal na undefined, takze pole nemelo dostupny
                      popis, ackoliv viditelna napoveda existovala. Slovni zneni
                      napovedy zustava doslovne stejne. */}
                  {/* Audit 245/17 U4 C: chyba se predava do error, aby sdileny
                      TextField nastavil aria-invalid a spojil pole s chybovou
                      vetou, nejen s formularovym souhrnem. */}
                  <TextField
                    className="s1-field s1-measure"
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
                    error={error}
                    inputProps={{ "data-capture-draft": true }}
                    sx={APA.field}
                  />
                </div>
                {voicePreview && (
                  <Typography className="s1-measure" variant="body2" aria-live="polite" sx={APA.voice}>
                    {voicePreview}
                  </Typography>
                )}
                <div className="s1-actions" sx={APA.actions}>
                  {/* Mikrofon je trvala znacka akce z lokalni outline sady
                      (AppIcon / ikony.js, audit 196 G8), ne druha ikonova
                      knihovna. AppIcon skryva svuj svg pred cteckou, text
                      tlacitka zustava anglicky a cil 44 bodu se nemeni. */}
                  <Button className="s1-hit" variant="secondary" type="button" data-capture-voice
                    aria-pressed={!!microphone.current} onClick={toggleVoice}
                    sx={APA.buttonSecondary}
                    startIcon={<AppIcon name="mic" size={20} />}>
                    {microphone.current ? "Stop dictation" : "Dictate"}
                  </Button>
                  <Button className="s1-hit" variant="primary" type="submit" data-capture-save
                    disabled={!draft.trim()} sx={APA.buttonPrimary}>
                    Save to Inbox
                  </Button>
                </div>
                {voiceState && (
                  <UiAlert urgency="status" severity="info" className="s1-status" sx={APA.status}>{voiceState}</UiAlert>
                )}
                {/* Audit 245/17 U4 C: chyba se vykresluje v TextField pres
                    error, puvodni UiAlert by stejnou vetu oznamil dvakrat. */}
                {/* Potvrzeni pouziva action slot sdileneho UiAlert, aby akce
                    nebyla soucasti textu zpravy (audit 196 G4). */}
                {savedId && (
                  <UiAlert urgency="status" severity="success" className="s1-status" sx={APA.status}
                    data-capture-saved={savedId}
                    action={<Button size="small" variant="text" sx={APA.buttonText}
                      aria-label="Review saved note in Inbox"
                      onClick={() => navigate("hromadka")}>
                      Review it
                    </Button>}>
                    Note saved to Inbox.
                  </UiAlert>
                )}
              </form>
            </CardContent>
          </Card>
        </div>

        <aside className="s1-rail" sx={{ gap: "var(--apa-s2)" }}>
          <Card variant="outlined" className="s1-section" data-p="zapisPosledni" sx={APA.card}>
            <CardContent sx={APA.cardBody}>
              <div className="s1-section-head" sx={APA.sectionHead}>
                <Typography variant="h6" component="h3" sx={APA.railTitle}>Recent notes</Typography>
                {/* Cip popisuje seznam pod nadpisem, ne pocet Inboxu (ten
                    uz ukazuje samostatna metrika). Drive se cislo s nadpisem
                    nesedelo, byly-li mezi poslednimi zaznamy i zarazene.
                    Audit 245/17 U4 D pridava pojmenovani pro ctecku, hole
                    cislo by znelo bez souvislosti. */}
                <Chip size="small" label={String(recent.length)}
                  aria-label={`${recent.length} recent notes`} sx={APA.chip} />
              </div>
              {/* Sdileny EmptyState vystupoval drive bez symbolu (audit 196
                  G1). Ikona file-text prichazi z lokalni sady pres AppIcon,
                  barvu --apa-text-tertiary urcuje uz sdilena komponenta. */}
              {recent.length ? (
                <List className="s1-list" sx={APA.list}>
                  {recent.map((note) => (
                    <ListItem disableGutters className="s1-row" key={note.id}
                      data-capture-recent={note.id} sx={APA.row}>
                      <div className="s1-row-main" sx={APA.rowMain}>
                        <Typography variant="caption" sx={APA.rowMeta}>
                          {dateLabel(note.cas)}
                        </Typography>
                        <Typography className="s1-row-title" variant="subtitle2" component="h4" sx={APA.rowTitle}>
                          {note.text || "Untitled note"}
                        </Typography>
                        <Typography variant="caption" sx={APA.rowMeta}>
                          {sourceLabel(note.zdroj)}{note.zarazeno ? " · Filed" : " · Inbox"}
                        </Typography>
                      </div>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <EmptyState icon="file-text" sx={APA.empty}
                  title="No notes yet. The next thought starts here."
                  action={<Button className="s1-hit" size="small" variant="secondary" sx={APA.buttonSecondary}
                    aria-label="Open Inbox (no notes yet)"
                    onClick={() => navigate("hromadka")}>Open Inbox</Button>} />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="zapisMost" sx={APA.card}>
            <CardContent sx={APA.cardBody}>
              <Typography variant="h6" component="h3" sx={APA.railTitle}>Inbox workspace</Typography>
              <div className="s1-actions" sx={APA.actions}>
                <Button className="s1-hit" size="small" variant="text" data-go="hromadka" sx={APA.buttonText}
                  aria-label="Open Inbox workspace"
                  onClick={() => navigate("hromadka")}>Open Inbox</Button>
                <Button className="s1-hit" size="small" variant="text" data-go="zakazky" sx={APA.buttonText}
                  aria-label="Open Jobs"
                  onClick={() => navigate("zakazky")}>Jobs</Button>
                <Button className="s1-hit" size="small" variant="text" data-go="klienti" sx={APA.buttonText}
                  aria-label="Open Clients"
                  onClick={() => navigate("klienti")}>Clients</Button>
                <Button className="s1-hit" size="small" variant="text" data-go="kalendar" sx={APA.buttonText}
                  aria-label="Open Calendar"
                  onClick={() => navigate("kalendar")}>Calendar</Button>
              </div>
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="zapisSyntax" sx={APA.card}>
            <CardContent sx={APA.cardBody}>
              <Typography variant="h6" component="h3" sx={APA.railTitle}>Syntax · Quick note</Typography>
              <Typography className="s1-measure" variant="body2" sx={APA.measure}>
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
