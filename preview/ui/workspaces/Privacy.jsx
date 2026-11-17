import { Box, Button, Link, Typography } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PhoneAndroidOutlinedIcon from "@mui/icons-material/PhoneAndroidOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import "./misc.css";

/* Soukromi je ramova obrazovka s uzky measuring. Zadna data se tu nezapisuji,
   zadne vymyslene zaznamy. Text vychazi z kontractu v preview/data.js: na
   disku smeji zustat jen ctyri klic pod etalon-data-zarizeni, obchodni data
   jdou pres zmen() do Supabase.

   Wave 5, audit 196 G6 a G8: mezery (24/16 bodu) a cil dotyku (44 bodu)
   vyjadrujeme pres --apa-* tokeny se stejnou vypocitanou hodnotou, aby se
   neposunul zamrznuty snimek D78. Kazda ze tri sekci ma vlastni tvar ikony,
   vsechny zustavaji aria-hidden a 18 px, aby se nezmernila vyska radku.
   Fokusni prstenec pouziva --apa-focus; misc.css ho pro [data-akce] prepisuje
   na --akcent, proto ho tady zvedneme specificitou, ne upravou ciziho souboru. */

export function SoukromiWorkspace() {
  return (
    <Box className="s4-workspace s4-quiet" data-view="soukromi" data-p="soukromi">
      <header className="s4-head">
        <p className="s4-eyebrow">Settings · Privacy</p>
        <Typography className="s4-title" component="h1">Privacy policy</Typography>
        <p className="s4-intro">
          Papayai is a personal work tool for one freelancer. It is not a product
          for sale, not a team, not accounting.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">
          <InfoOutlinedIcon aria-hidden="true" sx={{ mr: 1, verticalAlign: "middle", fontSize: 18 }} />
          Your data
        </Typography>
        <p className="s4-text">
          Operational data lives only in Supabase under your own account. Real
          Supabase Auth is used, there is no demo identity and no bypass of
          authentication. Offline there is just the app shell.
        </p>
        <Typography className="s4-section-title" component="h2" sx={{ mt: "var(--apa-s3)" }}>
          <PhoneAndroidOutlinedIcon aria-hidden="true" sx={{ mr: 1, verticalAlign: "middle", fontSize: 18 }} />
          What is kept on this device
        </Typography>
        <p className="s4-text">
          Only four preferences survive a restart: appearance, surfaces, glass
          and whether you have seen the introduction. Business data goes through
          Supabase and nowhere else. Migration backups stay in window memory and
          are never written to disk.
        </p>
        {/* Treti odpoved, kterou pozaduje App Store 5.1.1(i) a kterou popisuje
            vyjimka v preview/check.js:643-647. Puvodni znacka ji mela v
            preview/screens/43-soukromi.html:546-565, React vynechal. Kontakt
            neni vymysleny, je prebrany z tehoz zdroje (:552). Podtrzeni je
            trvale, aby odkaz nenesla jen barva (HIG Inclusive color). */}
        <Typography className="s4-section-title" component="h2" sx={{ mt: "var(--apa-s3)" }}>
          <DeleteOutlineIcon aria-hidden="true" sx={{ mr: 1, verticalAlign: "middle", fontSize: 18 }} />
          How to have it deleted
        </Typography>
        <p className="s4-text">
          Write to{" "}
          <Link href="mailto:david@dsak.tech" underline="always"
            aria-label="Request deletion by email: david@dsak.tech"
            sx={{ color: "var(--apa-accent)",
              "&:focus-visible": {
                outline: "var(--apa-focus-width) solid var(--apa-focus)",
                outlineOffset: "var(--apa-focus-offset)"
              } }}>
            david@dsak.tech
          </Link>{" "}
          from the address the account uses. That removes the account, the
          profile and the session. Work records belong to the whole workspace
          and go when the workspace goes.
        </p>
      </Box>

      {/* Brana role (b97edf7) nasla na soukromi 0 ovladacu a spustila
          zero-control guard, tedy 4 nalezly za 4 kombinace sirka x skin.
          Skutecny ovladac patri do nadrazenych nastaveni, odkud se tato
          ramova obrazovka otevira. Mailto odkaz vyse je jen kontakt, ne
          navigace, takze toto tlacitko zustava jedinym ovladacem s akci.
          Zadny dekorativni prvek, zadna data. */}
      <Button variant="contained" data-akce="nastaveni-zpet" type="button"
        sx={{ mt: "var(--apa-s2)", minHeight: "var(--apa-touch)",
          /* Tri & zvednou specificitu nad .s4-workspace [data-akce]:focus-visible
             z misc.css:161, ktery by jinak vnutil --akcent misto Apple focus. */
          "&&&:focus-visible": {
            outline: "var(--apa-focus-width) solid var(--apa-focus)",
            outlineOffset: "var(--apa-focus-offset)"
          } }}
        onClick={() => window.Etalon?.app?.jdi?.("nastaveni")}>
        Back to settings
      </Button>
    </Box>
  );
}
