/* ============================================================
   Jediné escapování v repu. Jediná definice esc() na celou appku.

   PROCHÁZENO ČTENÍM. V preview/ bylo 29 definic, každá ve svém
   souboru: 24 v preview/moduly/, pak app.js, povel.js, tabulka.js,
   seo-public-view.js a jeden inline skript ve fragmentu obrazovky
   preview/screens/42-automation.html. Z těch 29 bylo 21 bajtově
   totožných, tři se lišily jen rozdělením řádků, dvě názvem
   parametru. Plán to popsal jako osm modulů, viz
   docs/apple-plans/07-inputs.md, D4.

   PROCHÁZENO MĚŘENÍM, ne odhadem. Skript se v sestavení skládá do
   JEDNÉHO <script> (preview/build.py, sestav_appku), takže všechny
   soubory běží v jednom okně a v jednom vm a dělí si window.Etalon.
   Měřeno na sestaveném index.html: značek <script> jsou tři (skript
   kůže, inline skript fragmentu 42-automation.html a tato sloučenina)
   a všech 29 definic leželo v té poslední. Stejně jako
   window.Etalon.odkazy z moduly/01-guard-odkazu.js, který si moduly
   také berou až při použití, ne při načtení.

   POŘADÍ V SESTAVENÍ. Jde PRVNÍ, aby window.Etalon.esc existoval
   dřív, než si ho vezme kterýkoli další soubor na vrcholu svého
   obalu. Výjimka je screens/42-automation.html: jeho inline skript se
   spouští při rozbalení značek, tedy dřív, než se složí tato
   sloučenina, a tak se nemůže na esc na začátku podívat. Proto tenhle
   fragment volá window.Etalon.esc(...) přímo, a to až při kreslení.

   NODE. preview/seo-public-view.js se requireuje i v bráně
   seo-public-view, která není prohlížeč, takže tady esc nejde jen do
   okna.

   CO SE ZMĚNILO OPROTI DŘÍVĚJŠKU, změřeno. Z 29 definic apostrof
   escapovaly dvě, app.js a 96b-automation-management.js, a obě
   stejnou entitou &#39;. Tato escape &#39; stejně. Ve zbytků 27 se
   výstup změní jen tam, kde hodnota apostrof obsahuje, a to na
   &#39;, což se v textu vykreslí jako '. Měřeno dvěma nezávislými
   průchody, že v repu není ani jedno místo, kde by výsledek esc()
   šel dovnitř atributu v jednoduchých uvozovkách: nula v obou.
   Bez tohoto doplnění by to byla díra do okamžiku, kdy někdo napíše
   atribut v jednoduchých uvozovkách.
   ============================================================ */

(function (root) {
  'use strict';

  /** Text, který do HTML přichází z dat, je značka, dokud ho neprojde
      tady. '&' musí být první, jinak by se entity, které vznikly tady,
      uneskovaly podruhé. Uvozovka ' je tu vedle " schválně: moduly
      skládají atributy jednoduchými uvozovkami stejně jako dvojitými,
      takže text s apostrofem by jinak vyskočil z atributu. &#39; se
      kreslí jako ', tedy u textu se na obrazovce nic nemění. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  root.Etalon = root.Etalon || {};
  root.Etalon.esc = esc;

  if (typeof module === 'object' && module.exports) module.exports = esc;
}(typeof window !== 'undefined' ? window : globalThis));