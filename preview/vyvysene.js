/* Seznam vyvýšených prvků. Jediná kopie v celém repozitáři.

   PROČ SAMOSTATNÝ SOUBOR. Do 19. srpna žil ten seznam třikrát a pokaždé
   jinak: preview/dev.js:62 měl '.obj, .instrument, .well, .pill, .flap,
   .groove', preview/check.js:307 '.obj, .instrument, .well, .pill,
   .flap, .medallion' a preview/projdi.js:1269 devět selektorů '.obj,
   .instrument, .pill, .flap, .groove, .field, .card, .jar, .krytka',
   z nichž .field, .card ani .jar nemají v sestavené appce jediný výskyt
   a v CSS jediné pravidlo. Tři brány tedy počítaly rozpočet vystouplé
   plochy z jiné množiny prvků a nikdo se to nedozvěděl, protože všechny
   hlásily nulu problémových. Změřený rozdíl na dnešní appce (podíl proti
   obdélníku .stage, galerie, skin Den):

     Search       dev.js 9.5 %   check.js 0.0 %   rozdíl je .groove
     Přihlášení   dev.js 19.8 %  check.js 3.6 %   rozdíl je .groove
     Capture      dev.js 0.0 %   check.js 2.3 %   rozdíl je .medallion

   A totéž v živé appce na 390 na 844, kde měřil projdi.js (jeho stará
   sada vlevo, sdílený seznam vpravo):

     Zápis        projdi.js 1,6 %   sdílený 2,9 %   přibyly .well a .medallion
     Detail zakázky  4,6 %   sdílený 2,4 %   odešla .krytka
     Detail klienta  3,9 %   sdílený 1,7 %   odešla .krytka
     Data            5,0 %   sdílený 2,8 %   odešla .krytka

   Sjednocení obou sad je tedy oprava měření, ne změna vzhledu. Kdyby
   konstanta zůstala v jednom ze čtyř skriptů a ostatní si ji odtud
   braly, běželo by se do kruhu: každý z těch tří souborů je spustitelný
   skript, který si na konci sám otevře prohlížeč, takže require by ho
   rozjel. Proto tenhle soubor nic nedělá a jen vrací hodnotu.

   CO V SEZNAMU JE A PROČ. Doktrína (docs/03-design.md, oddíl Vzduch)
   počítá do rozpočtu "součet vystouplých ploch (přístroje, tlačítka,
   počítadla)". Sedm selektorů, každý s důvodem:

     .obj         předmět s vlastním povrchem a stínem, typicky pult
     .instrument  přístroj, tedy ciferník nebo ukazatel se sklem
     .well        studna, plocha zapuštěná do panelu
     .pill        pilulka, tedy tlačítko s vlastní plochou
     .flap        klapka, plocha, která se dá odklopit
     .groove      drážka pole, zapuštěná plocha pod textem
     .medallion   medailon, kulatá plocha se znakem

   .krytka v seznamu NENÍ, ačkoliv ji projdi.js do 19. srpna počítal.
   Etalon o ní říká (etalon.css:587), že je to plech přiléhající k desce,
   ne vystouplý předmět: hloubku nese hrana a zapuštěné lůžko pod ní.
   Měří 120 na 44 bodů, tedy 2,2 % plochy .stage na 390 na 844, a je na
   dvou obrazovkách. Kdo ji tam bude chtít vrátit, ať to udělá tady, ať
   se to nerozejde počtvrté.

   .well, .groove a .medallion jsou zapuštěné, ne vystouplé, a přesto se
   počítají. Není to nedůslednost: rozpočet neměří výšku, ale kolik z
   panelu je pokryté PLOCHOU místo rytinou. Doktrína to říká pořadím
   "nejdřív mezerou, pak vlasovou linkou, a teprve když ani to nestačí,
   plochou" (oddíl Vzduch, věta 3). Zapuštěná drážka je plocha se svým
   vlastním podkladem, tedy poslední možnost, ne rytina, a stojí v
   rozpočtu stejně jako vystouplý pult.

   CO V SEZNAMU NENÍ. Medailon v liště se do rozpočtu nepočítá, doktrína
   ho bere jako součást rámu appky, a všechny čtyři skripty ho proto
   vyřazují filtrem !n.closest('.dock'). Ten filtr sem nepatří, protože
   je to pravidlo o umístění, ne o druhu prvku.

   JMENOVATEL SEM TAKY NEPATŘÍ, a je to vědomé. Rozpočet se od 19. srpna
   počítá proti obdélníku .stage, ne .screen (viz komentář v každém ze
   čtyř skriptů), ale je to jiná otázka než "co je plocha" a každý skript
   si ji drží u svého měření. */

'use strict';

const VYVYSENE = '.obj, .instrument, .well, .pill, .flap, .groove, .medallion';

module.exports = { VYVYSENE };
