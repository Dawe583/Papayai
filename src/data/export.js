/* D89 - ciste exportni helpery. Zadny trvaly zapis, vsechno probiha v pameti. */

/* Jeden bunka CSV. Carka, uvozovka nebo novy radek vyzaduji uvozovkovani.
   Vnitri uvozovky se zdvoji podle pravidel CSV. Null a undefined jsou prazdne.
   Formula injection (issue #58): text zacinajici = nebo @ se vzdy neutralizuje
   apostrofem, plus/minus/tab/CR jen u neciselneho obsahu - cisty numericky
   text si minus zaslouzi (jde o data, ne vzorec). Excel/Sheets by jinak
   bunku vykonal jako vzorec pri otevreni exportu. */
function csvCell(value) {
  if (value == null) return "";
  let text = String(value);
  /* Ciste ciselny text nikdy nezpusobi formula injection (zacina cislici
     nebo minus+cislici, coz tabulkove procesory ctou jako cislo). */
  const numeric = /^-?\d+(\.\d+)?$/.test(text);
  const dangerous = !numeric && /^[=+\-@\t\r]/.test(text);
  if (dangerous) {
    text = "'" + text;
  }
  if (/[",;\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/* Prevod radku na CSV retezec s hlavickou z label sloupcu.
   Kazdy sloupec ma key a label. Chybi-li label, pouzije se key.
   Prazdne radky nebo sloupce vraci prazdny retezec. */
export function toCSV(rows, columns, { delimiter = "," } = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  if (!Array.isArray(columns) || columns.length === 0) return "";
  /* Delimiter jako volba: cesky Excel v ceskem locale parsuje pri double-click
     strednik, ne carku - accountant-facing exporty proto strednik (konzistentne
     s khExport). Ostatni exporty zustavaji RFC 4180 carka. */
  const lines = [columns.map((column) => csvCell(column && column.label != null ? column.label : column && column.key)).join(delimiter)];
  for (const row of rows) {
    /* D95 - chybejici sloupec je prazdna bunka stejne jako v hlavicce, ne pad. */
    lines.push(columns.map((column) => csvCell(row && (column ? row[column.key] : null))).join(delimiter));
  }
  /* RFC 4180 radky konci CRLF, jinak je Excel na Windows slepi dohromady. */
  return lines.join("\r\n");
}

/* Pretty JSON z radku. Vstup se nemeni. */
export function toJSON(rows) {
  return JSON.stringify(rows, null, 2);
}

/* Stazeni textu jako souboru pres docasny Blob a anchor.
   Bez zapisu do uloziste. Odstraneni anchoru a zruseni URL az po pevnem
   timeoutu: requestAnimationFrame bezel jeste pred tim, nez Firefox vubec
   zacal stahovat, a revoke pak stazeni zabil (review infra). Sekunda staci
   na dispatch downloadu a blob i tak brzy zanikne. Chyba prohlizece nerusi aplikaci. */
export function downloadText(text, filename, mime) {
  try {
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    try {
      anchor.click();
    } finally {
      window.setTimeout(() => {
        anchor.remove();
        URL.revokeObjectURL(url);
      }, 1000);
    }
    return true;
  } catch {
    return false;
  }
}
