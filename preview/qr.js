/* ============================================================
   Etalon, QR kód.

   Nástroj ze Šuplíku: QR platba podle českého standardu SPD 1.0.
   Kód se počítá na zařízení, protože appka nesmí sáhnout na síť ani
   kvůli obrázku, a protože platební údaje nemají opustit telefon.

   Rozsah je schválně malý: bajtový režim, korekce úrovně M, verze 1
   až 10. Platební řetězec SPD má kolem sedmdesáti znaků, takže se
   vejde do verze 4 nebo 5. Víc appka nepotřebuje a víc kódu by tady
   bylo jen na ozdobu.

   Implementace jde podle ISO/IEC 18004. Ověřeno proti nezávislému
   generátoru, viz poznámka v README.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Datová kapacita v bajtech, úroveň korekce M, verze 1 až 10.
  var KAPACITA = [0, 14, 26, 42, 62, 84, 106, 122, 152, 180, 213];

  // Stavba bloků pro úroveň M: [korekčních na blok, bloků A, dat v A,
  // bloků B, dat v B]. Druhá skupina má o jeden datový bajt víc.
  var BLOKY = [
    null,
    [10, 1, 16, 0, 0],
    [16, 1, 28, 0, 0],
    [26, 1, 44, 0, 0],
    [18, 2, 32, 0, 0],
    [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0],
    [18, 4, 31, 0, 0],
    [22, 2, 38, 2, 39],
    [22, 3, 36, 2, 37],
    [26, 4, 43, 1, 44]
  ];

  // Středy zarovnávacích značek.
  var ZAROVNANI = [
    [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
  ];

  // Patnáctibitové informace o formátu, úroveň M, maska 0 až 7.
  var FORMAT = [0x5412, 0x5125, 0x5E7C, 0x5B4B, 0x45F9, 0x40CE, 0x4F97, 0x4AA0];

  // Osmnáctibitová informace o verzi, od verze 7 výš.
  var VERZE_BITY = { 7: 0x07C94, 8: 0x085BC, 9: 0x09A99, 10: 0x0A4D3 };

  // ============================================================
  // GALOISOVO TĚLESO GF(256). Reed a Solomon počítají v něm.
  // ============================================================

  var EXP = new Uint8Array(512);
  var LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function nasob(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  /** Generující polynom stupně n. */
  function generator(n) {
    var g = [1];
    for (var i = 0; i < n; i++) {
      var novy = new Array(g.length + 1).fill(0);
      for (var j = 0; j < g.length; j++) {
        // Násobení dvojčlenem (x + alfa^i). Pole drží nejvyšší mocninu
        // první, protože v tom pořadí se dělí zbytkem níž.
        novy[j] ^= g[j];
        novy[j + 1] ^= nasob(g[j], EXP[i]);
      }
      g = novy;
    }
    return g;
  }

  /** Korekční bajty pro jeden blok dat. */
  function korekce(data, pocet) {
    var g = generator(pocet);
    var zbytek = data.concat(new Array(pocet).fill(0));
    for (var i = 0; i < data.length; i++) {
      var koef = zbytek[i];
      if (koef === 0) continue;
      for (var j = 0; j < g.length; j++) {
        zbytek[i + j] ^= nasob(g[j], koef);
      }
    }
    return zbytek.slice(data.length);
  }

  // ============================================================
  // KÓDOVÁNÍ DAT
  // ============================================================

  function bajty(text) {
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function verzePro(delka) {
    for (var v = 1; v <= 10; v++) if (KAPACITA[v] >= delka) return v;
    return 0;
  }

  function datoveKodovani(data, verze) {
    var b = [];
    var pridej = function (hodnota, bitu) {
      for (var i = bitu - 1; i >= 0; i--) b.push((hodnota >> i) & 1);
    };
    pridej(4, 4);                                  // bajtový režim
    pridej(data.length, verze < 10 ? 8 : 16);      // počet znaků
    data.forEach(function (x) { pridej(x, 8); });

    var s = BLOKY[verze];
    var datovychBajtu = s[1] * s[2] + s[3] * s[4];
    var kapacitaBitu = datovychBajtu * 8;

    for (var i = 0; i < 4 && b.length < kapacitaBitu; i++) b.push(0);
    while (b.length % 8) b.push(0);

    var kodova = [];
    for (var j = 0; j < b.length; j += 8) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | b[j + k];
      kodova.push(v);
    }
    var vypln = [0xEC, 0x11];
    for (var m = 0; kodova.length < datovychBajtu; m++) kodova.push(vypln[m % 2]);
    return kodova;
  }

  /** Datové a korekční bloky se prokládají, aby škrábanec nezničil jeden blok. */
  function prolozeni(kodova, verze) {
    var s = BLOKY[verze];
    var bloky = [];
    var pozice = 0;
    var i;
    for (i = 0; i < s[1]; i++) { bloky.push(kodova.slice(pozice, pozice + s[2])); pozice += s[2]; }
    for (i = 0; i < s[3]; i++) { bloky.push(kodova.slice(pozice, pozice + s[4])); pozice += s[4]; }

    var ecBloky = bloky.map(function (b) { return korekce(b, s[0]); });

    var out = [];
    var nejdelsi = Math.max.apply(null, bloky.map(function (b) { return b.length; }));
    for (i = 0; i < nejdelsi; i++) {
      bloky.forEach(function (b) { if (i < b.length) out.push(b[i]); });
    }
    for (i = 0; i < s[0]; i++) {
      ecBloky.forEach(function (b) { out.push(b[i]); });
    }
    return out;
  }

  // ============================================================
  // MŘÍŽKA
  // ============================================================

  function prazdnaMrizka(n) {
    var m = [];
    for (var i = 0; i < n; i++) m.push(new Array(n).fill(null));
    return m;
  }

  function znacka(m, r, c) {
    for (var i = -1; i <= 7; i++) {
      for (var j = -1; j <= 7; j++) {
        var y = r + i, x = c + j;
        if (y < 0 || y >= m.length || x < 0 || x >= m.length) continue;
        var uvnitr = i >= 0 && i <= 6 && j >= 0 && j <= 6;
        var ramecek = i === 0 || i === 6 || j === 0 || j === 6;
        var jadro = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        m[y][x] = uvnitr && (ramecek || jadro) ? 1 : 0;
      }
    }
  }

  function kostra(verze) {
    var n = verze * 4 + 17;
    var m = prazdnaMrizka(n);
    var i, j;

    znacka(m, 0, 0);
    znacka(m, 0, n - 7);
    znacka(m, n - 7, 0);

    for (i = 8; i < n - 8; i++) {
      m[6][i] = i % 2 === 0 ? 1 : 0;
      m[i][6] = i % 2 === 0 ? 1 : 0;
    }

    // Zarovnávací značky. Vynechají se jen tři rohy, kde by ležely na
    // vyhledávacích značkách. Přes časovací řadu se naopak kreslí,
    // protože se s ní schválně potkávají a navazují na ni.
    var stredy = ZAROVNANI[verze];
    var posledni = stredy.length - 1;
    stredy.forEach(function (r, si) {
      stredy.forEach(function (c, sj) {
        if ((si === 0 && sj === 0) ||
            (si === 0 && sj === posledni) ||
            (si === posledni && sj === 0)) return;
        for (var y = -2; y <= 2; y++) {
          for (var x = -2; x <= 2; x++) {
            m[r + y][c + x] = (Math.abs(y) === 2 || Math.abs(x) === 2 || (y === 0 && x === 0)) ? 1 : 0;
          }
        }
      });
    });

    // Místo pro informaci o formátu se zatím jen zabere.
    for (i = 0; i <= 8; i++) {
      if (m[8][i] === null) m[8][i] = 0;
      if (m[i][8] === null) m[i][8] = 0;
    }
    for (i = 0; i < 8; i++) {
      if (m[8][n - 1 - i] === null) m[8][n - 1 - i] = 0;
      if (m[n - 1 - i][8] === null) m[n - 1 - i][8] = 0;
    }
    m[n - 8][8] = 1;  // vždycky tmavý modul

    if (verze >= 7) {
      for (i = 0; i < 6; i++) {
        for (j = 0; j < 3; j++) {
          m[i][n - 11 + j] = 0;
          m[n - 11 + j][i] = 0;
        }
      }
    }
    return m;
  }

  function polozData(m, bajtyDat) {
    var n = m.length;
    var bity = [];
    bajtyDat.forEach(function (b) {
      for (var i = 7; i >= 0; i--) bity.push((b >> i) & 1);
    });

    var index = 0;
    var nahoru = true;
    for (var pravy = n - 1; pravy > 0; pravy -= 2) {
      if (pravy === 6) pravy = 5;   // svislá časovací řada se přeskakuje
      for (var k = 0; k < n; k++) {
        var r = nahoru ? n - 1 - k : k;
        for (var s = 0; s < 2; s++) {
          var c = pravy - s;
          if (m[r][c] !== null) continue;
          m[r][c] = index < bity.length ? bity[index] : 0;
          index++;
        }
      }
      nahoru = !nahoru;
    }
  }

  var MASKY = [
    function (r, c) { return (r + c) % 2 === 0; },
    function (r) { return r % 2 === 0; },
    function (r, c) { return c % 3 === 0; },
    function (r, c) { return (r + c) % 3 === 0; },
    function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; },
    function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; },
    function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; },
    function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }
  ];

  /** Které moduly jsou funkční, tedy se nesmí maskovat. */
  function funkcni(verze) {
    var n = verze * 4 + 17;
    var f = prazdnaMrizka(n);
    var kostraF = kostra(verze);
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) f[r][c] = kostraF[r][c] !== null;
    }
    return f;
  }

  function zamaskuj(m, f, maska) {
    var n = m.length;
    var out = m.map(function (r) { return r.slice(); });
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (f[r][c]) continue;
        if (MASKY[maska](r, c)) out[r][c] ^= 1;
      }
    }
    return out;
  }

  function zapisFormat(m, maska) {
    var n = m.length;
    var bity = FORMAT[maska];
    // Obě kopie se píšou od nejvyššího bitu. Kopie kolem levé horní
    // značky jde zleva doprava a pak nahoru, druhá kopie zdola nahoru
    // po levé dolní značce a pak doprava pod pravou horní.
    for (var i = 0; i < 15; i++) {
      var b = (bity >> (14 - i)) & 1;
      if (i < 6) m[8][i] = b;
      else if (i === 6) m[8][7] = b;
      else if (i === 7) m[8][8] = b;
      else if (i === 8) m[7][8] = b;
      else m[14 - i][8] = b;

      if (i < 7) m[n - 1 - i][8] = b;
      else m[8][n - 15 + i] = b;
    }
    m[n - 8][8] = 1;
  }

  function zapisVerzi(m, verze) {
    if (verze < 7) return;
    var n = m.length;
    var bity = VERZE_BITY[verze];
    for (var i = 0; i < 18; i++) {
      var b = (bity >> i) & 1;
      var r = Math.floor(i / 3);
      var c = i % 3;
      m[r][n - 11 + c] = b;
      m[n - 11 + c][r] = b;
    }
  }

  /** Čtyři pravidla penalizace. Vyhraje maska s nejnižším součtem. */
  function penalizace(m) {
    var n = m.length;
    var trest = 0;
    var r, c, i;

    // 1. Pět a víc stejných modulů v řadě.
    for (r = 0; r < n; r++) {
      for (var smer = 0; smer < 2; smer++) {
        var behem = 1;
        for (c = 1; c < n; c++) {
          var a = smer ? m[c][r] : m[r][c];
          var b = smer ? m[c - 1][r] : m[r][c - 1];
          if (a === b) { behem++; }
          else { if (behem >= 5) trest += 3 + (behem - 5); behem = 1; }
        }
        if (behem >= 5) trest += 3 + (behem - 5);
      }
    }

    // 2. Čtverce dva krát dva.
    for (r = 0; r < n - 1; r++) {
      for (c = 0; c < n - 1; c++) {
        var v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) trest += 3;
      }
    }

    // 3. Vzor, který se plete se značkou.
    var vzor = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    var vzorZpet = vzor.slice().reverse();
    function sedi(radek, od, p) {
      for (var i2 = 0; i2 < p.length; i2++) if (radek[od + i2] !== p[i2]) return false;
      return true;
    }
    for (r = 0; r < n; r++) {
      var vodorovne = m[r];
      var svisle = [];
      for (i = 0; i < n; i++) svisle.push(m[i][r]);
      for (c = 0; c + 11 <= n; c++) {
        if (sedi(vodorovne, c, vzor) || sedi(vodorovne, c, vzorZpet)) trest += 40;
        if (sedi(svisle, c, vzor) || sedi(svisle, c, vzorZpet)) trest += 40;
      }
    }

    // 4. Poměr tmavých modulů proti polovině.
    var tmavych = 0;
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) tmavych += m[r][c];
    var podil = tmavych * 100 / (n * n);
    trest += Math.floor(Math.abs(podil - 50) / 5) * 10;

    return trest;
  }

  /** Vrátí mřížku nul a jedniček, nebo null, když se text nevejde. */
  function mrizka(text) {
    var data = bajty(text);
    var verze = verzePro(data.length);
    if (!verze) return null;

    var kodova = prolozeni(datoveKodovani(data, verze), verze);
    var zaklad = kostra(verze);
    zapisVerzi(zaklad, verze);
    polozData(zaklad, kodova);
    var f = funkcni(verze);

    var nejlepsi = null;
    var nejlepsiTrest = Infinity;
    for (var maska = 0; maska < 8; maska++) {
      var kandidat = zamaskuj(zaklad, f, maska);
      zapisFormat(kandidat, maska);
      var t = penalizace(kandidat);
      if (t < nejlepsiTrest) { nejlepsiTrest = t; nejlepsi = kandidat; }
    }
    return nejlepsi;
  }

  /** Vykreslí kód do prvku jako mřížku plných tuší. Žádný obrázek. */
  function kresli(host, text) {
    var m = mrizka(text);
    if (!m) { host.innerHTML = ''; return; }
    var n = m.length;
    if (host.dataset.qr === text) return;
    host.dataset.qr = text;
    host.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
    host.style.gridTemplateRows = 'repeat(' + n + ', 1fr)';
    var kusy = new Array(n * n);
    var i = 0;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) kusy[i++] = m[r][c] ? '<i class="on"></i>' : '<i></i>';
    }
    host.innerHTML = kusy.join('');
  }

  window.Etalon.qr = { mrizka: mrizka, kresli: kresli };
})();
