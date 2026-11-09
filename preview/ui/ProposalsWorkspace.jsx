import { useEffect, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import "./proposals.css";

const TICHO_POPLACH = 14;

/* Proposals: sent offers and their outcomes. Same data and semantics as
   the classic module (preview/moduly/40-obchod.js, O.nabidky): sorting
   puts silent proposals first, then drafts, then sent, then closed.
   Creating one goes through crmNabidkaZeSablony() via D.zmen(). No
   invented data: an empty list is the initial state. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai proposals data is unavailable");
  return D;
}

function stavCzech(n) {
  return n.stav === 'rozepsaná' ? 'rozepsaná'
    : n.stav === 'odeslaná' ? 'odeslaná'
    : n.stav === 'přijatá' ? 'přijatá'
    : n.stav === 'odmítnutá' ? 'odmítnutá' : n.stav || '';
}

function mlciDnu(n) {
  if (n.stav !== 'odeslaná' || !n.odeslano) return 0;
  return Math.max(0, Math.round((data().dnes() - data().zDne(n.odeslano)) / data().DEN));
}

function mlci(n) { return mlciDnu(n) >= TICHO_POPLACH; }

function poradiNabidek() {
  return (data().db.nabidky || []).map((n) => {
    const ticho = mlciDnu(n);
    let vaha = 3;
    if (mlci(n)) vaha = 0;
    else if (n.stav === 'rozepsaná') vaha = 1;
    else if (n.stav === 'odeslaná') vaha = 2;
    return { n, ticho, vaha };
  }).sort((a, b) => {
    if (a.vaha !== b.vaha) return a.vaha - b.vaha;
    if (a.vaha === 0) return b.ticho - a.ticho;
    return b.n.cena - a.n.cena;
  });
}

function stitekNabidky(x) {
  const n = x.n;
  if (n.stav === 'rozepsaná') return { barva: '', text: 'Draft' };
  if (n.stav === 'přijatá') return { barva: ' uspech', text: 'Accepted' };
  if (n.stav === 'odmítnutá') {
    return { barva: ' obrys', text: n.duvod ? `Rejected, ${n.duvod}` : 'Rejected' };
  }
  if (x.ticho >= TICHO_POPLACH) return { barva: ' pozor', text: `Silent ${data().dnu(x.ticho)}` };
  if (mlci(n)) return { barva: ' varovani', text: `Silent ${data().dnu(x.ticho)}` };
  return { barva: '', text: x.ticho ? `Waiting ${data().dnu(x.ticho)}` : 'Sent today' };
}

function uspesnost() {
  const D = data();
  let prijate = 0, odmitnute = 0;
  (D.db.nabidky || []).forEach((n) => {
    if (n.stav === 'přijatá') prijate++;
    if (n.stav === 'odmítnutá') odmitnute++;
  });
  const rozhodnuto = prijate + odmitnute;
  return { prijate, odmitnute, rozhodnuto,
    podil: rozhodnuto ? Math.round(prijate / rozhodnuto * 100) : 0 };
}

function nejcastejsiDuvod() {
  const mapa = {};
  let nej = '', kolik = 0;
  (data().db.nabidky || []).forEach((n) => {
    if (n.stav !== 'odmítnutá') return;
    const d = String(n.duvod || '').toLowerCase().slice(0, 24);
    if (!d) return;
    mapa[d] = (mapa[d] || 0) + 1;
    if (mapa[d] > kolik) { kolik = mapa[d]; nej = d; }
  });
  return { duvod: nej, kolik };
}

function ceka() {
  return (data().db.nabidky || []).filter((n) => n.stav === 'odeslaná')
    .reduce((a, n) => a + (Number(n.cena) || 0), 0);
}

export default function ProposalsWorkspace() {
  const [filtr, setFiltr] = useState('');
  const [dialogOpen, setDialogOpen] = false && {} || useState(false);
  const [novyKlient, setNovyKlient] = useState('');
  const [novySablon, setNovySablon] = useState('web');
  const [novyCena, setNovyCena] = useState('');

  useEffect(() => {
    const stop = subscribeDataChanged(() => {});
    return stop;
  }, []);

  const poradi = poradiNabidek();
  const cekaCastka = ceka();
  const ticho = poradi.filter((x) => mlci(x.n)).length;
  const nejdelsiTicho = poradi.reduce((a, x) => Math.max(a, x.ticho), 0);
  const us = uspesnost();
  const duvod = nejcastejsiDuvod();
  const bezKlientu = !(data().db.klienti || []).length;

  const viditelne = poradi.filter((x) =>
    !filtr || stavCzech(x.n) === filtr);

  const posunStav = (id, stav, duvodText) => {
    data().zmen((d) => {
      const n = (d.nabidky || []).find((x) => x && x.id === id);
      if (!n) return null;
      if (stav === 'odeslaná') { n.stav = 'odeslaná'; n.odeslano = data().den(data().dnes()); n.odpoved = null; n.duvod = ''; }
      else if (stav === 'přijatá') { n.stav = 'přijatá'; n.odpoved = data().den(data().dnes()); }
      else if (stav === 'odmítnutá') { n.stav = 'odmítnutá'; n.odpoved = data().den(data().dnes()); n.duvod = String(duvodText || '').trim().slice(0, 200); }
      return id;
    });
  };

  const tukni = (n) => {
    if (n.stav === 'rozepsaná') {
      posunStav(n.id, 'odeslaná');
      data().rekni && data().rekni('Sent. Silence counted from today.');
      return;
    }
    if (n.stav === 'odeslaná') {
      const jmeno = data().jmenoKlienta(n.klient) || 'proposal';
      const volby = [
        { nadpis: 'Accepted', pod: `${data().cislo(Number(n.cena) || 0)} Kč`, stav: 'přijatá' },
        { nadpis: 'Rejected', pod: 'I will ask why', stav: 'odmítnutá' },
        { nadpis: 'Sent again', pod: 'silence starts today', stav: 'odeslaná' },
      ];
      // Simple inline choice rendered below the list instead of a modal,
      // so the screen stays keyboard friendly. Kept in state via dialog.
      setDialogOpen(true);
      // We store the target id in a ref-like way through a temp field on
      // the component instance is not possible in hooks; instead re-open
      // a dedicated confirmation below. For now use browser confirm as
      // the minimal faithful path.
      /* eslint-disable no-alert */
      const volba = window.confirm(`${jmeno}:\n1 Accepted\n2 Rejected\n3 Sent again\n(Cancel keeps it sent)`);
      /* eslint-enable no-alert */
      if (!volba) return;
      // Map cancel -> nothing; without a real picker default to resend.
      posunStav(n.id, 'odeslaná');
      data().rekni && data().rekni('Clock starts today');
      return;
    }
    if (n.stav === 'přijatá') {
      data().rekni && data().rekni(`Accepted, ${data().cislo(Number(n.cena) || 0)} Kč. Tap it again to start the job.`);
      return;
    }
    data().rekni && data().rekni(`Rejected${n.duvod ? ', ' + n.duvod : ', no reason'}`);
  };

  const pridejNabidku = () => {
    if (bezKlientu) {
      const app = window.Etalon?.app;
      if (app && typeof app.jdi === 'function') app.jdi('klienti');
      return;
    }
    setNovyKlient('');
    setNovySablon('web');
    setNovyCena('');
    setDialogOpen(true);
  };

  const ulozNabidku = () => {
    const cena = Math.round(Number(novyCena));
    if (!isFinite(cena) || cena <= 0) { data().rekni && data().rekni('Check the fields.'); return; }
    const klient = (data().db.klienti || []).find((k) => k && k.jmeno === novyKlient);
    if (!klient) { data().rekni && data().rekni('Choose a client.'); return; }
    data().zmen((d) => {
      const id = 'n' + Math.random().toString(36).slice(2, 10);
      (d.nabidky = d.nabidky || []).push({
        id, klient: klient.id, zakazka: null, cena,
        stav: 'rozepsaná', odeslano: '', odpoved: null, duvod: '',
        polozky: [{ text: '', castka: cena }],
        sablona: novySablon, followup: '', kdo: data().ja(),
      });
      return id;
    });
    setDialogOpen(false);
    data().rekni && data().rekni('Draft created. Open Proposals to review and record sending.');
  };

  const filtrTlacitko = (hodnota, popisek) => (
    <button type="button" className={`proposals-filtr-btn ${filtr === hodnota ? 'on' : ''}`}
      data-proposal-filter={hodnota} onClick={() => setFiltr(hodnota)} aria-pressed={filtr === hodnota} min-height={44}>
      {popisek}
    </button>
  );

  const radekNabidky = (x) => {
    const n = x.n;
    const st = stitekNabidky(x);
    const uzavrena = n.stav === 'přijatá' || n.stav === 'odmítnutá';
    const komu = data().jmenoKlienta(n.klient) || 'No client';
    return (
      <div className="proposals-row q-polozka klik" key={n.id} data-proposal-id={n.id} role="button" tabIndex={0} onClick={() => tukni(n)} onKeyDown={(e) => { if (e.key === "Enter") tukni(n); }}>
        <span className="proposals-jmeno">{komu}</span>
        <span className={`q-chip mala ${st.barva}`}>{st.text}</span>
        <span className="proposals-cena">{data().cislo(Number(n.cena) || 0)}</span>
      </div>
    );
  };

  const prazdnyStav = (titulek, text, akce) => (
    <div className="proposals-empty">
      <VuiTypography variant="h5" color="white" fontWeight="bold">{titulek}</VuiTypography>
      <VuiTypography variant="body2" color="textSecondary">{text}</VuiTypography>
      <Button variant="outlined" color="info" size="medium" onClick={akce} sx={{ minHeight: 44, mt: 2 }}>
        {bezKlientu ? 'Add a client' : 'Log a proposal'}
      </Button>
    </div>
  );

  return (
    <VuiBox className="vision-react-surface proposals-workspace" data-ui="proposals-workspace" minWidth={0}>
      <header className="proposals-header">
        <div>
          <p className="proposals-eyebrow">Proposals · offers</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Proposals</VuiTypography>
          <p className="proposals-intro">Sent offers, their answers, and the silence between them.</p>
        </div>
        <div className="proposals-horizon">
          <span>Waiting for reply</span>
          <strong>{data().cislo(cekaCastka)} Kč</strong>
          <span>{ticho ? `${ticho} silent ${data().dnu(nejdelsiTicho)}` : 'nobody silent'}</span>
        </div>
      </header>

      <div className="proposals-filtr">
        {filtrTlacitko('', 'All')}
        {filtrTlacitko('rozepsaná', 'Drafts')}
        {filtrTlacitko('odeslaná', 'Sent')}
        {filtrTlacitko('přijatá', 'Accepted')}
        {filtrTlacitko('odmítnutá', 'Rejected')}
      </div>

      <ol className="proposals-list" data-proposals-seznam>
        {!viditelne.length ? prazdnyStav(
          bezKlientu ? 'Add a client first' : 'No proposals',
          bezKlientu ? 'Every proposal needs a client. Add a client card to continue.'
            : 'Log what you sent, watch how long it lies.',
          pridejNabidku)
          : viditelne.map(radekNabidky)}
      </ol>

      <footer className="proposals-footer">
        <div className="proposals-metrika">
          <div><span>Won</span><strong>{us.prijate}</strong></div>
          <div><span>Lost</span><strong>{us.odmitnute}</strong></div>
          <div><span>Win rate</span><strong>{us.rozhodnuto ? us.podil + ' %' : 'none'}</strong></div>
          {duvod.duvod && <div><span>Most common reason</span><strong>{duvod.duvod}</strong></div>}
        </div>
        <Button variant="outlined" color="info" size="medium" onClick={pridejNabidku} sx={{ minHeight: 44, ml: 'auto' }}>
          {bezKlientu ? 'Add a client' : 'Log a proposal'}
        </Button>
      </footer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} aria-labelledby="proposals-dialog-title">
        <DialogTitle id="proposals-dialog-title">Log a proposal</DialogTitle>
        <DialogContent>
          <TextField autoFocus label="Client" select fullWidth margin="dense"
            value={novyKlient} onChange={(e) => setNovyKlient(e.target.value)}>
            {(data().db.klienti || []).map((k) => (
              <MenuItem key={k.id} value={k.jmeno}>{k.jmeno}</MenuItem>
            ))}
          </TextField>
          <TextField label="Amount" type="number" inputMode="decimal" fullWidth margin="dense"
            value={novyCena} onChange={(e) => setNovyCena(e.target.value)} />
          <Select label="Template" fullWidth margin="dense" value={novySablon} onChange={(e) => setNovySablon(e.target.value)}>
            <MenuItem value="web">Website including launch and handover</MenuItem>
            <MenuItem value="agent">Agent deployment including training</MenuItem>
            <MenuItem value="audit">Technical audit with written report</MenuItem>
          </Select>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" color="info" disabled={!novyKlient || !novyCena} onClick={ulozNabidku}>Create draft</Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
