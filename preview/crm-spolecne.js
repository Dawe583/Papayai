/* CRM překlady sdílí klasické rozhraní i Vision, které vynechává moduly 40 a 42. Historie nejprve odfiltruje osoby a vrací nejvýše 20 stop. */
window.Etalon = window.Etalon || {};

(function () {
  "use strict";

  var E = window.Etalon;
  var STAV_EN = Object.freeze({
    'rozepsaná': 'draft', 'odeslaná': 'sent',
    'přijatá': 'accepted', 'odmítnutá': 'rejected'
  });
  var ODKUD_EN = Object.freeze({
    'doporučení': 'referral', 'formulář na webu': 'web form',
    'osobně': 'in person', 'LinkedIn': 'LinkedIn', 'jinak': 'other',
    'ručně': 'manual'
  });
  var TYP_EN = Object.freeze({
    'Web': 'Web', 'Automatizace': 'Automation', 'Agent': 'Agent',
    'Audit': 'Audit', 'Školení': 'Training', 'Reklamy': 'Ads',
    'App': 'App development', 'LeadGen': 'LeadGen'
  });
  var DRUH_EN = Object.freeze({
    hovor: 'Call', schuzka: 'Meeting', mail: 'Mail', poznamka: 'Note', stav: 'Status'
  });
  var STAV_KARTY_EN = Object.freeze({ lead: 'lead', klient: 'client', ztraceny: 'lost' });

  function slovem(mapa, klic) {
    var x = String(klic === null || klic === undefined ? '' : klic);
    return mapa[x] || x;
  }

  function stavAktivity(text) {
    var m = String(text || '').match(/^Status (\S+) to ([^\s:]+)(.*)$/);
    if (!m) return String(text || '');
    return 'Status ' + (STAV_KARTY_EN[m[1]] || m[1]) + ' to ' +
      (STAV_KARTY_EN[m[2]] || m[2]) + m[3];
  }

  function aktivita(co) {
    var t = String(co || '');
    var m = t.match(/^(Hovor|Schuzka|Mail|Poznamka|Stav)(: (.*))?$/);
    if (m) {
      var druh = DRUH_EN[m[1].toLowerCase()] || m[1];
      if (m[1] === 'Stav' && m[3]) return stavAktivity(m[3]);
      return m[3] === undefined ? druh : druh + ': ' + m[3];
    }
    var n = t.match(/^Proposal (\S+)$/);
    if (n && STAV_EN[n[1]]) return 'Proposal ' + STAV_EN[n[1]];
    return t;
  }

  var slovnik = E.slovnik || {};
  slovnik.stav = function (k) { return slovem(STAV_EN, k); };
  slovnik.odkud = function (k) { return slovem(ODKUD_EN, k); };
  slovnik.typ = function (k) { return slovem(TYP_EN, k); };
  slovnik.druhyAktivit = DRUH_EN;
  slovnik.stavyKlientu = STAV_KARTY_EN;
  slovnik.stavAktivity = stavAktivity;
  slovnik.aktivita = aktivita;
  E.slovnik = slovnik;

  function osaKlienta(id) {
    var D = E.data;
    if (!D || typeof D.osaKlienta !== 'function') return [];
    var rows = D.osaKlienta(id);
    if (!Array.isArray(rows)) return [];
    return rows.filter(function (row) { return row && row.druh !== 'osoba'; })
      .map(function (row) {
        var copy = {};
        Object.keys(row).forEach(function (key) { copy[key] = row[key]; });
        copy.co = aktivita(row.co);
        return copy;
      });
  }

  var klientiPlus = E.klientiPlus || {};
  klientiPlus.osa = osaKlienta;
  klientiPlus.historie = function (id) { return osaKlienta(id).slice(0, 20); };
  E.klientiPlus = klientiPlus;
  var CRM_ZDROJE = ["referral", "web", "portal"];

  function crmZdroje() {
    var D = E.data;
    var out = {};
    CRM_ZDROJE.forEach(function (source) { out[source] = 0; });
    var jobs = D && D.db && Array.isArray(D.db.zakazky) ? D.db.zakazky : [];
    jobs.forEach(function (job) {
      if (job && Object.prototype.hasOwnProperty.call(out, job.zdroj)) out[job.zdroj]++;
    });
    return out;
  }

  function crmNastavZdroj(id, source, referrer, commissionPercent) {
    if (source && CRM_ZDROJE.indexOf(source) < 0) return null;
    var D = E.data;
    var percent = Math.round(Number(commissionPercent));
    if (!isFinite(percent) || percent < 0) percent = 0;
    if (!D || typeof D.zmen !== "function") return null;
    D.zmen(function (db) {
      db.zakazky.forEach(function (job) {
        if (!job || job.id !== id) return;
        job.zdroj = source || "";
        job.doporucitel = String(referrer || "").slice(0, 80);
        job.provize = percent;
      });
    });
    return id;
  }

  function crmProvize() {
    var D = E.data;
    var totals = {};
    var jobs = D && D.db && Array.isArray(D.db.zakazky) ? D.db.zakazky : [];
    jobs.forEach(function (job) {
      if (!job || !job.doporucitel || !(Number(job.provize) > 0) || job.faze < 5) return;
      var amount = Math.round((Number(job.cena) || 0) * Number(job.provize) / 100);
      totals[job.doporucitel] = (totals[job.doporucitel] || 0) + amount;
    });
    return Object.keys(totals).map(function (referrer) {
      return { doporucitel: referrer, castka: totals[referrer] };
    }).sort(function (a, b) { return b.castka - a.castka; });
  }

  var crm = E.crm || {};
  crm.zdroje = function () { return CRM_ZDROJE.slice(); };
  crm.nastavZdroj = crmNastavZdroj;
  crm.provize = crmProvize;
  E.crm = crm;
})();
