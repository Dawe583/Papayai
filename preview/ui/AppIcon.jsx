import { useEffect, useRef, useState } from "react";

/* AppIcon - systémové ikony pro React workspacy.
   Používá cesty z preview/ikony.js (window.Etalon.ikony.svg), které jsou
   sjednocené přes celou appku (tah 2, kulaté konce, mřížka 24).
   Pokud ikona není v knihovně, vykreslí se prázdný kruh (žádná cizí ikona
   z react-icons). Komentáře v češtině s diakritikou. */

const VELIKOST = 20;

function cesta(name) {
  const ikony = window.Etalon?.ikony?.svg;
  if (typeof ikony !== "function") return null;
  const svgPrvek = ikony(name);
  if (!svgPrvek) return null;
  // ikony.svg vrací hotový <svg class="ui-ikona">, atribut d mají až jeho
  // dcery <path>. Vezmeme celý vnitřek obalu, protože některé znaky
  // (trash-2, user-check) nesou víc než jednu cestu. Dřívější čtení
  // getAttribute("d") z obalu vracelo vždy null a všechny ikony tak
  // vykreslily neviditelný prázdný span (změřeno 10. listopadu 2026).
  const vnitrsek = svgPrvek.innerHTML;
  return vnitrsek || null;
}

export default function AppIcon({ name, size = VELIKOST, barva = "currentColor", tloušťka = 2 }) {
  const [svg, setSvg] = useState(null);

  useEffect(() => {
    const vnitrsek = cesta(name);
    if (!vnitrsek) return;
    setSvg(
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={barva}
        strokeWidth={tloušťka}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: vnitrsek }}
      />
    );
  }, [name, size, barva, tloušťka]);

  if (!svg) return <span style={{ opacity: 0 }}>&nbsp;</span>;
  return <span className="app-icon">{svg}</span>;
}

/* Často používané ikony s mapováním na jména z ikony.js: */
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
