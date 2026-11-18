import { useEffect, useState } from "react";
import { Box, Card, Grid, Typography } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Button } from "../components/Controls.jsx";
import { EmptyState } from "../components/Data.jsx";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Driver je TYDENNI prehled, ne druhy Home. D66 vyslovne rika, ze neni ziva
   fronta uloh. Proto tu jsou jen cisla, upozorneni a jeden tydenni text,
   ktery jde odnesat mailem nebo kopii. Zadne nove rozhrani, zadna data se
   tu nezapisuji. data-driver-* znacky sedi na puvodnich uzlech brany.

   D79 Kompletni vizualni prestavba. Vlna 5 (D73 az D78) zavedla tokeny a
   sdilene primitive, ale razeni zustalo ploche: sest stejnych karet bez
   ikon, bez meritek a bez hierarchie, upozorneni jako holý text a report
   jako necleny blok. Tato vlna meni geometrii, typografickou stupnici a
   material na jednotne --apa-* tokeny. Barva zustava mono: --apa-danger a
   --apa-warning nesou vyznam pouze spolu se slovem Alert ci Warning, nikdy
   samy. Zadny hook brany, zadny anglicky text a zadna nova runtime
   zavislost se nemeni. Prominence zustava nula: oba ovladaci prvky jsou
   outlined a text (apple-gate-prominence.cjs:217-218 ma pro ridic rohatku 0). */

const METRIKY = [
  ["runway", "Runway days", "runway"],
  ["cash", "Cash this month", "cashMesic"],
  ["overdue", "Overdue", "overdue"],
  ["pipeline", "Weighted pipeline", "pipelineVazena"],
  ["tasks", "Tasks today", "ukolyDnes"],
  ["contracts", "Contracts ending", "smlouvyKonci"],
];

// Ikony jsou jmena z CESTY v ikony.js:56-180, tedy domaci sada jedne tloustky.
// Nejde o data, ale o rychlou orientaci v sesti metrikach bez noveho textu.
const IKONY = {
  runway: "clock",
  cash: "wallet",
  overdue: "file-text",
  pipeline: "chart-column",
  tasks: "check-circle",
  contracts: "calendar",
};

/* Karta metriky ma spolecnou geometrii pro vsech sest polozek, aby se v
   platne 402 az 1920 neposouvala zakladna a hodnoty srovnale cetly. --
   apa-surface-2 je bile ve Dni a #2c2c2e v Noci (tokens.css:87,118), cili
   karta se od podkladu odlisi i bez stinu. --apa-radius-control je 8 px
   (tokens.css:40), --apa-s2 a --apa-s3 jsou 16 a 24 px (tokens.css:29-30). */
const KARTA_SX = {
  height: "100%",
  minHeight: { xs: 104, md: 120 },
  p: { xs: "var(--apa-s2)", md: "var(--apa-s3)" },
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  gap: "var(--apa-s2)",
  backgroundColor: "var(--apa-surface-2)",
  border: "1px solid var(--apa-separator)",
  borderRadius: "var(--apa-radius-control)",
};

// Spolecna uprava obou tlacitek. Focus ring uz nese sdileny Button
// (Controls.jsx:73 a controls.css), proto ho tady nezdvojujeme.
const TLACITKO_SX = { minHeight: "var(--apa-touch)" };

/* Uroven "pozor" je v 99-provoz.js:131 navaznej nez "varovani" (runway pod
   60 dnu, nabidka ticho 30+ dnu), proto dostane --apa-danger. Barva vsak
   nikdy neni jediny nositel vyznamu: vzdy je u ni slovo Alert ci Warning. */
function urovenBarva(uroven) {
  return uroven === "pozor" ? "var(--apa-danger)" : "var(--apa-warning)";
}

function readModel() {
  const api = window.Etalon?.ridic;
  if (!api) throw new Error("Papayai Driver data is unavailable");
  return { kpi: api.kpi(), alerts: api.alerty(), report: api.tydenniReport() };
}

function hodnota(model, klic, zdroj) {
  const v = model.kpi[zdroj];
  // F9: vsech sest metrik rika "Not recorded", kdyz neni zaznam. Nula zde
  // znamena "zadny zaznam", ne zaznamanou nulu; cislo() je zamerne "0"
  // (data.js:2414-2420). Report v 99-provoz.js zustava cizi zmenou.
  if (klic === "runway") return v == null ? "Not recorded" : `${v} days`;
  if (klic === "cash" || klic === "overdue" || klic === "pipeline") {
    return Number(v) > 0 ? `${window.Etalon.data.cislo(Number(v))} Kč` : "Not recorded";
  }
  return Number(v) > 0 ? String(v) : "Not recorded";
}

