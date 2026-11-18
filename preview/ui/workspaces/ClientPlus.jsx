import { useEffect, useId, useState } from "react";
import {
  Box,
  Button,
  Card,
  Chip,
  TextField,
  Typography,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { UiAlert, UiDialog } from "../components/Overlays.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Klient-plus. Kanonicke rozsireni detailu klienta bez nove cesty k datum:
   klienti z D.db.klientu, historie z D.osaKlienta, kontakty a zapis z
   Etalon.klientiPlus (workspaces/Clients.jsx:131-138). Vybrany klient
   prichazi v Etalon.app.arg, stejne jako v klasickem detailu. */

/* Os a nese druhy jako "zakazka" ci "platba" (data.js:5326-5364), tedy
   klicove slovo z datove vrstvy. Anglicky UI ho nesmi vypsat doslova,
   stejne jako Clients.jsx:145-148 preklada text pres denik.anglicky().
   Mapa je preklad stabilnich klicu, ne zadne nove business data. */
const HISTORY_TYPE = {
  klient: "Client",
  zakazka: "Job",
  platba: "Payment",
  nabidka: "Proposal",
  slib: "Promise",
  zapis: "Note",
  aktivita: "Activity",
  ukol: "Task",
  osoba: "Person",
};

/* Stav klienta je take klic z dat (lead/klient/ztraceny). Puvodni Chip
   ho vypisoval doslova, takze anglicky UI ukazoval "klient" a "ztraceny".
   Stejny slovnik jako Clients.jsx:23, zadne nove hodnoty. */
const STATUS = { lead: "Lead", klient: "Client", ztraceny: "Lost" };

/* Jeden slovnik pro celou obrazovku. Puvodni soubor cet barvy z
   --neu-ink-2 (missing-routes.css:31, :127), ktery nereaguje na system
   light/dark. --apa-* z tokens.css:84-137 ma v obou kuzich namereno
   4,5:1 nebo vice, takze sekundarni text neni v noci neciteln. */
const T = {
  ink: "var(--apa-text, inherit)",
  ink2: "var(--apa-text-secondary, var(--neu-ink-2, inherit))",
  ink3: "var(--apa-text-tertiary, var(--neu-ink-2, inherit))",
  line: "var(--apa-separator, var(--mat-separator, rgba(127, 127, 127, 0.3)))",
  fill: "var(--apa-surface, var(--mat-regular, transparent))",
  font: "var(--apa-font-family, inherit)",
};

/* Karta i nadpis pouzivaji jen hodnoty z --apa-*. Pevne vysky chybi
   zamerne: text musi ustat 200% Dynamic Type bez orezu. */
const KARTA_SX = {
  minWidth: 0,
  padding: { xs: "var(--apa-s2, 16px)", md: "var(--apa-s3, 24px)" },
  background: T.fill,
  border: `1px solid ${T.line}`,
  borderRadius: "var(--apa-radius-control, 8px)",
};
const NADPIS_SX = {
  margin: "0 0 var(--apa-s2, 16px)",
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-lg, 20px)",
  fontWeight: "var(--apa-weight-semibold, 600)",
  lineHeight: "var(--apa-line-tight, 1.15)",
  color: T.ink,
};
const RADA_SX = {
  minHeight: "var(--apa-touch, 44px)",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: "var(--apa-s1, 8px) var(--apa-s2, 16px)",
  paddingBlock: "var(--apa-s1, 8px)",
  borderBottom: `1px solid ${T.line}`,
  "&:last-child": { borderBottom: 0 },
};
const SUB_SX = {
  color: T.ink2,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-sm, 13px)",
  lineHeight: "var(--apa-line-base, 1.4)",
  overflowWrap: "anywhere",
};
const TLACITKO_SX = {
  minHeight: "var(--apa-touch, 44px)",
  textTransform: "none",
  fontFamily: T.font,
};

function historyType(druh) {
  return HISTORY_TYPE[druh] || "Activity";
}

