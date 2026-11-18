import { Box, Button, Link, Typography } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PhoneAndroidOutlinedIcon from "@mui/icons-material/PhoneAndroidOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

/* Soukromi je ramova obrazovka s uzky measuring. Zadna data se tu nezapisuji,
   zadne vymyslene zaznamy. Text vychazi z kontractu v preview/data.js: na
   disku smeji zustat jen ctyri klic pod etalon-data-zarizeni, obchodni data
   jdou pres zmen() do Supabase.

   D79: JEDEN vizualni slovnik v objektu STILY nize. Vse cte --apa-* z
   preview/ui/tokens.css, zadny novy token, zadna nova barva, zadna nova
   runtime zavislost. Puvodni soubor spolehal na .s4-* tridy z misc.css,
   kde sedly --neu-ink, --mat-separator, --neu-radius-m a --akcent: tri
   rozdilne slovniky v jednom okne. Tady je vse v jednom slovniku a zadna
   z techto starych trid se uz nepouziva.

   Tri odpovedi zustavaji netknute (guideline 5.1.1(i) a vyjimka v
   preview/check.js:626-647): co jde do Supabase, co zustava na zarizeni
   a jak pozadat o smazani. Kontakt neni vymysleny, je prebrany z
   preview/screens/43-soukromi.html:552. Podtrzeni odkazu je trvale, aby
   odkaz nenesla jen barva (HIG Inclusive color).

   Brana role (b97edf7) nasla drive na soukromi 0 ovladacu a spustila
   zero-control guard. Mailto odkaz vyse je jen kontakt, ne navigace, takze
   jedinym ovladacem s akci zustava tlacitko do nastaveni. Zachovano
   data-akce="nastaveni-zpet" a jdi("nastaveni"). */

/* JEDEN vizualni slovnik. Kazdy radek ma duvod a merene cislo: --apa-font-*
   je 11/13/15/20/28 px z tokens.css:97-102, vahy 400/500/600, radkovani
   1,15/1,4/1,6 (tokens.css:103-108). --apa-touch je 44 px (HIG buttons,
   tokens.css:43-47). Rozsah 402 az 1920: bocni pad, limit 1440 px a
   centrovani vlastni appshell.css:338, :347-352 a :399-401. Tady zustavaji
   jen vertikalni rozestupy (s3, od 768 s4, od 1440 s5) a bezpecna oblast
   --apa-safe-* (tokens.css:67-76), na desktopu vraci 0. */
const STILY = {
  width: "100%",
  minWidth: 0,
  /* Audit 245/46 F1 a R1: maxWidth, mx i boxSizing uz resi
     appshell.css:347-352 na [data-ui="app-content"] > [data-view].
     Druhy 1440 limit zde posouval sloupec proti Seo.jsx o 64 az 160 px
     (U3 auditu). Sirku a centrovani vlastni jen shell. */
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "var(--apa-s3)",
  /* F1: bocni pad dava .app-shell-content (40 px nad 900,
     16 px pod 900, appshell.css:338 a :399-401). Zde zustava
     jen bezpecna oblast telefonu, bez dalsiho stupne lavice. */
  paddingLeft: "var(--apa-safe-left, 0px)",
  paddingRight: "var(--apa-safe-right, 0px)",
  paddingTop: "var(--apa-s3)",
  /* F3: spodni safe-area uz pricita .app-shell-main
     (appshell.css:373). Druhe env() zde delalo na iPhonu 68 px navic
     a tlacitko sedelo vysoko nad prazdnym pasem. */
  paddingBottom: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-md)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    gap: "var(--apa-s4)",
  },
  "@media (min-width: 1440px)": {
    gap: "var(--apa-s5)",
  },

  /* Hlavicka. Mikronapis nese smer slovem a akcentovym odstinem, ne barvou
     jedinou. Drive 12 px/700 z misc.css:37-44, nyni token 11 px/600. */
  "& .apa-hlava": { width: "100%", maxWidth: "72ch" },
  "& .apa-mikronapis": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.12em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .apa-titulek": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .apa-uvod": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },

  /* Jedna karta, tri oddily. Material je --apa-surface s hranou
     --apa-separator, radius --apa-radius-card, zadne sklo a zadny relief
     (HIG materials: glass nepatri do obsahove vrstvy). Jedna karta drzi
     pocet materialu na 1, ktery cte apple-gate-material.cjs:113. */
  "& .apa-karta": {
    width: "100%",
    maxWidth: "72ch",
    boxSizing: "border-box",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    background: "var(--apa-surface)",
    padding: "var(--apa-s3)",
    "@media (max-width: 600px)": { padding: "var(--apa-s2)" },
  },
  /* Oddily oddelelne hranou, ne tremi kartami. Druhy a treti dostavi horni
     hranu a rozestup s4, aby se tri odpovedi daly cist samostatne. */
  "& .apa-odpoved + .apa-odpoved": {
    marginTop: "var(--apa-s4)",
    paddingTop: "var(--apa-s3)",
    borderTop: "1px solid var(--apa-separator)",
  },
  "& .apa-otazka": {
    display: "flex",
    alignItems: "center",
    gap: "var(--apa-s1)",
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  /* Puvodnich 18 px ikon drzi vysku radku, proto zustava; barva je vsak
     uz --apa-accent a zarovnani je flexove, ne verticalAlign hack. */
  "& .apa-ikon": { flexShrink: 0, color: "var(--apa-accent)", fontSize: 18 },
  "& .apa-odpoved-text": {
    margin: 0,
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-loose)",
    overflowWrap: "anywhere",
  },
  /* Odkaz ma trvale podtrzeni (MUI underline="always" v JSX), barvu
     --apa-accent a kontrolni radius. Kruh fokusu je spolecny nize. */
  /* Audit 245/46 L1 a U7+: puvodni inline <a> mel radkovou vysku
     1,6 x 15 = 24 px, pod 28 i pod 44. inline-flex s minHeight dava
     44 px cil bez zmeny podtrzeni, barvy a textu. */
  "& .apa-odkaz": {
    display: "inline-flex",
    alignItems: "center",
    verticalAlign: "middle",
    minHeight: "var(--apa-touch)",
    color: "var(--apa-accent)",
    fontFamily: "inherit",
    borderRadius: "var(--apa-radius-control)",
  },
  /* Jiny jediny ovladac: 44 px cil, kontrolni radius, zadny text-transform. */
  /* Audit 245/46 F2: alignSelf:flex-start drzel tlacitko u leveho okraje
     celyho 1280/1360 px kontejneru, zatimco karta (maxWidth 72ch) byla
     vycentrovana; rozdil levych okraju byl radove stovky px (U3).
     Bez alignSelf tlacitko dedi alignItems:center z korene. Pocet
     vyraznych tlacitek zustava 1 (prominence.cjs:205-206). */
  "& .apa-zpet": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
  },
  /* Jeden fokusni kruh pro oba interaktivni uzly. Zdvojeni tridy zveda
     specificitu nad .Mui-focusVisible i nad .s4-workspace [data-p] z
     misc.css:161. Kruh neni jen barva, pri Increase Contrast roste na 3 px
     (tokens.css:201-209). */
  "& .apa-odkaz.apa-odkaz:focus-visible, & .apa-zpet.apa-zpet:focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
  },
};

