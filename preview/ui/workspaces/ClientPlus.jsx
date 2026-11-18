/* D84 - Client detail. Vsechny udaje pochazeji z realnych zaznamu v db. */
/* Neni-li klient vybran, zobrazi se prazdny stav, ne vymysleny zaznam. */
import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { KpiCard, Section, DataList, EmptyState } from "../components";

export default function ClientPlusWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const klienti = Array.isArray(db.klienti) ? db.klienti : [];
  const kontakty = Array.isArray(db.kontakty) ? db.kontakty : [];
  const aktivity = Array.isArray(db.aktivity) ? db.aktivity : [];
  const zakazky = Array.isArray(db.zakazky) ? db.zakazky : [];

  /* Detail se ridi prvni skutecnou kartou, zadny fake vyber. */
  const klient = klienti.filter(function (k) {
    return k && typeof k === "object";
  })[0] || null;
  const id = klient ? String(klient.id || "") : "";

  /* Vazby na klienta jsou cizi klice v datech, ne odhad podle jmena. */
  const mojeKontakty = kontakty.filter(function (k) {
    return k && k.klient === id;
  });
  const mojeAktivity = aktivity.filter(function (a) {
    return a && a.klient === id;
  });
  const mojeZakazky = zakazky.filter(function (z) {
    return z && z.klient === id;
  });

  const prehled = klient
    ? [
        { id: "name", title: "Name", subtitle: "Client", value: String(klient.jmeno || "") },
        { id: "web", title: "Website", subtitle: "Web", value: String(klient.web || "") },
        {
          id: "status",
          title: "Status",
          subtitle: "Card state",
          value: klient.stav === "lead" ? "Lead" : "Client",
        },
        {
          id: "labels",
          title: "Labels",
          subtitle: "Tags",
          value: Array.isArray(klient.stitky) ? klient.stitky.map(String).join(", ") : "",
        },
      ]
    : [];

  const kontaktItems = mojeKontakty.map(function (k, i) {
    return {
      id: String(k.id || i),
      title: String(k.jmeno || "Contact"),
      subtitle: [k.role, k.mail, k.tel].filter(Boolean).map(String).join(" / "),
    };
  });

  const aktivitaItems = mojeAktivity.map(function (a, i) {
    return {
      id: String(a.id || i),
      title: String(a.text || a.druh || "Activity"),
      subtitle: [a.druh, a.kdy].filter(Boolean).map(String).join(" / "),
    };
  });

  return (
    <main
      data-view="klient"
      data-p="hlavni"
      data-people-selected-id={id}
      className="d84-view"
    >
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Client detail
      </Typography>
      <Box className="d84-view-body">
        {!klient ? (
          <EmptyState
            title="No client selected."
            detail="Pick a client from Clients to see the detail."
          />
        ) : (
          <>
            <Box
              sx={{
                gridColumn: "1 / -1",
                display: "grid",
                gap: 2,
                gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
              }}
            >
              <KpiCard
                label="Jobs"
                value={mojeZakazky.length}
                hint="Linked to this client"
                tone="accent"
              />
              <KpiCard label="Contacts" value={mojeKontakty.length} hint="People at the client" />
              <KpiCard label="Activities" value={mojeAktivity.length} hint="Recorded interactions" />
            </Box>

            <Box sx={{ gridColumn: "1 / -1" }}>
              <Section
                title={String(klient.jmeno || "Client")}
                action={<Chip size="small" label={klient.stav === "lead" ? "Lead" : "Client"} />}
              >
                <DataList items={prehled} empty={{ title: "No details." }} />
              </Section>
            </Box>

            <Box sx={{ gridColumn: "1 / -1" }}>
              <Section title="Contacts">
                <DataList
                  items={kontaktItems}
                  empty={{ title: "No contacts yet.", detail: "Contacts for this client will show up here." }}
                />
              </Section>
            </Box>

            <Box sx={{ gridColumn: "1 / -1" }}>
              <Section title="Activity">
                <DataList
                  items={aktivitaItems}
                  empty={{ title: "No activity yet.", detail: "Logged interactions will show up here." }}
                />
              </Section>
            </Box>
          </>
        )}
      </Box>
    </main>
  );
}
