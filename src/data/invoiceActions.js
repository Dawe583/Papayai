/* M2 - sdilene akce nad fakturami: remind (eskalovana upominka) a mark paid
   (zaplaceni + platba + auto-advance zakazky). Logika byla historicky
   uzavrena jako lokalni closures v Cash view; extrakce umoznuje Collections
   workbench bez duplikace platebni logiky - divergentni kopie by zpetne
   rozbily aging/parovani (issue #57 pattern). Cista domena bez zapisu,
   komentare cesky bez diakritiky, pouze ASCII. */
import { localDate, paymentFields, activityFields } from "./records.js";
import { jobAutoAdvancePatch } from "./kanban.js";
import { buildShareLink, buildShareSnapshot, pickActiveShare } from "./invoiceShares.js";
import { getSupabaseAsync } from "./client.js";
import { readCompanyProfile } from "./companyProfile.js";
import {
  buildReminderActivity,
  escalatedReminderMailto,
  reminderEscalationLevel,
  resolveClientEmail,
} from "./reminders.js";
import { buildCollectionsQueue } from "./collections.js";
import { normalizeInvoiceCurrency } from "./invoiceCurrency.js";

function castkaZaznamu(rad) {
  if (!rad || typeof rad !== "object") return null;
  const canonical = rad.castka;
  const rawValue =
    canonical !== undefined && canonical !== null && canonical !== ""
      ? canonical
      : rad.amount;
  const raw = Number(rawValue);
  return Number.isFinite(raw) ? raw : null;
}

/* Spolecna projekce faktura -> platba pro single i batch Mark paid:
   mena a zamceny FX musi jit do platby, jinak se EUR faktura zapise jako CZK. */
export function invoicePaymentFields(invoice, zaplaceno) {
  const data = invoice && invoice.data && typeof invoice.data === "object" ? invoice.data : {};
  const mena = normalizeInvoiceCurrency(data.mena ?? invoice?.mena);
  const fields = {
    cislo: invoice?.cislo || "",
    popis: data.popis || invoice?.popis || "",
    castka: castkaZaznamu(invoice) ?? 0,
    zaplaceno,
    zakazka: invoice?.zakazka || "",
    data: { mena },
  };
  if (mena !== "CZK") {
    const kurzCzk = data.kurzCzk ?? invoice?.kurzCzk;
    const kurzDatum = data.kurzDatum ?? invoice?.kurzDatum;
    const kurzProDatum = data.kurzProDatum ?? invoice?.kurzProDatum;
    const castkaCzk = data.castkaCzk ?? invoice?.castkaCzk;
    if (kurzCzk != null) fields.data.kurzCzk = kurzCzk;
    if (kurzDatum != null) fields.data.kurzDatum = kurzDatum;
    if (kurzProDatum != null) fields.data.kurzProDatum = kurzProDatum;
    if (castkaCzk != null) fields.data.castkaCzk = castkaCzk;
  }
  return fields;
}

/* Factory: deps se predavaji hodnotou z aktualniho renderu (useMemo v view),
   takze zadny stale closure. Vraci stejnojmennou sadu akci, jakou Cash
   historicky definoval lokalne - callsites se pri migraci nemeni. */