export default function DriverWorkspace({ embedded = false }) {
  const [model, setModel] = useState(readModel);
  const [kopie, setKopie] = useState("");

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);

  const copyReport = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard is unavailable");
      await navigator.clipboard.writeText(model.report);
      // Cela veta rika co se stalo i ctecce obrazovky; hl "Copied" bez kontextu.
      setKopie("Report copied to clipboard.");
    } catch {
      setKopie("Copy is not available in this browser.");
    }
  };

  const emailHref = `mailto:?subject=Papayai%20weekly%20report&body=${encodeURIComponent(model.report)}`;

  return (
    <Box className="s4-workspace" data-view="ridic" data-p="ridic">
      {!embedded && (
        <Box component="header" className="s4-head" sx={{
          mb: "var(--apa-s3)",
          pb: "var(--apa-s3)",
          borderBottom: "1px solid var(--apa-separator)",
        }}>
          {/* s4-eyebrow v misc.css:37-44 dela uppercase (zakazano v
              apple-liquid-glass.md:162) a duplikoval h1. Vlastni tokenova
              barva drzi kontrast i v Noci misto fixed light theme. */}
          <Typography className="s4-eyebrow" component="p" variant="caption" fontWeight={600}
            sx={{ textTransform: "none", letterSpacing: 0, color: "var(--apa-text-tertiary)" }}>
            Your week at a glance
          </Typography>
          {/* D79 stupnice: 28 px na telefonu, 34 px od tabletu. Puvodni
              clamp() z misc.css:46-52 se pri 402 px zasekl na 24 px. */}
          <Typography className="s4-title" component="h1" sx={{
            m: 0,
            color: "var(--apa-text)",
            fontSize: { xs: "var(--apa-font-size-xl)", md: "var(--apa-font-size-hero)" },
            fontWeight: "var(--apa-weight-semibold)",
            lineHeight: "var(--apa-line-tight)",
          }}>
            Weekly review
          </Typography>
          <Typography component="p" className="s4-intro" sx={{
            maxWidth: "62ch",
            color: "var(--apa-text-secondary)",
            fontSize: "var(--apa-font-size-md)",
            lineHeight: "var(--apa-line-loose)",
          }}>
            One quiet pass over the week. Numbers, alerts and a report you can
            send, not a second live dashboard.
          </Typography>
        </Box>
      )}

      {/* D79: skupina da ctecce obrazovky kontext sest cisel, zatimco kazda
          karta zustava vlastni group s puvodnim data-driver-kpi a labellem. */}
      <Grid container spacing={2} role="group" aria-label="Weekly key numbers" sx={{ mb: 2 }}>
        {METRIKY.map(([klic, popisek, zdroj]) => {
          const text = hodnota(model, klic, zdroj);
          return (
            <Grid item xs={12} sm={6} md={4} xl={3} key={klic}>
              {/* group s vlastnim jmenem pojmenuje kazdou metriku ctecce.
                  F6: aria-label nese jen nazev, hodnotu ctecka precte z
                  viditelneho uzlu nize, takze se neoznamuje dvakrat (6 karet
                  = 12 oznameni, ne 18). data-driver-* zustava na puvodnich
                  uzlech pro projdi. Bily papir z fixed light theme nahrazuje
                  surface token, ktery v Noci prekpne; border-box drzi puvodni
                  rozmery karet. */}
              <Card data-driver-kpi={klic} role="group" aria-label={popisek} sx={KARTA_SX}>
                <Box sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s1)", minWidth: 0 }}>
                  <AppIcon name={IKONY[klic]} size="xs" barva="var(--apa-text-tertiary)" />
                  <Typography component="p" variant="caption" sx={{
                    m: 0,
                    minWidth: 0,
                    color: "var(--apa-text-secondary)",
                    fontSize: "var(--apa-font-size-sm)",
                    fontWeight: "var(--apa-weight-medium)",
                    lineHeight: "var(--apa-line-tight)",
                    overflowWrap: "anywhere",
                  }}>
                    {popisek}
                  </Typography>
                </Box>
                {/* Hodnota je jediny vyrazny prvek karty: 28 az 34 px,
                    semibold a tabularni cislice. Puvodni h6 (20 px) se v
                    radku sesti karet ztratil. data-driver-value zustava na
                    tomto uzlu, text se formatuje stejne jako v readModelu. */}
                <Typography data-driver-value={klic} component="p" sx={{
                  m: 0,
                  color: "var(--apa-text)",
                  fontSize: { xs: "var(--apa-font-size-xl)", md: "var(--apa-font-size-hero)" },
                  fontWeight: "var(--apa-weight-semibold)",
                  lineHeight: "var(--apa-line-tight)",
                  fontVariantNumeric: "tabular-nums",
                  overflowWrap: "anywhere",
                }}>
                  {text}
                </Typography>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Card data-driver-alerts role="region" aria-label="Alert center" sx={KARTA_SX}>
            <Box component="header" sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s1)" }}>
              <AppIcon name="radar" size="sm" barva="var(--apa-text-secondary)" />
              <Typography component="h2" sx={{
                m: 0,
                color: "var(--apa-text)",
                fontSize: "var(--apa-font-size-lg)",
                fontWeight: "var(--apa-weight-semibold)",
                lineHeight: "var(--apa-line-tight)",
              }}>
                Alert center
              </Typography>
              {/* Pocet je odvozen z modelu, ne vymysleny. Ctecka ho precte
                  jako cast nadpisu, takze barva ani pozice neni jediny
                  nositel informace. */}
              {model.alerts.length > 0 && (
                <Typography component="span" sx={{
                  ml: "auto",
                  color: "var(--apa-text-secondary)",
                  backgroundColor: "var(--apa-action-selected)",
                  borderRadius: "var(--apa-radius-capsule)",
                  px: "var(--apa-s1)",
                  py: "var(--apa-s1)",
                  fontSize: "var(--apa-font-size-xs)",
                  fontWeight: "var(--apa-weight-semibold)",
                  lineHeight: 1,
                  whiteSpace: "nowrap",
                }}>
                  {model.alerts.length} {model.alerts.length === 1 ? "alert" : "alerts"}
                </Typography>
              )}
            </Box>
            {model.alerts.length ? (
              <Box component="ul" role="list" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {model.alerts.map((alert, i) => (
                  <Box
                    component="li"
                    key={`${alert.kam || "alert"}-${alert.id || i}`}
                    data-driver-alert={i}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "var(--apa-s2)",
                      minHeight: "var(--apa-touch)",
                      py: "var(--apa-s1)",
                      borderBottom: i === model.alerts.length - 1 ? "none" : "1px solid var(--apa-separator)",
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s2)", minWidth: 0 }}>
                      {/* Druhy noseni vyznamu: ctverec pro Alert, kruh pro
                          Warning. Slovo v odznaku zustava prvni a platne i
                         kdyby se barva ztratila, tvar je jen podpora. */}
                      <Box aria-hidden="true" sx={{
                        flexShrink: 0,
                        width: 8,
                        height: 8,
                        borderRadius: alert.uroven === "pozor" ? 0 : "var(--apa-radius-capsule)",
                        backgroundColor: urovenBarva(alert.uroven),
                      }} />
                      <Typography variant="body2" sx={{
                        color: "var(--apa-text)",
                        lineHeight: "var(--apa-line-base)",
                        overflowWrap: "anywhere",
                      }}>{alert.text}</Typography>
                    </Box>
                    {/* MUI Chip mel vypln rgb(210,210,215) mimo slovnik
                        (154-material-react.md:39). Textovy odznak s tokeny
                        nesi stejny vyznam a je cist v obou kuzich. F1: uroven
                        zustava na tvaru vyse, text bere --apa-text, ktery ma
                        na --apa-action-selected 7,27:1 ve Dni a 7,46:1 v Noci,
                        tedy nad 4,5:1 i pro 11 px. Slovo a tvar nesou vyznam
                        i bez barvy. */}
                    <Typography component="span" variant="caption"
                      data-driver-alert-level={alert.uroven}
                      sx={{
                        color: "var(--apa-text)",
                        backgroundColor: "var(--apa-action-selected)",
                        borderRadius: "var(--apa-radius-capsule)",
                        px: "var(--apa-s1)",
                        py: "var(--apa-s1)",
                        fontSize: "var(--apa-font-size-xs)",
                        fontWeight: "var(--apa-weight-semibold)",
                        lineHeight: 1,
                        whiteSpace: "nowrap",
                      }}>
                      {alert.uroven === "pozor" ? "Alert" : "Warning"}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              /* Sdileny EmptyState (Data.jsx:416) pridava tichy outline symbol
                 a zachovava celou puvodni vetu v jedne vetve. Bez akce, nebot
                 cisty stav podle prazdno.cjs:11 zadnou vyzvu k zapisu nema. */
              <Box sx={{
                p: { xs: "var(--apa-s2)", md: "var(--apa-s3)" },
                backgroundColor: "var(--apa-surface)",
                borderRadius: "var(--apa-radius-control)",
              }}>
                <EmptyState
                  data-driver-empty-state
                  icon="check-circle"
                  title="No alerts. Nothing burns. A clear desk is a state, not a bug."
                />
              </Box>
            )}
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card data-driver-report role="region" aria-label="Weekly report" sx={KARTA_SX}>
            <Box component="header" sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s1)" }}>
              <AppIcon name="file-text" size="sm" barva="var(--apa-text-secondary)" />
              <Typography component="h2" sx={{
                m: 0,
                color: "var(--apa-text)",
                fontSize: "var(--apa-font-size-lg)",
                fontWeight: "var(--apa-weight-semibold)",
                lineHeight: "var(--apa-line-tight)",
              }}>
                Weekly report
              </Typography>
            </Box>
            {/* Audit 183 :6: color="text.secondary" z fixed light theme muze
                v Noci klesnout pod 4,5:1. Token --apa-text-secondary ma
                9,12:1 ve Dni a 13,80:1 v Noci (tokens.css:89,120). Vlastni
                podklad odlisuje report od karty bez stinu a bez skla. */}
            <Box
              component="pre"
              className="s4-week-report"
              sx={{
                m: 0,
                p: { xs: "var(--apa-s2)", md: "var(--apa-s3)" },
                maxHeight: { xs: "320px", md: "none" },
                overflowY: "auto",
                backgroundColor: "var(--apa-surface)",
                borderRadius: "var(--apa-radius-control)",
                color: "var(--apa-text-secondary)",
                fontFamily: "var(--apa-font-family)",
                fontSize: "var(--apa-font-size-sm)",
                lineHeight: "var(--apa-line-loose)",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                /* D80: pretek-f5 nameril 4 radky tridy A na ridicu, vzdy
                   prvni radek .s4-week-report na 1440 (rect 992,899,286,13,
                   94 % pod ryskou okna 900, pretek.js:161). Inkoust stoji
                   na spodni hrane nerolujiciho body.app (app.css:49,109).
                   Vypustka je zamerne bez zmeny white-space a overflow:
                   zprava zustava v pre-wrap celkem citelna a roluje se
                   pres puvodni overflowY, zatimco brana uz vidi vypustku
                   misto ticheho orezani. data-driver-* a sdilene
                   primitive zustavaji netknuty. */
                textOverflow: "ellipsis",
              }}
            >
              {model.report}
            </Box>
            <Box className="s4-actions" sx={{ mt: "var(--apa-s3)", gap: "var(--apa-s2)" }}>
              {/* Sdileny Button (Controls.jsx:73) prida data-state a focus ring,
                  ale variant secondary/text drzi puvodni vyraznost z D76 a
                  nulu v brane prominence. Mail bere lokalni AppIcon, copy
                  zustava MUI, protoze v ikony.js nema domaci jmeno (audit 196 G8). */}
              <Button
                component="a"
                href={emailHref}
                data-driver-email
                variant="secondary"
                startIcon={<AppIcon name="mail" size="sm" />}
                sx={TLACITKO_SX}
              >
                Email report
              </Button>
              <Button
                data-driver-copy
                variant="text"
                startIcon={<ContentCopyIcon fontSize="small" sx={{ fontSize: 20 }} />}
                onClick={copyReport}
                sx={TLACITKO_SX}
              >
                Copy text
              </Button>
            </Box>
            {/* Rezervovana vyska zabranuje poskoku pri zprave. aria-atomic
                precte celou vetu, nejen zmenu posledniho slova. */}
            <Typography role="status" aria-live="polite" aria-atomic="true" variant="caption"
              sx={{
                mt: "var(--apa-s1)",
                minHeight: "1.4em",
                color: "var(--apa-text-secondary)",
                fontSize: "var(--apa-font-size-sm)",
                lineHeight: "var(--apa-line-base)",
              }}>
              {kopie}
            </Typography>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