/* Preklad textu osy stejne jako v Clients.jsx:157-160. zaznam.co nese
   ceske slovo druhu z data.js:5359 (velkeSlovo) nebo cesky stav nabidky
   z data.js:5345; 42-denik.js:103-116 oba tvary prevadi anglicky. */
function historyText(co) {
  const translate = window.Etalon?.denik?.anglicky;
  return typeof translate === "function" ? translate(co) : co;
}

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai client data is unavailable");
  return D;
}

/* Historie drive vypisovala surove razitko ISO, takze radek nesl
   "2026-08-29T09:12:03.114Z" misto "August 29". datum() uz sam orezava
   casovou cast pres denNeboNic, proto se posila puvodni hodnota, ne Date
   z zDne() (audit 185-clients.md:46). Fallback "No date" zustava puvodni. */
function dateLabel(value) {
  if (!value) return "No date";
  return data().datum(value) || "No date";
}

function readClients() {
  return (data().db.klienti || []).filter((k) => k && k.jmeno).map((k) => ({
    id: k.id,
    jmeno: k.jmeno,
    kontakt: k.kontakt || "",
    web: k.web || "",
    odkud: k.odkud || "",
    poznamka: k.poznamka || "",
    stav: k.stav || "klient",
  }));
}

function readProfile(id) {
  if (!id) return { history: [], contacts: [] };
  const D = data();
  return {
    history: typeof D.osaKlienta === "function" ? D.osaKlienta(id, 8) : [],
    contacts: typeof window.Etalon?.klientiPlus?.kontakty === "function"
      ? window.Etalon.klientiPlus.kontakty(id)
      : [],
  };
}

/* Prazdny stav dostava jednu tichou ikonu z lokalni sady AppIcon, stejne
   jako Clients.jsx:187 a :564. --apa-text-tertiary ma namereno 5,07:1
   v Dni a 8,16:1 v Noci (tokens.css:90 a :121), takze ikona neni
   neviditelna dekorace. Texty zustavaji doslova, aby prazdno brana
   cetla stejny stav. */
function EmptyState({ icon, title, copy, ...rest }) {
  return (
    <Box className="s5-empty" {...rest} sx={{
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
      gap: "var(--apa-s1, 8px)",
      paddingBlock: "var(--apa-s3, 24px)",
      color: T.ink2,
    }}>
      <AppIcon name={icon} size={32} barva="var(--apa-text-tertiary, inherit)" />
      <Typography component="p" className="s5-empty-title" sx={{
        margin: 0,
        color: T.ink,
        fontFamily: T.font,
        fontSize: "var(--apa-font-size-md, 15px)",
        fontWeight: "var(--apa-weight-semibold, 600)",
        lineHeight: "var(--apa-line-base, 1.4)",
        overflowWrap: "anywhere",
      }}>{title}</Typography>
      <Typography component="p" className="s5-empty-copy" sx={SUB_SX}>{copy}</Typography>
    </Box>
  );
}

