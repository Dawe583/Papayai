/* D84 uzel G - GitHub. Stav pripojeni, seznam repozitaru a lidi cte
   vyhradne z realnych dat: bud ze snimku db.github, ktery si clovek sam
   naimportoval pres token, nebo z ctenare window.Etalon.zvenku.tym().
   Zadny zaznam se tady nevytvari; prazdno je EmptyState, ne vymysleny priklad. */
import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

/* Dve povolene cesty cteni. Vlastni snimek nese repa, gh a kdy z importu;
   cizi ctenar tym() nese repa a lide z externiho souboru. Kdyz neni ani
   jedna cesta, vratime prazdno a obrazovka ukaze prazdny stav. */
function nactiSnimky(db) {
  const snap =
    db.github && typeof db.github === "object" && !Array.isArray(db.github)
      ? db.github
      : null;
  const z = window.Etalon?.zvenku;
  const tym = z && typeof z.tym === "function" ? z.tym() : null;
  return {
    snap,
    tym: tym && typeof tym === "object" && !Array.isArray(tym) ? tym : null,
  };
}

/* Pole z dat, nikdy z UI. Ctenar muze chybit nebo vratit cokoliv,
   tak to vzdy svedeme na prazdne pole. */
function pole(v) {
  return Array.isArray(v) ? v : [];
}

/* Repozitare z vlastniho snimku maji prednost, cizi tym je doplni. */
function nactiRepa(snap, tym) {
  const vlastni = pole(snap && snap.repa);
  if (vlastni.length) return vlastni;
  return pole(tym && tym.repa);
}

function nactiLidi(tym) {
  return pole(tym && tym.lide);
}

/* Stav connection se odvozuje z pritomnosti snimku, ne z pevneho priznaku.
   data.js rika, ze null znamena "nevim", ne "nic se nedelo", takze
   zadne pevne cislo ani datum se tady nevymysli. */
function stavPripojeni(snap) {
  if (!snap) {
    return {
      label: "Not linked",
      detail: "No GitHub snapshot imported.",
    };
  }
  const ucet = snap.gh ? String(snap.gh) : "";
  const casti = [];
  if (ucet) casti.push("Account " + ucet);
  if (snap.kdy) casti.push("Imported " + String(snap.kdy));
  return {
    label: "Linked",
    detail: casti.join(" / "),
  };
}

/* Stav repozitare pochazi z datoveho modelu, ne z UI. Tri vyznamy nuly
   plati dal: nedosazitelny repozitar nema tvrdit nulove commity, proto
   dostane slovo misto cisla. */
function stavRepa(r) {
  const s = r && r.stav ? String(r.stav) : "";
  if (s === "ok") return "In sync";
  if (s === "bezStatistiky") return "Commits only";
  if (s === "chybi") return "Unreachable";
  return s;
}

/* Cislo z dat, nebo prazdny text. Kdyz cislo neni zname, nerikame 0. */
function cisloText(v) {
  return typeof v === "number" && Number.isFinite(v) ? String(v) : "";
}

/* Jeden radek repozitare. Vsechny texty pochazeji z police zaznamu. */
function polozkaRepa(r) {
  const pod = [];
  if (r.jazyk) pod.push(String(r.jazyk));
  if (typeof r.soukromy === "boolean") pod.push(r.soukromy ? "Private" : "Public");
  if (r.kdy) pod.push(String(r.kdy));
  return {
    id: r.repo || pod.join("/") || undefined,
    title: r.repo ? String(r.repo) : "Repository",
    subtitle: pod.join(" / "),
    value: cisloText(r.commitu),
    chip: stavRepa(r),
  };
}

/* Jeden radek cloveka. Jmeno je github login z dat, zadna vymyslena osoba. */
function polozkaCloveka(c) {
  return {
    id: c.gh || undefined,
    title: c.gh ? String(c.gh) : "Contributor",
    subtitle: "Contributor",
    value: cisloText(c.commitu),
    chip: "",
  };
}

export default function GithubWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const { snap, tym } = nactiSnimky(db);
  const repa = nactiRepa(snap, tym);
  const lide = nactiLidi(tym);
  const pripojeni = stavPripojeni(snap);

  /* Commity se scitaji jen z radku, kde je cislo v datech. Zadne z cisel
     neni pevne dane. */
  const commity = repa.reduce((s, r) => {
    const n = typeof r?.commitu === "number" && Number.isFinite(r.commitu) ? r.commitu : 0;
    return s + n;
  }, 0);

  return (
    <main data-view="github" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        GitHub
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Connection">
            <Box className="d84-list-item">
              <Box className="d84-list-main">
                <Chip size="small" label={pripojeni.label} color={snap ? "success" : "default"} />
                {pripojeni.detail ? (
                  <Typography variant="caption" color="text.secondary">
                    {pripojeni.detail}
                  </Typography>
                ) : null}
              </Box>
            </Box>
          </Section>
        </Box>

        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Repositories" value={repa.length} hint="Linked repositories" tone="accent" />
          <KpiCard label="Commits" value={commity} hint="Counted from the snapshot" />
          <KpiCard label="Contributors" value={lide.length} hint="People in the team snapshot" />
        </Box>

        {repa.length === 0 ? (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <EmptyState
              title="No repositories linked."
              detail="Link a GitHub account and import a snapshot to see repositories and contributors here."
            />
          </Box>
        ) : (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <Section title="Repositories">
              <DataList
                items={repa.map(polozkaRepa)}
                empty={{ title: "No repositories linked." }}
              />
            </Section>
          </Box>
        )}

        {lide.length > 0 ? (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <Section title="Contributors">
              <DataList
                items={lide.map(polozkaCloveka)}
                empty={{ title: "No contributors linked." }}
              />
            </Section>
          </Box>
        ) : null}
      </Box>
    </main>
  );
}