export function SoukromiWorkspace() {
  return (
    <Box className="apa-privacy" sx={STILY} data-view="soukromi" data-p="soukromi">
      <header className="apa-hlava">
        <p className="apa-mikronapis">Settings · Privacy</p>
        <Typography className="apa-titulek" component="h1">Privacy policy</Typography>
        <p className="apa-uvod">
          Papayai is a personal work tool for one freelancer. It is not a product
          for sale, not a team, not accounting.
        </p>
      </header>

      <Box component="section" className="apa-karta" aria-label="Privacy policy answers">
        <Box component="section" className="apa-odpoved" aria-labelledby="apa-otazka-1">
          <Typography className="apa-otazka" component="h2" id="apa-otazka-1">
            <InfoOutlinedIcon className="apa-ikon" aria-hidden="true" />
            Your data
          </Typography>
          <p className="apa-odpoved-text">
            Operational data lives only in Supabase under your own account. Real
            Supabase Auth is used, there is no demo identity and no bypass of
            authentication. Offline there is just the app shell.
          </p>
        </Box>

        <Box component="section" className="apa-odpoved" aria-labelledby="apa-otazka-2">
          <Typography className="apa-otazka" component="h2" id="apa-otazka-2">
            <PhoneAndroidOutlinedIcon className="apa-ikon" aria-hidden="true" />
            What is kept on this device
          </Typography>
          <p className="apa-odpoved-text">
            Only four preferences survive a restart: appearance, surfaces, glass
            and whether you have seen the introduction. Business data goes through
            Supabase and nowhere else. Migration backups stay in window memory and
            are never written to disk.
          </p>
        </Box>

        <Box component="section" className="apa-odpoved" aria-labelledby="apa-otazka-3">
          <Typography className="apa-otazka" component="h2" id="apa-otazka-3">
            <DeleteOutlineIcon className="apa-ikon" aria-hidden="true" />
            How to have it deleted
          </Typography>
          <p className="apa-odpoved-text">
            Write to{" "}
            <Link href="mailto:david@dsak.tech" underline="always" className="apa-odkaz"
              aria-label="Request deletion by email: david@dsak.tech">
              david@dsak.tech
            </Link>{" "}
            from the address the account uses. That removes the account, the
            profile and the session. Work records belong to the whole workspace
            and go when the workspace goes.
          </p>
        </Box>
      </Box>

      <Button variant="contained" className="apa-zpet" data-akce="nastaveni-zpet"
        type="button" onClick={() => window.Etalon?.app?.jdi?.("nastaveni")}>
        Back to settings
      </Button>
    </Box>
  );
}
