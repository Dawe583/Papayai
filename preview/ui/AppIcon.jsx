import { useMemo } from "react";

/* AppIcon - systémové ikony pro React workspacy.
   Používá cesty z preview/ikony.js (window.Etalon.ikony.svg), které jsou
   sjednocené přes celou appku (tah 2, kulaté konce, mřížka 24).
   Pokud ikona v knihovně není, vykreslí se neviditelný čtverec stejného
   rozměru (žádné cizí ikony z react-icons, žádné slovo "undefined").
   Komentáře v češtině s diakritikou. */

/* Jednotná velikostní škála (audit 192 :62-67 a 196 :104-108). Napříč 34
   soubory byly naměřeny libovolné px hodnoty 15, 18, 20, 22, 32, 40, 44
   a 48, takže ikony neměly společný rytmus. Škála má čtyři členy 16, 20,
   24 a 32, výchozí 20 je jedním z nich. Číselné `size` se zpětně chová
   původně (žádná změna vykreslení existujících volání), název z VELIKOSTI
   se na škálu převede stejně jako dřív (volání size="xs"/"sm"/"lg" už v
   repu jsou, změřeno 17. listopadu 2026). Nově lze předat i řetězec
   s jednotkou ("1.25em" měřítko prvku, "2rem" kořen) nebo `dynamic`,
   aby ikona rostla s písmem (HIG 2.2, audit 192 :62). */
export const VELIKOSTI = { xs: 16, sm: 20, md: 24, lg: 32 };

const VELIKOST = VELIKOSTI.sm;

/* Pojmenované Apple tokeny. Kdo předá klíč z BARVY, dostane --apa-* barvu;
   kdo předá libovolný CSS řetězec ("currentColor", "white", "var(--neu-*)"),
   projde beze změny. Audit 192 :75 a 196 :105: barva empty-state ikon
   měla být --apa-text-tertiary, ne legacy --neu-ink-2. */
export const BARVY = {
  neutral: "var(--apa-text-tertiary)",
  secondary: "var(--apa-text-secondary)",
  accent: "var(--apa-accent)",
  danger: "var(--apa-danger)",
  success: "var(--apa-success)",
  warning: "var(--apa-warning)",
};

/* rozsah() vrací dvojici px (pro dynamický přepočet) a CSS délky pro
   atributy width a height. Jednotkový řetězec má px = null, aby se
   nepřepočítával na rem. Názvy škály se kontrolují dřív než jednotky,
   jinak by "sm" prošlo jako neplatná CSS délka. */
function rozsah(size) {
  if (typeof size === "number") return { px: size, css: `${size}px` };
  if (Object.prototype.hasOwnProperty.call(VELIKOSTI, size)) {
    const px = VELIKOSTI[size];
    return { px, css: `${px}px` };
  }
  if (typeof size === "string" && /^-?[\d.]+(px|em|rem|%)$/.test(size.trim())) {
    return { px: null, css: size.trim() };
  }
  return { px: VELIKOST, css: `${VELIKOST}px` };
}

/* ikony.js skládá do svg řetězec CESTY[jmeno]. Pro neznámé jméno je
   CESTY[jmeno] undefined a výsledkem je text "undefined" uvnitř svg,
   který by se jinak ukázal jako slovo v ikoně. Ověření proti seznamu
   (window.Etalon.ikony.seznam) a kontrola elementárních dětí tomu brání.
   Změřeno 17. listopadu 2026 nad CESTY mapou (48 jmen). */
function cesta(name) {
  const ikony = window.Etalon?.ikony;
  if (typeof ikony?.svg !== "function") return null;
  if (Array.isArray(ikony.seznam) && ikony.seznam.indexOf(name) === -1) return null;
  const svgPrvek = ikony.svg(name);
  if (!svgPrvek || !svgPrvek.querySelector("*")) return null;
  // ikony.svg vrací hotový <svg class="ui-ikona">, atribut d mají až jeho
  // dcery <path>. Vezmeme celý vnitřek obalu, protože některé znaky
  // (trash-2, user-check) nesou víc než jednu cestu. Dřívější čtení
  // getAttribute("d") z obalu vracelo vždy null (změřeno 10. listopadu 2026).
  return svgPrvek.innerHTML || null;
}

export default function AppIcon({
  name,
  size = VELIKOST,
  barva = "currentColor",
  tloušťka = 2,
  dynamic = false,
  "aria-hidden": skryt = true,
}) {
  const { px, css } = rozsah(size);
  /* rem je vázan na 16px root (app.css kořen nepřepisuje), takže při
     výchozím písmu je rozměr pixelově stejný a při větším kořenovém
     písmu ikona roste. Jednotkový řetězec svou jednotku respektuje. */
  const rozmer = dynamic && px !== null ? `${+(px / 16).toFixed(4)}rem` : css;
  const barvaCSS = Object.prototype.hasOwnProperty.call(BARVY, barva) ? BARVY[barva] : barva;
  const ariaHidden = skryt === true || skryt === "true" ? "true" : undefined;

  /* useMemo počítá vnitřek synchronně při prvním vykreslení. Dřívější
     useEffect + setSvg ukázal nejdřív neviditelný fallback a při změně
     name na neznámé jméno nechal v obraze starou ikonu (setSvg se nevyvolal). */
  const vnitrsek = useMemo(() => cesta(name), [name]);

  if (!vnitrsek) return (
    <span
      aria-hidden={ariaHidden}
      style={{ display: "inline-block", width: rozmer, height: rozmer, opacity: 0 }}
    />
  );

  return (
    <span className="app-icon" aria-hidden={ariaHidden}>
      {/* Některé glyphy (tag) nesou fill="currentColor". Bez barvy na
          rodici by se tato část nezměnila podle --apa-* tokenu. */}
      <svg
        width={rozmer}
        height={rozmer}
        viewBox="0 0 24 24"
        fill="none"
        stroke={barvaCSS}
        strokeWidth={tloušťka}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ color: barvaCSS }}
        focusable="false"
        aria-hidden={ariaHidden}
        dangerouslySetInnerHTML={{ __html: vnitrsek }}
      />
    </span>
  );
}

/* Často používané ikony s mapováním na jména z ikony.js. Všechna jména byla
   17. listopadu 2026 ověřena proti CESTY mapě v preview/ikony.js; žádné
   vymyšlené jméno se zde nenachází. Neznámé jméno spadne na neviditelný
   fallback výše, ne na slovo "undefined". */
export const IKONY = {
  home: "home",
  menu: "menu",
  plus: "plus",
  search: "search",
  x: "x",
  check: "check",
  clock: "clock",
  calendar: "calendar",
  wallet: "wallet",
  radar: "radar",
  phone: "phone",
  mail: "mail",
  briefcase: "briefcase",
  tag: "tag",
  history: "history",
  users: "users",
  info: "info",
  "git-branch": "git-branch",
};
