import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  Chip,
  TextField,
  Typography,
} from "@mui/material";
import { UiDialog } from "../components/Overlays.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Klient-plus. Kanonicke rozsireni detailu klienta bez nove cesty k datum:
   klienti z D.db.klientu, historie z D.osaKlienta, kontakty a zapis z
   Etalon.klientiPlus (workspaces/Clients.jsx:131-138). Vybrany klient
   prichazi v Etalon.app.arg, stejne jako v klasickem detailu. */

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

export function ClientPlusWorkspace() {
  const [klienti, setKlienti] = useState(readClients);
  const [selectedId, setSelectedId] = useState(() => window.Etalon?.app?.arg || null);
  const [, setVerze] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [draft, setDraft] = useState({ jmeno: "", role: "", mail: "", tel: "" });
  const [chyba, setChyba] = useState("");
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
      data-ui="client-plus-workspace" data-people-selected-id={selectedId || ""}>
      <header className="s5-head">
        <p className="s5-eyebrow">Relationships · client workspace</p>
        <Typography className="s5-title" component="h1" variant="h4">{klient?.jmeno || "Client"}</Typography>
        <p className="s5-intro">{klient ? `${klient.kontakt || "No contact detail"} · ${klient.web || "No website"}` : "Choose a client from the register."}</p>
      </header>

      <Card className="s5-card" data-p="vypis-klienta">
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
          onChange={(e) => vybrat(e.target.value)}>
          <option value="">Choose a client</option>
          {klienti.map((k) => <option key={k.id} value={k.id}>{k.jmeno}</option>)}
        </TextField>
        {klient && (
          <div className="s5-actions">
            <Chip size="small" label={klient.stav} />
            {klient.odkud && <Chip size="small" label={klient.odkud} />}
          </div>
        )}
        {klient?.poznamka && <p className="s5-note">{klient.poznamka}</p>}
      </Card>

      {!klient ? (
        <Card className="s5-card">
          <div className="s5-empty" data-p="prazdno-klienta">
            <p className="s5-empty-title">No client selected.</p>
            <p className="s5-empty-copy">Every detail belongs to a client in the register. No record is invented here.</p>
          </div>
        </Card>
      ) : (
        <>
          <Card className="s5-card" data-p="kontakty">
            <h2 className="s5-card-title">Contacts</h2>
            {profil.contacts.length ? (
              <ul className="s5-list">
                {profil.contacts.map((c, i) => (
                  <li className="s5-row" key={c.id || `${c.jmeno}-${i}`} data-p="radek-kontaktu">
                    <span className="s5-row-main">
                      <strong>{c.jmeno || "Unnamed contact"}</strong>
                      <span className="s5-row-sub">{[c.role, c.mail, c.tel].filter(Boolean).join(" · ") || "No contact detail"}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="s5-empty" data-p="prazdno-kontaktu">
                <p className="s5-empty-title">No contacts on file.</p>
                <p className="s5-empty-copy">Add a person when you have one to record.</p>
              </div>
            )}
            <div className="s5-actions">
              <Button className="s5-hit" variant="outlined" data-akce="pridejKontakt"
                onClick={() => { setChyba(""); setDialog(true); }}>Add contact</Button>
            </div>
          </Card>

          <Card className="s5-card" data-p="historie">
            <h2 className="s5-card-title">Relationship history</h2>
            {profil.history.length ? (
              <ul className="s5-list">
                {profil.history.map((zaznam, i) => (
                  <li className="s5-row" key={`${zaznam.druh}-${zaznam.id}-${zaznam.kdy}-${i}`} data-p="radek-historie">
                    <span className="s5-row-main">
                      <time dateTime={zaznam.kdy}>{dateLabel(zaznam.kdy)}</time>
                      <span className="s5-row-sub">{zaznam.co || ""}</span>
                    </span>
                    <Chip size="small" label={zaznam.druh} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="s5-empty" data-p="prazdno-historie">
                <p className="s5-empty-title">This relationship has no recorded history yet.</p>
                <p className="s5-empty-copy">History appears here when an activity is logged.</p>
              </div>
            )}
          </Card>
        </>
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
            <Button className="s5-hit" onClick={() => setDialog(false)}>Cancel</Button>
            <Button className="s5-hit" variant="contained" data-akce="ulozKontakt" onClick={ulozKontakt}>Save contact</Button>
          </>
        }
      >
        <div className="s5-form">
          <TextField autoFocus required label="Name" fullWidth value={draft.jmeno}
            inputProps={{ "data-pole": "jmeno", "aria-describedby": chyba ? "kontakt-chyba" : undefined }}
            onChange={(e) => setDraft({ ...draft, jmeno: e.target.value })} />
          <TextField label="Role" fullWidth value={draft.role}
            inputProps={{ "data-pole": "role" }} onChange={(e) => setDraft({ ...draft, role: e.target.value })} />
          <TextField label="Email" type="email" fullWidth value={draft.mail}
            inputProps={{ "data-pole": "mail" }} onChange={(e) => setDraft({ ...draft, mail: e.target.value })} />
          <TextField label="Phone" fullWidth value={draft.tel}
            inputProps={{ "data-pole": "tel" }} onChange={(e) => setDraft({ ...draft, tel: e.target.value })} />
          {/* Barva chyby z --apa-danger misto legacy --neu-* odvozene z tridy
              s5-empty-copy, aby zustal kontrast v obou kuzich. */}
          {chyba && <p id="kontakt-chyba" role="alert" data-p="chyba-kontaktu" className="s5-empty-copy"
            style={{ color: "var(--apa-danger)" }}>{chyba}</p>}
        </div>
      </UiDialog>
    </Box>
  );
}

export default ClientPlusWorkspace;
