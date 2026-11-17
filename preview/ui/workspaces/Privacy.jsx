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
   tokens.css:43-47). Rozsah 402 az 1920: na telefonu se rozestupy scvrknou
   na s2, od 768 rostou na s3/s4 a od 1440 na s5, obsah se na --ui-content
   (1440 px, tokens.css:243-247) zasekne. Bezpecne oblasti beru --apa-safe-*,
   na desktopu vraceji 0 (tokens.css:67-76). */
const STILY = {
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "var(--apa-s3)",
  paddingLeft: "calc(var(--apa-s2) + var(--apa-safe-left, 0px))",
  paddingRight: "calc(var(--apa-s2) + var(--apa-safe-right, 0px))",
  paddingTop: "var(--apa-s3)",
  paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom, 0px))",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-md)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    gap: "var(--apa-s4)",
    paddingLeft: "calc(var(--apa-s3) + var(--apa-safe-left, 0px))",
    paddingRight: "calc(var(--apa-s3) + var(--apa-safe-right, 0px))",
  },
  "@media (min-width: 1440px)": {
    gap: "var(--apa-s5)",
    paddingLeft: "calc(var(--apa-s4) + var(--apa-safe-left, 0px))",
    paddingRight: "calc(var(--apa-s4) + var(--apa-safe-right, 0px))",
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
  "& .apa-odkaz": { color: "var(--apa-accent)", fontFamily: "inherit", borderRadius: "var(--apa-radius-control)" },
  /* Jiny jediny ovladac: 44 px cil, kontrolni radius, zadny text-transform. */
  "& .apa-zpet": {
    alignSelf: "flex-start",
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