export function createInvoiceActions({
  invoices = [],
  payments = [],
  jobs = [],
  clients = [],
  contacts = [],
  activities = [],
  userId,
  addRecord,
  updateRecord,
  notify,
}) {
  const seznam = (arr) => (Array.isArray(arr) ? arr : []);
  const livePayments = seznam(payments);
  const liveInvoices = seznam(invoices);
  const liveJobs = seznam(jobs);
  const liveClients = seznam(clients);
  const liveContacts = seznam(contacts);
  const liveActivities = seznam(activities);
  const tell = typeof notify === "function" ? notify : () => {};
  /* Double-click guard: po zmene invoices/payments se factory instance
     zahodi a vznikne nova s prazdnym Setem - ekvivalent clear() effectu,
     ktery Cash historicky mel na useRef. Batch flow ho sdili pres
     exposed paidInFlightSet. */
  const paidInFlight = new Set();

  const maPropojenouPlatbu = (invoice) => {
    if (!invoice) return false;
    /* String() normalizace obou stran - numericke/cizi id z importu by se
       strict === nikdy nespadlo (review live). */
    return livePayments.some(
      (p) =>
        !(p.data && p.data.noInvoiceLink) &&
        ((p.data && p.data.faktura != null && invoice.id != null &&
          String(p.data.faktura) === String(invoice.id)) ||
          (invoice.cislo &&
            (String((p.data && p.data.importReference) || "") === String(invoice.cislo) ||
              (p.cislo && String(p.cislo) === String(invoice.cislo)))))
    );
  };

  const zaznamenatPlatbuZFaktury = (invoiceId, fields) => {
    /* Bez Math.abs: zaporna castka faktury (credit note z importu) by se
       tise obratila na prijmovou platbu. Zaporna ci nevalidni castka =
       zadna platba (review views low). */
    const castkaNum = Number(fields.castka);
    if (!Number.isFinite(castkaNum) || castkaNum <= 0) return;
    const popis = fields.cislo
      ? "Invoice " + fields.cislo + (fields.popis ? " - " + fields.popis : "")
      : fields.popis || "Invoice payment";
    const sourceData = fields.data || {};
    const paymentData = { faktura: invoiceId };
    if (sourceData.mena && sourceData.mena !== "CZK") {
      paymentData.mena = sourceData.mena;
      paymentData.kurzDatum = sourceData.kurzDatum;
      paymentData.kurzProDatum = sourceData.kurzProDatum;
      paymentData.kurzCzk = sourceData.kurzCzk;
      paymentData.castkaCzk = sourceData.castkaCzk;
    }
    addRecord(
      "payments",
      paymentFields(
        {
          popis,
          castka: String(castkaNum),
          druh: "income",
          zaplaceno: fields.zaplaceno || localDate(),
          zakazka: fields.zakazka || "",
          cislo: fields.cislo || "",
        },
        paymentData
      )
    );
  };

  const resolveShareLink = async (invoice, profile) => {
    const sb = userId ? await getSupabaseAsync() : null;
    if (!sb || !invoice || !invoice.id) return null;
    try {
      const existing = await sb
        .from("invoice_shares")
        .select("id, token, created_at, expires_at, revoked_at")
        .eq("faktura", invoice.id)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(5);
      if (!existing.error) {
        const active = pickActiveShare(existing.data, new Date());
        if (active) return buildShareLink(active.token);
      }
      const snapshot = buildShareSnapshot(profile || {});
      const created = await sb.rpc("invoice_create_share", {
        invoice_id: invoice.id,
        share_snapshot: snapshot,
      });
      if (created.error || !created.data || !created.data.token) return null;
      return buildShareLink(created.data.token);
    } catch {
      return null;
    }
  };

  const posunoutZakazkyDoPaid = (patches) => {
    if (!patches || Object.keys(patches).length === 0) return 0;
    const patched = liveInvoices.map((inv) => {
      const patch = inv && patches[String(inv.id)];
      return patch ? { ...inv, ...patch } : inv;
    });
    let posunuto = 0;
    for (const job of liveJobs) {
      if (!job || !job.id) continue;
      const patch = jobAutoAdvancePatch(job, patched);
      if (patch) {
        updateRecord("jobs", job.id, patch);
        posunuto += 1;
      }
    }
    if (posunuto > 0) {
      tell(
        posunuto === 1 ? "Job moved to Paid." : posunuto + " jobs moved to Paid.",
        "success"
      );
    }
    return posunuto;
  };

  const oznacitZaplaceno = (invoice) => {
    if (!invoice || paidInFlight.has(String(invoice.id))) return;
    paidInFlight.add(String(invoice.id));
    const dnesni = localDate();
    updateRecord("invoices", invoice.id, { stav: "paid", zaplaceno: dnesni });
    /* Faktura se zapornou castkou (credit note z importu) nesmi vytvorit
       prijmovou platbu v absolutni hodnote - to by castku zdanlive obratilo
       na prijem (review views low). Zaplatbu zapisujeme jen pro kladne castky. */
    const castkaNum = castkaZaznamu(invoice) ?? 0;
    if (!maPropojenouPlatbu(invoice) && castkaNum > 0) {
      zaznamenatPlatbuZFaktury(invoice.id, invoicePaymentFields(invoice, dnesni));
    }
    posunoutZakazkyDoPaid({ [String(invoice.id)]: { stav: "paid", zaplaceno: dnesni } });
    /* QA copy fix: primarni feedback musi mluvit o entite, nad kterou
       uzivatel akci provedl - faktura, ne zakazka. Toast store ma jeden
       slot a posledni notify v ticku vyhraje, takze invoice copy prebije
       pripadny "Job moved to Paid." z auto-advance. */
    tell(
      "Invoice" + (invoice.cislo ? " " + invoice.cislo : "") + " marked paid.",
      "success"
    );
  };

  const pripomenoutFakturu = async (invoice) => {
    if (!invoice) return;
    const client = invoice.klient ? liveClients.find((c) => c && c.id === invoice.klient) : null;
    const email = client ? resolveClientEmail(client, liveContacts) : null;
    if (!email) {
      tell("Client has no email in contact details.", "error");
      return;
    }
    const queue = buildCollectionsQueue(invoices, payments, liveClients, liveActivities, localDate(), liveContacts);
    const row = queue.items.find((item) => item.invoice && String(item.invoice.id) === String(invoice.id));
    const remaining = row ? Number(row.remaining) : 0;
    if (!(remaining > 0)) {
      tell("Invoice is fully covered by payments or credits.", "info");
      return;
    }
    const profile = readCompanyProfile(undefined, userId);
    const issuerName = profile && (profile.ownerName || profile.companyName);
    const shareLink = await resolveShareLink(invoice, profile);
    /* Eskalacni serie: level z historie reminder aktivit (1 gentle, 2 firm
       po 14+ dnech, 3 final po 30+ dnech nebo 2 odeslanych). Toast ukazuje
       cislo upominky a ton, at uzivatel vi co posila. */
    const dnes = localDate();
    const esc = reminderEscalationLevel(invoice, liveActivities, { today: dnes });
    const draftInvoice = { ...invoice, remaining };
    const href = escalatedReminderMailto(draftInvoice, {
      clientEmail: email,
      clientName: client ? client.jmeno || client.name : "",
      issuerName,
      today: dnes,
      level: esc.level,
      shareLink,
    });
    if (!href) {
      tell("Reminder could not be prepared.", "error");
      return;
    }
    const fields = activityFields(
      buildReminderActivity(invoice, { clientId: client && client.id, today: new Date() }),
      new Date()
    );
    if (fields) addRecord("activities", fields);
    const tone = esc.level === 3 ? "final" : esc.level === 2 ? "firm" : "gentle";
    tell("Reminder #" + (esc.remindersSent + 1) + " prepared (" + tone + ").", "success");
    window.open(href, "_self");
  };

  return {
    paidInFlightSet: paidInFlight,
    maPropojenouPlatbu,
    zaznamenatPlatbuZFaktury,
    resolveShareLink,
    posunoutZakazkyDoPaid,
    oznacitZaplaceno,
    pripomenoutFakturu,
  };
}
