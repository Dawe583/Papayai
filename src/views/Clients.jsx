/* D87/D98 - Clients v Apple stylu: KPI karty, kruh s podilem webu, seznam a ClientInspector.
   Vsechna cisla jen ze store.data, zadna vymyslena data.
   UI anglicky, komentare cesky, bez zakazanych pomlcek a CJK. */
import { useEffect, useMemo, useState } from "react";
import Button from "../components/ui/Button";
import { Users, Mail, UserPlus, Globe, Search, ChevronRight, Plus } from "lucide-react";
import { useStore } from "../data/store";
import BigNumber from "../components/BigNumber";
import ProgressRing from "../components/ProgressRing";
import EmptyState from "../components/EmptyState";
import ClientForm from "../components/ClientForm";
import ClientInspector from "../components/ClientInspector";
import { money, percent } from "../data/format";
import { clientEngagementDecay, clientLifetimeValue } from "../data/finance";
import {
  CLIENT_FILTERS,
  countClientFilters,
  enrichClientsWithHealth,
  filterClients,
} from "../data/kanban";

/* Supabase vraci ceske sloupce (jmeno, kontakt, mesto, web, prvni, zmeneno).
   Anglicke klici jsou fallbackem pro pripadne normalizovana data. */
function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

function jmenoKlienta(rad) {
  return text(pole(rad, "name", "jmeno"));
}

function kontaktKlienta(rad) {
  return text(pole(rad, "contact", "kontakt"));
}

function mestoKlienta(rad) {
  return text(pole(rad, "city", "mesto"));
}

/* D95 - web neni sloupec tabulky klienti, mistni zapis ho uklada do data.web. */
function webKlienta(rad) {
  return text(pole(rad, "website", "web") || (rad && rad.data && rad.data.web) || "");
}

/* Email muze byt ve sloupci, v data jsonb, nebo v kontaktnim textu. */
function emailKlienta(rad) {
  const primy = text(pole(rad, "email", "mail"));
  if (primy) return primy;
  const vnoreny = text((rad && rad.data && (rad.data.email || rad.data.mail)) || "");
  if (vnoreny) return vnoreny;
  const nalezeny = kontaktKlienta(rad).match(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/);
  return nalezeny ? nalezeny[0] : "";
}

/* ISO timestampy i datumove sloupce RRRR-MM-DD sdileji mesicni klic.
   Porovnani klice se vyhne casovemu posunu u dat bez casu. */
function klicMesice(hodnota) {
  const cast = text(hodnota).match(/^(\d{4})-(\d{2})/);
  return cast ? cast[1] + "-" + cast[2] : "";
}

function novyTentoMesic(rad) {
  let klic = klicMesice(pole(rad, "created_at", "createdAt"));
  if (!klic) klic = klicMesice(pole(rad, "prvni", "zmeneno", "updated_at"));
  if (!klic) return false;
  const dnes = new Date();
  const aktualni =
    String(dnes.getFullYear()) + "-" + String(dnes.getMonth() + 1).padStart(2, "0");
  return klic === aktualni;
}

