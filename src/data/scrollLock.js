/* D95 - sdileny scroll lock s pocitadlem. Drivejsi per-overlay save/restore
   document.body.style.overflow se rozbil pri prekryti dvou overlayu: druhy
   si ulozil "hidden" jako puvodni hodnotu a po zavreni obou zustala stranka
   zamcena, nebo naopak prvni zavreni odemklo scroll driv, nez zavrel druhy
   overlay (review shell medium). Pocitadlo: zamkne prvni, odemkne posledni. */
let counter = 0;
let savedOverflow = null;

/* Zamceni scrollu. Vrati release funkci - idempotentni, dvojite zavolani
   je bezpecne. Ulozi puvodni overflow jen pri prvnim zamku. */
export function lockScroll() {
  counter += 1;
  if (counter === 1) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    counter = Math.max(0, counter - 1);
    if (counter === 0) {
      document.body.style.overflow = savedOverflow || "";
      savedOverflow = null;
    }
  };
}

/* Hook varianta: zamkne pri mountu/open=true, odemkne pri unmountu/zmene. */
export function scrollLockEffect(active) {
  if (!active) return undefined;
  const release = lockScroll();
  return release;
}