export function ClientPlusWorkspace() {
  const [klienti, setKlienti] = useState(readClients);
  const [selectedId, setSelectedId] = useState(() => window.Etalon?.app?.arg || null);
  const [, setVerze] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [draft, setDraft] = useState({ jmeno: "", role: "", mail: "", tel: "" });
  const [chyba, setChyba] = useState("");
  const vyberId = useId();
  const kontaktyId = useId();
  const historieId = useId();
  const profil = readProfile(selectedId);
  const klient = klienti.find((k) => k.id === selectedId) || null;

  useEffect(() => {
    const arg = window.Etalon?.app?.arg;
    if (arg) setSelectedId(arg);
  }, []);

  useEffect(() => subscribeDataChanged(() => {
    setKlienti(readClients());
    setVerze((x) => x + 1);
  }), []);

  const vybrat = (id) => {
    setSelectedId(id);
    setVerze((x) => x + 1);
  };

  const ulozKontakt = () => {
    const jmeno = draft.jmeno.trim();
    if (!jmeno) { setChyba("A contact person needs a name."); return; }
    if (!selectedId) { setChyba("Choose a client first."); return; }
    const id = window.Etalon.klientiPlus?.pridejKontakt?.(selectedId, {
      jmeno,
      role: draft.role.trim(),
      mail: draft.mail.trim(),
      tel: draft.tel.trim(),
    });
    if (!id) { setChyba("The contact was not saved."); return; }
    setDialog(false);
    setDraft({ jmeno: "", role: "", mail: "", tel: "" });
    setChyba("");
    setVerze((x) => x + 1);
  };

  return (
    <Box component="main" className="s5-workspace s5-klient-plus" data-view="klient-plus" data-p="klient-plus"
      data-ui="client-plus-workspace" data-people-selected-id={selectedId || ""}
      sx={{
        width: "100%",
        maxWidth: "var(--ui-content, 1440px)",
        mx: "auto",
        padding: { xs: "var(--apa-s2, 16px)", md: "var(--apa-s3, 24px)" },
        paddingBottom: "calc(var(--apa-s3, 24px) + env(safe-area-inset-bottom, 0px))",
        gap: { xs: "var(--apa-s2, 16px)", md: "var(--apa-s3, 24px)" },
        fontFamily: T.font,
        color: T.ink,
      }}>
      <header className="s5-head" sx={{ minWidth: 0 }}>
        <Typography component="p" className="s5-eyebrow" sx={{
          margin: "0 0 var(--apa-s1, 8px)",
          color: T.ink3,
          fontFamily: T.font,
          fontSize: "var(--apa-font-size-xs, 11px)",
          fontWeight: "var(--apa-weight-semibold, 600)",
          letterSpacing: "0.08em",
          lineHeight: "var(--apa-line-tight, 1.15)",
          textTransform: "uppercase",
        }}>Relationships · client workspace</Typography>
        <Typography className="s5-title" component="h1" sx={{
          margin: 0,
          color: T.ink,
          fontFamily: T.font,
          fontSize: { xs: "var(--apa-font-size-xl, 28px)", md: "var(--apa-font-size-hero, 34px)" },
          fontWeight: "var(--apa-weight-semibold, 600)",
          lineHeight: "var(--apa-line-tight, 1.15)",
          overflowWrap: "anywhere",
        }}>{klient?.jmeno || "Client"}</Typography>
        <Typography component="p" className="s5-intro" sx={{
          margin: "var(--apa-s1, 8px) 0 0",
          color: T.ink2,
          fontFamily: T.font,
          fontSize: "var(--apa-font-size-md, 15px)",
          lineHeight: "var(--apa-line-base, 1.4)",
          overflowWrap: "anywhere",
        }}>{klient ? `${klient.kontakt || "No contact detail"} · ${klient.web || "No website"}` : "Choose a client from the register."}</Typography>
      </header>

      <Card className="s5-card" data-p="vypis-klienta" component="section" aria-labelledby={vyberId} sx={KARTA_SX}>
        <Typography component="h2" id={vyberId} className="s5-card-title" sx={NADPIS_SX}>Client register</Typography>
        {/* Brana role (b97edf7) nasla na klient-plus 1x bezRole ze skryteho
            input.MuiSelect-nativeInput, 4 nalezly za 4 kombinace sirka x
            skin. Nativni select ho nevykresli, jmeno dava viditelny label
            pres for/id a stejny aria-label v SelectProps.inputProps.
            vybrat() i data-pole zustavaji netknute. Prazdna option dava
            nevybranemu selectu viditelnou napovedu misto bileho policka
            (audit 185-clients.md:45); je soucasti nativniho selectu, takze
            geometrie zavreneho ovladace zustava bez zmeny. */}
        <TextField select label="Client" fullWidth value={selectedId || ""} data-pole="klient"
          SelectProps={{ native: true, inputProps: { "aria-label": "Client" } }}
          onChange={(e) => vybrat(e.target.value)}
          sx={{
            "& .MuiInputBase-root": { minHeight: "var(--apa-touch, 44px)" },
            "& .MuiInputLabel-root": { fontFamily: T.font, color: T.ink2 },
            "& .MuiSelect-select": { fontFamily: T.font, fontSize: "var(--apa-font-size-md, 15px)" },
          }}>
          <option value="">Choose a client</option>
          {klienti.map((k) => <option key={k.id} value={k.id}>{k.jmeno}</option>)}
        </TextField>
        {klient && (
          <Box className="s5-actions" sx={{ display: "flex", flexWrap: "wrap", gap: "var(--apa-s1, 8px)", marginTop: "var(--apa-s2, 16px)" }}>
            <Chip size="small" label={STATUS[klient.stav] || "Client"} sx={{ fontFamily: T.font }} />
            {klient.odkud && <Chip size="small" label={klient.odkud} sx={{ fontFamily: T.font }} />}
          </Box>
        )}
        {klient?.poznamka && (
          <Typography component="p" className="s5-note" sx={{ margin: "var(--apa-s2, 16px) 0 0", ...SUB_SX }}>
            {klient.poznamka}
          </Typography>
        )}
      </Card>

      {!klient ? (
        <Card className="s5-card" sx={KARTA_SX}>
          <EmptyState icon="users" data-p="prazdno-klienta"
            title="No client selected."
            copy="Every detail belongs to a client in the register. No record is invented here." />
        </Card>
      ) : (
        /* D79 dvousloupcova kompozice od 900 px (sirky 1024/1440/1920),
           na telefonu 402 a tabletu 768 je poradi jedno sloupcove.
           Zmena geometrie meri mezery a kompozice, proto ji integrator
           prepise pres ZNOVU, rucne se rohatka nedotkne. */
        <Box sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
          gap: { xs: "var(--apa-s2, 16px)", md: "var(--apa-s3, 24px)" },
          alignItems: "start",
        }}>
          <Card className="s5-card" data-p="kontakty" component="section" aria-labelledby={kontaktyId} sx={KARTA_SX}>
            <Typography component="h2" id={kontaktyId} className="s5-card-title" sx={NADPIS_SX}>Contacts</Typography>
            {profil.contacts.length ? (
              <Box component="ul" className="s5-list" role="list" aria-label="Contact people" sx={{ display: "flex", flexDirection: "column", margin: 0, padding: 0, listStyle: "none" }}>
                {profil.contacts.map((c, i) => (
                  <Box component="li" className="s5-row" key={c.id || `${c.jmeno}-${i}`} data-p="radek-kontaktu" sx={RADA_SX}>
                    <Box component="span" className="s5-row-main" sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "2px", overflowWrap: "anywhere" }}>
                      <Box component="strong" sx={{ color: T.ink, fontFamily: T.font, fontSize: "var(--apa-font-size-md, 15px)", fontWeight: "var(--apa-weight-semibold, 600)", lineHeight: "var(--apa-line-base, 1.4)" }}>
                        {c.jmeno || "Unnamed contact"}
                      </Box>
                      <Box component="span" className="s5-row-sub" sx={SUB_SX}>
                        {[c.role, c.mail, c.tel].filter(Boolean).join(" · ") || "No contact detail"}
                      </Box>
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <EmptyState icon="users" data-p="prazdno-kontaktu"
                title="No contacts on file."
                copy="Add a person when you have one to record." />
            )}
            <Box className="s5-actions" sx={{ display: "flex", flexWrap: "wrap", gap: "var(--apa-s1, 8px)", marginTop: "var(--apa-s2, 16px)" }}>
              <Button className="s5-hit" variant="outlined" data-akce="pridejKontakt"
                onClick={() => { setChyba(""); setDialog(true); }} sx={TLACITKO_SX}>Add contact</Button>
            </Box>
          </Card>

          <Card className="s5-card" data-p="historie" component="section" aria-labelledby={historieId} sx={KARTA_SX}>
            <Typography component="h2" id={historieId} className="s5-card-title" sx={NADPIS_SX}>Relationship history</Typography>
            {profil.history.length ? (
              <Box component="ul" className="s5-list" role="list" aria-label="Relationship events" sx={{ display: "flex", flexDirection: "column", margin: 0, padding: 0, listStyle: "none" }}>
                {profil.history.map((zaznam, i) => (
                  <Box component="li" className="s5-row" key={`${zaznam.druh}-${zaznam.id}-${zaznam.kdy}-${i}`} data-p="radek-historie" sx={RADA_SX}>
                    <Box component="span" className="s5-row-main" sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "2px", overflowWrap: "anywhere" }}>
                      <Box component="time" dateTime={zaznam.kdy} sx={{ color: T.ink, fontFamily: T.font, fontSize: "var(--apa-font-size-md, 15px)", lineHeight: "var(--apa-line-base, 1.4)" }}>
                        {dateLabel(zaznam.kdy)}
                      </Box>
                      <Box component="span" className="s5-row-sub" sx={SUB_SX}>{historyText(zaznam.co)}</Box>
                    </Box>
                    <Chip size="small" label={historyType(zaznam.druh)} sx={{ alignSelf: "flex-start", fontFamily: T.font, fontSize: "var(--apa-font-size-xs, 11px)" }} />
                  </Box>
                ))}
              </Box>
            ) : (
              <EmptyState icon="history" data-p="prazdno-historie"
                title="This relationship has no recorded history yet."
                copy="History appears here when an activity is logged." />
            )}
          </Card>
        </Box>
      )}

      {/* HIG 2.7: dialog musi mit zrejmou cestu ven. Puvodni holed MUI Dialog
          mel jen Cancel a Save bez zaviraciho X a bez aria-modal. Sdilena
          UiDialog pridava ikonovy Close s anglickym aria-label, aria-modal,
          aria-labelledby, focus trap a navrat fokusu. Vsechny texty, pole i
          data-akce zustavaji puvodni (audit 195-a11y-lens.md:135). */}
      <UiDialog
        open={dialog}
        onClose={() => setDialog(false)}
        title="Add a contact person"
        description="Only a name is required. The rest is optional."
        fullWidth
        maxWidth="sm"
        data-p="formular-kontaktu"
        actions={
          <>
            <Button className="s5-hit" onClick={() => setDialog(false)} sx={TLACITKO_SX}>Cancel</Button>
            <Button className="s5-hit" variant="contained" data-akce="ulozKontakt" onClick={ulozKontakt} sx={TLACITKO_SX}>Save contact</Button>
          </>
        }
      >
        <Box className="s5-form" sx={{ display: "grid", gap: "var(--apa-s2, 16px)", marginTop: "var(--apa-s2, 16px)" }}>
          <TextField autoFocus required label="Name" fullWidth value={draft.jmeno}
            inputProps={{ "data-pole": "jmeno", "aria-describedby": chyba ? "kontakt-chyba" : undefined }}
            onChange={(e) => setDraft({ ...draft, jmeno: e.target.value })} />
          <TextField label="Role" fullWidth value={draft.role}
            inputProps={{ "data-pole": "role" }} onChange={(e) => setDraft({ ...draft, role: e.target.value })} />
          <TextField label="Email" type="email" fullWidth value={draft.mail}
            inputProps={{ "data-pole": "mail" }} onChange={(e) => setDraft({ ...draft, mail: e.target.value })} />
          <TextField label="Phone" fullWidth value={draft.tel}
            inputProps={{ "data-pole": "tel" }} onChange={(e) => setDraft({ ...draft, tel: e.target.value })} />
          {/* Puvodni inline barva --apa-danger je v obou kuzich #d70015 a na
              tmavem povrchu by klesla pod 4,5:1. Ani sdilena UiAlert neni
              imunni: theme.jsx:253-258 dava error.main stejny #d70015, proto
              text prebera skin-aware --ui-danger-text (overlays.css:76)
              a nechame si role=alert, aria-live i puvodni id a hook. */}
          {chyba && <UiAlert id="kontakt-chyba" severity="error" data-p="chyba-kontaktu"
            sx={{ color: "var(--ui-danger-text, var(--apa-danger))", fontFamily: T.font, fontSize: "var(--apa-font-size-sm, 13px)" }}>
            {chyba}
          </UiAlert>}
        </Box>
      </UiDialog>
    </Box>
  );
}

export default ClientPlusWorkspace;