export default function Clients({ intent, onConsumeIntent, onNavigate }) {
  const { data, addRecord, updateRecord, removeRecord, notify } = useStore();
  /* D95 - mekce smazani klienti se v seznamu ani v metrikach nepocitaji. */
  const clients = useMemo(
    () => (Array.isArray(data.clients) ? data.clients.filter((c) => c && !c.smazano) : []),
    [data.clients]
  );
  const [filter, setFilter] = useState("");
  const [zobrazitArchivovane, setZobrazitArchivovane] = useState(false);
  const [healthFilter, setHealthFilter] = useState("all");
  /* D95 - null = formular zavreny, { client: null } = novy klient, { client } = uprava. */
  const [form, setForm] = useState(null);
  const [inspectedClientId, setInspectedClientId] = useState(null);

  useEffect(() => {
    if (!intent) return;
    if (intent.type === "openClient" && intent.clientId) {
      setInspectedClientId(intent.clientId);
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    } else if (intent.type === "newClient") {
      setForm({ client: null });
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    }
  }, [intent, onConsumeIntent]);

  const inspectedClient = useMemo(
    () => (inspectedClientId ? clients.find((c) => c.id === inspectedClientId) || null : null),
    [clients, inspectedClientId]
  );

  const jobs = useMemo(() => (Array.isArray(data.jobs) ? data.jobs : []), [data.jobs]);
  const invoices = useMemo(() => (Array.isArray(data.invoices) ? data.invoices : []), [data.invoices]);
  const payments = useMemo(() => (Array.isArray(data.payments) ? data.payments : []), [data.payments]);
  const promises = Array.isArray(data.promises) ? data.promises : [];
  const activities = useMemo(
    () => (Array.isArray(data.activities) ? data.activities : []),
    [data.activities]
  );

  const ulozit = (fields) => {
    if (form.client) updateRecord("clients", form.client.id, fields);
    else addRecord("clients", fields);
    setForm(null);
  };

  /* Archivace klienta: bez smazani - historie faktur zustava vazana. */
  const archivovatKlienta = (client, archive) => {
    if (!client || !client.id) return;
    updateRecord("clients", client.id, {
      data: { ...(client.data || {}), archived: archive ? true : undefined },
    });
    notify(archive ? "Client archived." : "Client unarchived.", "success");
  };

  const smazat = () => {
    if (form && form.client) {
      if (inspectedClientId === form.client.id) setInspectedClientId(null);
      removeRecord("clients", form.client.id);
    }
    setForm(null);
  };

  const pridat = () => setForm({ client: null });

  const kpi = useMemo(() => {
    let sEmaily = 0;
    let sWebem = 0;
    let novych = 0;
    for (const c of clients) {
      if (emailKlienta(c)) sEmaily += 1;
      if (webKlienta(c)) sWebem += 1;
      if (novyTentoMesic(c)) novych += 1;
    }
    return { celkem: clients.length, sEmaily, sWebem, novych };
  }, [clients]);

  /* Podil klientu s webem. Bez zaznamu neni percento vypocitane,
     proto zobrazime "Not recorded" misto vymyslene nuly. */
  const podilWebu = kpi.celkem > 0 ? (kpi.sWebem / kpi.celkem) * 100 : null;

  const enrichedClients = useMemo(
    () => enrichClientsWithHealth(clients, jobs, invoices, payments),
    [clients, jobs, invoices, payments]
  );

  /* Vlna 18 - CLV prediction per klient: historicky revenue + konzervativni
     odhad zbyvajici hodnoty. Aktivni klient s vysokym predicted CLV dostane
     v seznamu zvyrazneny chip pro snadne prioritizovani. */
  const clvByClientId = useMemo(() => {
    const map = new Map();
    for (const row of clientLifetimeValue(invoices, clients)) {
      map.set(String(row.clientId), row);
    }
    return map;
  }, [invoices, clients]);

  /* Vlna 21 - engagement decay: klesajici velikost zakazek = klient pomalu
     odchazi. Signal pro proaktivni kontakt driv nez zmizi uplne. */
  const decayByClientId = useMemo(() => {
    const map = new Map();
    for (const row of clientEngagementDecay(invoices, clients)) {
      map.set(String(row.clientId), row);
    }
    return map;
  }, [invoices, clients]);

  const filterCounts = useMemo(
    () => countClientFilters(enrichedClients),
    [enrichedClients]
  );

  /* Archived klienti se ve vychozim rezimu skryvaji - historie zustava,
     ale beznem vyberu nevadi. Toggle v filter rade je zobrazi. */
  const viditelni = useMemo(() => {
    const zaklad = filterClients(enrichedClients, healthFilter, filter);
    if (zobrazitArchivovane) return zaklad;
    return zaklad.filter(({ client: c }) => !(c && c.data && c.data.archived));
  }, [enrichedClients, healthFilter, filter, zobrazitArchivovane]);

  return (
    <>
      <div className="app-grid g-auto-grid" aria-label="Client overview">
        <BigNumber
          value={kpi.celkem}
          label="Total clients"
          tone="blue"
          icon={Users}
        />
        <BigNumber
          value={kpi.sEmaily}
          label="With email"
          tone="cyan"
          icon={Mail}
        />
        <BigNumber
          value={kpi.novych}
          label="New this month"
          tone="violet"
          icon={UserPlus}
        />
        <div className="stat-card stat-card--center">
          <ProgressRing value={kpi.sWebem} max={kpi.celkem} color="var(--cyan)" size={72}>
            <span
              style={{
                fontSize: podilWebu === 100 ? 15 : 18,
                fontWeight: 800,
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
              }}
            >
              {podilWebu === null ? "N/A" : percent(podilWebu)}
            </span>
          </ProgressRing>
          <div className="stat-card__label ta-center">
            <Globe size={14} aria-hidden="true" /> With website
          </div>
        </div>
      </div>

      <section className="app-section" aria-labelledby="clients-heading">
        <div className="app-section-head record-head">
          <h2 id="clients-heading">Clients</h2>
          <div className="record-head__tools">
            <label className="app-nav-btn app-search-field">
              <Search size={18} aria-hidden="true" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filter clients"
                placeholder="Filter clients"
                style={{
                  flex: "1 1 auto",
                  minWidth: 0,
                  border: 0,
                  background: "transparent",
                  color: "inherit",
                  font: "inherit",
                  outline: "none",
                }}
              />
            </label>
            <Button
              variant="contained"
              startIcon={<Plus size={18} aria-hidden="true" />}
              onClick={pridat}
            >
              Add client
            </Button>
            <button
              type="button"
              className="record-action"
              onClick={() => setZobrazitArchivovane((prev) => !prev)}
              aria-pressed={zobrazitArchivovane}
            >
              {zobrazitArchivovane ? "Hide archived" : "Show archived"}
            </button>
          </div>
        </div>

        <div className="filter-pills" role="group" aria-label="Filter clients by health">
          {CLIENT_FILTERS.map((item) => {
            const active = healthFilter === item.id;
            const count = filterCounts[item.id] || 0;
            const warnClass =
              item.id === "balance" && count > 0 ? " filter-pill--warning" : "";
            return (
              <button
                key={item.id}
                type="button"
                className={"filter-pill" + warnClass}
                aria-pressed={active}
                onClick={() => setHealthFilter(item.id)}
              >
                <span>{item.label}</span>
                <span className="filter-pill__count">{count}</span>
              </button>
            );
          })}
        </div>

        {clients.length === 0 ? (
          <EmptyState
            title="No clients yet."
            icon={Users}
            action={{ label: "Add client", onClick: pridat }}
          />
        ) : viditelni.length === 0 ? (
          <EmptyState
            title="No matching clients."
            detail="Try a different filter."
            icon={Search}
          />
        ) : (
          <div className="app-list">
            {viditelni.map(({ client: c, financials: fin }, i) => {
              const jmeno = jmenoKlienta(c);
              const kontakt = kontaktKlienta(c);
              const mesto = mestoKlienta(c);
              const hasValue = fin.paidTotal > 0 || fin.unpaidTotal > 0 || fin.jobCount > 0;
              const clv = clvByClientId.get(String(c.id)) || null;
              const decay = decayByClientId.get(String(c.id)) || null;
              /* aktivni klient s vysokou predikci = vizualne zvyrazneny chip */
              const clvHigh = clv && clv.status === "active" && clv.predictedClv >= 100000;
              return (
                <button
                  type="button"
                  className="app-list-item record-row client-list-row"
                  key={c.id || i}
                  onClick={() => setInspectedClientId(c.id)}
                  aria-label={"Inspect client: " + [jmeno, kontakt, mesto].filter(Boolean).join(", ")}
                >
                  <span className="client-row__main">
                    <span className="app-list-main record-row__grid record-row__grid--client">
                      {jmeno ? (
                        <span className="record-row__name">{jmeno}</span>
                      ) : (
                        <span className="record-row__name client-row__empty">No name recorded</span>
                      )}
                      <span className="app-list-value record-row__contact">
                        {kontakt || <span className="client-row__empty">No contact</span>}
                      </span>
                      <span className="app-list-value record-row__city">
                        {mesto || <span className="client-row__empty">No city</span>}
                      </span>
                    </span>
                    <span className="client-row__chips">
                      {fin.paidTotal > 0 ? (
                        <span className="ltv-chip ltv-chip--paid">
                          Total paid {money(fin.paidTotal)}
                        </span>
                      ) : null}
                      {fin.unpaidTotal > 0 ? (
                        <span className="ltv-chip ltv-chip--balance">
                          Open balance {money(fin.unpaidTotal)}
                        </span>
                      ) : null}
                      {fin.activeJobCount > 0 ? (
                        <span className="ltv-chip ltv-chip--active">
                          {fin.activeJobCount} active {fin.activeJobCount === 1 ? "job" : "jobs"}
                        </span>
                      ) : null}
                      {clv && clv.predictedClv > 0 ? (
                        <span
                          className={"ltv-chip " + (clvHigh ? "ltv-chip--clv" : "ltv-chip--clv-dormant")}
                          title={
                            clv.invoiceCount >= 2
                              ? "Predicted lifetime value: avg " + money(clv.avgMonthlyRevenue) +
                                "/month over " + clv.lifespanMonths + " months, status " + clv.status
                              : "Lifetime value so far - projection needs at least 2 paid invoices"
                          }
                        >
                          Est. lifetime value {money(clv.predictedClv)}
                        </span>
                      ) : null}
                      {decay ? (
                        <span
                          className="ltv-chip ltv-chip--warning"
                          title={
                            "Average invoice size down " + decay.decayPct + "%: " +
                            money(decay.avgFirst) + " -> " + money(decay.avgSecond) +
                            " across " + decay.invoiceCount + " invoices. Consider a check-in."
                          }
                        >
                          Engagement declining -{decay.decayPct}%
                        </span>
                      ) : null}
                      {!hasValue ? (
                        <span className="ltv-chip ltv-chip--muted">No jobs yet</span>
                      ) : fin.paidTotal === 0 && fin.unpaidTotal === 0 ? (
                        <span className="ltv-chip ltv-chip--muted">
                          {fin.jobCount} {fin.jobCount === 1 ? "job" : "jobs"}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </section>
      {inspectedClient ? (
        <ClientInspector
          client={inspectedClient}
          jobs={jobs}
          invoices={invoices}
          payments={payments}
          promises={promises}
          activities={activities}
          contacts={data && data.contacts ? data.contacts : []}
          onAddContact={(fields) => addRecord("contacts", fields)}
          onDeleteContact={(id) => removeRecord("contacts", id)}
          onArchiveClient={archivovatKlienta}
          onUpdateContact={(id, fields) => updateRecord("contacts", id, fields)}
          onClose={() => setInspectedClientId(null)}
          onEdit={(client) => setForm({ client })}
          onDelete={(id) => {
            removeRecord("clients", id);
            setInspectedClientId(null);
          }}
          onOpenJob={(job) => {
            setInspectedClientId(null);
            if (typeof onNavigate === "function" && job && job.id) {
              onNavigate("jobs", { type: "openJob", jobId: job.id });
            }
          }}
          onNewJobForClient={(client) => {
            setInspectedClientId(null);
            if (typeof onNavigate === "function" && client && client.id) {
              onNavigate("jobs", { type: "newJob", clientId: client.id });
            }
          }}
          onLogActivity={(fields) => addRecord("activities", fields)}
          onDeleteActivity={(id) => removeRecord("activities", id)}
          onNotify={notify}
        />
      ) : null}

      {form ? (
        <ClientForm
          client={form.client}
          onSave={ulozit}
          onDelete={smazat}
          onClose={() => setForm(null)}
        />
      ) : null}
    </>
  );
}
