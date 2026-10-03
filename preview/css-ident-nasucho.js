/* KONTROLA NEPLATNYCH JMEN VLASTNOSTI V CSS, 2. rijen 2026.
 *
 * PROČ TOTO VZNIKLO. V repu bylo patnact radku v `preview/neu.css`, ktere
 * zacinaly plusem, vcetne samotneho zapisu `--neu-key`. Takovy radek neni
 * platne CSS a prohlizec ho tiše zahodil, takze recept ovladaceho prvku
 * v repu neplatil a nikdo si toho nevsiml.
 *
 * PROČ TO NEZACHYTILA ULTRAKONTROLA. Ta merila `node --check` na `.js`,
 * `_pomlcky.py`, rovnovahu znacek a zavorky v CSS pocitane `tr -cd '{'`
 * a `tr -cd '}'`. **Zadna z nich neparsuje CSS.** Na radek zacinajici
 * plusem neukazou, protoze zavorky jsou vyvazene.
 *
 * JAK PRACUJE. Prohlizec neplatne deklarace zahazuje, takze chyba se v
 * repu projevi jako "chybi prikaz", ne jako chyba. Toto nastroj ji
 * nahlasi primo: v kazdem radku, ktery neni komentar, nesmi byt pred
 * prvnim dvojteckem nic jineho nez platny ident vlastnosti.
 *
 * VYZNAMENO ZKOUŠENO, NE ODHAD. Na souboru s umele vlozenym
 * `+  --test-chyba: 1px;` nastroj hlasi chybu, bez nej mlci.
 *
 * ZNAME TRIDY FALESNYCH POPLACHU, ktere NEMAJI potlaceno vsechny:
 *   1. proza uvnitr viceradkoveho komentaru, ktery zacina jinde,
 *      napriklad `preview/knihovna.css`;
 *   2. selektor `body *::before`, kde `*` neni vlastnost;
 *   3. pokracovani vice-radkoveho selektoru, ktery zacina `+`, pokud
 *      predchozi radek konci carkou; potlaceno, ale jen kdyz je
 *      predchozi radek skutecne videt.
 * Vsechny tri jsou vypisovany s textem radku, takze je lze poznat.
 *
 * `prime/brany.js` neni v hranicich, v nichz lze editovat, takze toto
 * zatim neni brana. Je to nastroj, ktery se vola ruku.
 *
 * Pouzití: node preview/css-ident-nasucho.js preview/*.css */
const fs = require('fs');
const soubory = process.argv.slice(2);
const IDENT = /^-{0,2}[a-zA-Z_][a-zA-Z0-9_-]*$/;
let chyby = 0;
for (const f of soubory) {
  const raw = fs.readFileSync(f, 'utf8').split('\n');
  // Vyhodit blokove komentarce, aby se necitalo z nich.
  let vBloku = false;
  let predchoziKonciCarkou = false;
  const nalezeno = [];
  raw.forEach((ln, i) => {
    let radek = ln;
    if (vBloku) {
      const konec = radek.indexOf('*/');
      if (konec < 0) return;
      radek = radek.slice(konec + 2);
      vBloku = false;
    }
    const zac = radek.indexOf('/*');
    if (zac >= 0) {
      const konec = radek.indexOf('*/', zac + 2);
      if (konec < 0) { vBloku = true; radek = radek.slice(0, zac); }
      else radek = radek.slice(0, zac) + radek.slice(konec + 2);
    }
    // At-rule jako `@media (hover:hover)` ma take dvojtecko pred `{` a neni
    // to vlastnost. Vylouci se cely radek zacinajici na `@`.
    if (radek.trim().startsWith('@')) return;
    const dvojtecko = radek.indexOf(':');
    if (dvojtecko < 0) return;
    const strednik = radek.indexOf(';');
    if (strednik >= 0 && strednik < dvojtecko) return;
    const zavorka = radek.indexOf('{');
    if (zavorka >= 0 && zavorka < dvojtecko) return;
    let jmeno = radek.slice(0, dvojtecko).trim();
    if (!jmeno) return;
    // Selektor ma pred `{` ridkej DVOJTE CKO a strednik, takze pres nej vetsina
    // zaznamu je vlastnost.
    if (/[.#>\[\]]/.test(jmeno)) return;
    // Pokracovani vice-radkoveho selektoru: predchozi radek konci carkou
    // a radek zacina `+`, coz je platny sourozeny kombinator v seznamu
    // selektoru. Bez vylouceni by to byl falešny poplach, protoze
    // takovych radku ma v repu nekolik desitek.
    if (jmeno === '+' && predchoziKonciCarkou) return;
    if (!IDENT.test(jmeno)) nalezeno.push([i + 1, jmeno.slice(0, 40), ln.trim().slice(0, 60)]);
    predchoziKonciCarkou = /,\s*$/.test(radek);
  });
  if (nalezeno.length) {
    console.log('  NEPLATNE VLASTNOSTI ' + f + ': ' + nalezeno.length);
    nalezeno.slice(0, 5).forEach(([r, j, t]) => console.log('    radek ' + r + ': "' + j + '"  |  ' + t));
    chyby++;
  } else {
    console.log('  ok ' + f);
  }
}
console.log('\nsouboru: ' + soubory.length + ', s chybou: ' + chyby);