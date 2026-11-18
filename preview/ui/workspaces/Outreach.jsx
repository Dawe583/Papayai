/* D84 - Outreach. Kanaly se odvozuji z realnych kontaktu a aktivit v db. */
/* Zadny kanal ani osloveni se nevymysli; bez dat nasleduje EmptyState. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, Section, DataList } from "../components";

/* Preklad klicu druhe aktivity na anglictinu. Klic zustava v datech. */
const DRUH_EN = {
  hovor: "Call",
  schuzka: "Meeting",
  mail: "Mail",
  poznamka: "Note",
  "zmena-stavu": "Status change",
};

function nazevKanalu(druh) {
  return DRUH_EN[druh] || druh;
}

export default function OutreachWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const kontakty = Array.isArray(db.kontakty) ? db.kontakty : [];
  const aktivity = Array.isArray(db.aktivity) ? db.aktivity : [];

  /* Email a phone vychazeji z vyplnenych policek skutecnych kontaktu. */
  const sMailem = kontakty.filter(function (k) {
    return k && k.mail;
  }).length;
  const sTelefonem = kontakty.filter(function (k) {
    return k && k.tel;
  }).length;

  const podleDruhu = {};
  aktivity.forEach(function (a) {
    const druh = a && a.druh ? String(a.druh) : "";
    if (druh) podleDruhu[druh] = (podleDruhu[druh] || 0) + 1;
  });

  const kanaly = [
    {
      id: "email",
      title: "Email",
      subtitle: "Contacts with an email address",
      value: String(sMailem),
    },
    {
      id: "phone",
      title: "Phone",
      subtitle: "Contacts with a phone number",
      value: String(sTelefonem),
    },
  ].concat(
    Object.keys(podleDruhu).map(function (druh) {
      return {
        id: "druh-" + druh,
        title: nazevKanalu(druh),
        subtitle: "Recorded activities",
        value: String(podleDruhu[druh]),
      };
    })
  );

  /* Dalsi krok zustava jen tam, kde ho uzivatel zapsal. */
  const dalsiKroky = aktivity
    .filter(function (a) {
      return a && a.dalsiKrok;
    })
    .map(function (a, i) {
      return {
        id: String(a.id || i),
        title: String(a.dalsiKrok),
        subtitle: [nazevKanalu(String(a.druh || "")), a.dalsiKdy]
          .filter(Boolean)
          .map(String)
          .join(" / "),
      };
    });

  return (
    <main data-view="outreach" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Outreach
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Email" value={sMailem} hint="Contacts reachable by mail" tone="accent" />
          <KpiCard label="Phone" value={sTelefonem} hint="Contacts reachable by phone" />
          <KpiCard label="Activities" value={aktivity.length} hint="Recorded interactions" />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Channels">
            <DataList
              items={kanaly}
              empty={{ title: "No channels yet.", detail: "Contacts and activities will define the channels." }}
            />
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Next steps">
            <DataList
              items={dalsiKroky}
              empty={{ title: "No next steps.", detail: "Recorded follow ups will show up here." }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
