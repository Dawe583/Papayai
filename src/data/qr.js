/* D100 - generator ceskych bankovnich QR plateb (SPD*1.0) a cisty JS QR kod
   podle ISO/IEC 18004 (Byte mode, ECC Level M, verze 1 az 12) bez externich zavislosti. */

/* --- SPD*1.0 (Short Payment Descriptor) --- */

export function normalizeIban(input) {
  return String(input || "")
    .replace(/\s+/g, "")
    .toUpperCase();
}

export function validateIban(input) {
  const iban = normalizeIban(input);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i += 1) {
    const code = rearranged.charCodeAt(i);
    const digits = code >= 65 && code <= 90 ? String(code - 55) : rearranged[i];
    for (let j = 0; j < digits.length; j += 1) {
      remainder = (remainder * 10 + Number(digits[j])) % 97;
    }
  }
  return remainder === 1;
}

/* Cesky format uctu [predcisli-]cislo/kodbanky -> IBAN CZ. Scanner vytahuje
   z faktur typicky cesky zapis (19-2000145399/0800), zatimco SPD vyzaduje
   IBAN. Prevod je deterministicky: BBAN = kod banky (4) + predcisli dopl-
   nene na 6 + cislo doplnene na 10, kontrolni cislice pres mod-97 jako u
   kazdeho IBANu. Nevalidni vstup -> null, nic nehazime. */
export function czechAccountToIban(input) {
  const s = String(input || "").replace(/\s+/g, "");
  const m = s.match(/^(?:(\d{1,6})-)?(\d{1,10})\/(\d{4})$/);
  if (!m) return null;
  const prefix = (m[1] || "0").padStart(6, "0");
  const account = m[2].padStart(10, "0");
  const bank = m[3];
  const bban = bank + prefix + account;
  /* Kontrolni cislice: rearranged = BBAN + zemak ciselne + 00, mod 97,
     check = 98 - zbytek. C=12, Z=35. */
  const rearranged = bban + "123500";
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    remainder = (remainder * 10 + Number(rearranged[i])) % 97;
  }
  const check = String(98 - remainder).padStart(2, "0");
  const iban = "CZ" + check + bban;
  /* Paranoia: self-validace pres existujici mod-97 kontrolu - kdyby se
     algoritmus nekdy rozbil, radsi null nez neplatny IBAN v QR. */
  return validateIban(iban) ? iban : null;
}

export function formatIbanPretty(input) {
  const iban = normalizeIban(input);
  return iban.replace(/(.{4})/g, "$1 ").trim();
}

function stripDiacriticsAndStars(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatSpdDate(dt) {
  if (!dt) return "";
  if (dt instanceof Date) {
    if (Number.isNaN(dt.getTime())) return "";
    /* Lokalni slozky, ne UTC: toISOString posune datum o den zpet v casovych
       pasmech pred UTC (SPD due date review medium). */
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return String(yyyy) + mm + dd;
  }
  const s = String(dt).trim();
  if (/^\d{8}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10).replace(/-/g, "");
  return "";
}

export function buildSpdString({ acc, amount, currency = "CZK", vs, msg, dt } = {}) {
  const iban = normalizeIban(acc);
  if (!validateIban(iban)) {
    throw new Error("Enter a valid IBAN account number.");
  }

  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw new Error("Payment amount must be greater than 0.");
  }

  const cc = String(currency || "CZK")
    .trim()
    .toUpperCase();
  if (!/^[A-Z]{3}$/.test(cc)) {
    throw new Error("Currency must be a 3-letter ISO code.");
  }

  const parts = [
    "SPD*1.0",
    "ACC:" + iban,
    "AM:" + numAmount.toFixed(2),
    "CC:" + cc,
  ];

  const cleanVs = String(vs || "")
    .replace(/\D/g, "")
    .slice(0, 10);
  if (cleanVs) parts.push("X-VS:" + cleanVs);

  const cleanMsg = stripDiacriticsAndStars(msg).slice(0, 60);
  if (cleanMsg) parts.push("MSG:" + cleanMsg);

  const cleanDt = formatSpdDate(dt);
  if (cleanDt) parts.push("DT:" + cleanDt);

  return parts.join("*");
}

/* --- ISO/IEC 18004 QR encoder (ECC Level M, verze 1 az 12) --- */

const VERSIONS_M = [
  null,
  { v: 1, total: 26, data: 16, ec: 10, g1: [1, 16], g2: [0, 0], align: [], rem: 0 },
  { v: 2, total: 44, data: 28, ec: 16, g1: [1, 28], g2: [0, 0], align: [6, 18], rem: 7 },
  { v: 3, total: 70, data: 44, ec: 26, g1: [1, 44], g2: [0, 0], align: [6, 22], rem: 7 },
  { v: 4, total: 100, data: 64, ec: 18, g1: [2, 32], g2: [0, 0], align: [6, 26], rem: 7 },
  { v: 5, total: 134, data: 86, ec: 24, g1: [2, 43], g2: [0, 0], align: [6, 30], rem: 7 },
  { v: 6, total: 172, data: 108, ec: 16, g1: [4, 27], g2: [0, 0], align: [6, 34], rem: 7 },
  { v: 7, total: 196, data: 124, ec: 18, g1: [4, 31], g2: [0, 0], align: [6, 22, 38], rem: 0 },
  { v: 8, total: 242, data: 154, ec: 22, g1: [2, 38], g2: [2, 39], align: [6, 24, 42], rem: 0 },
  { v: 9, total: 292, data: 182, ec: 22, g1: [3, 36], g2: [2, 37], align: [6, 26, 46], rem: 0 },
  { v: 10, total: 346, data: 216, ec: 26, g1: [4, 43], g2: [1, 44], align: [6, 28, 50], rem: 0 },
  { v: 11, total: 404, data: 254, ec: 30, g1: [1, 50], g2: [4, 51], align: [6, 30, 54], rem: 0 },
  { v: 12, total: 466, data: 290, ec: 22, g1: [6, 36], g2: [2, 37], align: [6, 32, 58], rem: 0 },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecCount) {
  const gen = rsGenerator(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    for (let j = 0; j < ecCount - 1; j += 1) {
      res[j] = res[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    res[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return res;
}

function utf8Bytes(text) {
  return new TextEncoder().encode(String(text || ""));
}

function selectVersion(byteLen) {
  for (let v = 1; v < VERSIONS_M.length; v += 1) {
    const spec = VERSIONS_M[v];
    const countBits = v >= 10 ? 16 : 8;
    const totalBits = 4 + countBits + byteLen * 8;
    if (totalBits <= spec.data * 8) return spec;
  }
  throw new Error("QR payload exceeds supported length.");
}

function encodeDataCodewords(bytes, spec) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, spec.v >= 10 ? 16 : 8);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }

  const maxBits = spec.data * 8;
  const terminator = Math.min(4, maxBits - bits.length);
  pushBits(0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }

  let padToggle = true;
  while (codewords.length < spec.data) {
    codewords.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }
  return codewords;
}

function interleaveBlocks(codewords, spec) {
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;

  const pushGroup = (count, len) => {
    for (let i = 0; i < count; i += 1) {
      const slice = codewords.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ec));
    }
  };

  pushGroup(spec.g1[0], spec.g1[1]);
  pushGroup(spec.g2[0], spec.g2[1]);

  const finalBits = [];
  const pushByte = (b) => {
    for (let i = 7; i >= 0; i -= 1) finalBits.push((b >>> i) & 1);
  };

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let col = 0; col < maxDataLen; col += 1) {
    for (const block of dataBlocks) {
      if (col < block.length) pushByte(block[col]);
    }
  }
  for (let col = 0; col < spec.ec; col += 1) {
    for (const block of ecBlocks) {
      pushByte(block[col]);
    }
  }
  for (let i = 0; i < spec.rem; i += 1) finalBits.push(0);
  return finalBits;
}

function createMatrix(size) {
  return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
}

function placeFinder(modules, isFunc, row, col) {
  const size = modules.length;
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const dark =
        dr >= 0 &&
        dr <= 6 &&
        dc >= 0 &&
        dc <= 6 &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }
  }
}

function placeAlignment(modules, isFunc, centers) {
  if (centers.length === 0) return;
  const last = centers.length - 1;
  for (let i = 0; i <= last; i += 1) {
    for (let j = 0; j <= last; j += 1) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      const cr = centers[i];
      const cc = centers[j];
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          modules[cr + dr][cc + dc] = dark ? 1 : 0;
          isFunc[cr + dr][cc + dc] = 1;
        }
      }
    }
  }
}

function formatBits(maskIdx) {
  const data = (0b00 << 3) | maskIdx; // ECC Level M = 00
  let rem = data << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i;
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(v) {
  let rem = v << 12;
  for (let i = 5; i >= 0; i -= 1) {
    if ((rem >>> (i + 12)) & 1) rem ^= 0x1f25 << i;
  }
  return (v << 12) | rem;
}

function applyFormatAndVersion(modules, isFunc, v, maskIdx) {
  const size = modules.length;
  const fmt = formatBits(maskIdx);
  for (let i = 0; i <= 5; i += 1) {
    modules[8][i] = (fmt >>> i) & 1;
    isFunc[8][i] = 1;
  }
  modules[8][7] = (fmt >>> 6) & 1;
  modules[8][8] = (fmt >>> 7) & 1;
  modules[7][8] = (fmt >>> 8) & 1;
  isFunc[8][7] = isFunc[8][8] = isFunc[7][8] = 1;
  for (let i = 9; i < 15; i += 1) {
    modules[14 - i][8] = (fmt >>> i) & 1;
    isFunc[14 - i][8] = 1;
  }

  for (let i = 0; i < 8; i += 1) {
    modules[8][size - 1 - i] = (fmt >>> i) & 1;
    isFunc[8][size - 1 - i] = 1;
  }
  for (let i = 8; i < 15; i += 1) {
    modules[size - 15 + i][8] = (fmt >>> i) & 1;
    isFunc[size - 15 + i][8] = 1;
  }
  modules[size - 8][8] = 1;
  isFunc[size - 8][8] = 1;

  if (v >= 7) {
    const vb = versionBits(v);
    for (let i = 0; i < 18; i += 1) {
      const bit = (vb >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      modules[a][b] = bit;
      modules[b][a] = bit;
      isFunc[a][b] = 1;
      isFunc[b][a] = 1;
    }
  }
}

function maskBit(maskIdx, r, c) {
  switch (maskIdx) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

/* Vnitrne i exportovane pro testy pravidla 3 - mask selection se ridi timto
   skore, takze jeho vypocet musi byt overitelny izolovane. */
export function penaltyScore(modules) {
  const n = modules.length;
  let score = 0;

  const linePenalty = (isRow) => {
    for (let i = 0; i < n; i += 1) {
      let runColor = -1;
      let runLen = 0;
      for (let j = 0; j < n; j += 1) {
        const val = isRow ? modules[i][j] : modules[j][i];
        if (val === runColor) {
          runLen += 1;
        } else {
          if (runLen >= 5) score += 3 + (runLen - 5);
          runColor = val;
          runLen = 1;
        }
      }
      if (runLen >= 5) score += 3 + (runLen - 5);
    }
  };
  linePenalty(true);
  linePenalty(false);

  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  /* Pravidlo 3 (ISO/IEC 18004, N3 = 40): vzor 1011101 s alespon 4 svetlymi
     moduly pred nim nebo za nim. Ctveri moduly mimo matici se pocitaji jako
     svetle - odpovida quiet zone, kterou vzdy renderujeme (review domain). */
  const finderLikePenalty = (isRow) => {
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j + 7 <= n; j += 1) {
        const val = (k) => (isRow ? modules[i][k] : modules[k][i]);
        /* 1011101 = cerny, bily, cerny, cerny, cerny, bily, cerny */
        if (
          val(j) === 1 && val(j + 1) === 0 && val(j + 2) === 1 && val(j + 3) === 1 &&
          val(j + 4) === 1 && val(j + 5) === 0 && val(j + 6) === 1
        ) {
          let lightBefore = 0;
          for (let k = j - 1; k >= 0 && val(k) === 0; k -= 1) lightBefore += 1;
          let lightAfter = 0;
          for (let k = j + 7; k < n && val(k) === 0; k += 1) lightAfter += 1;
          /* Pozice mimo matici jsou svetla quiet zone - zplna 4+ moduly,
             takze u hrany je zaruzeno min. 4 - zasah_do_matice. */
          const edgeBefore = lightBefore + (lightBefore === j ? 4 - Math.min(4, j) : 0);
          const afterReach = n - (j + 7);
          const edgeAfter = lightAfter + (lightAfter === afterReach ? 4 - Math.min(4, afterReach) : 0);
          if (edgeBefore >= 4 || edgeAfter >= 4) score += 40;
        }
      }
    }
  };
  finderLikePenalty(true);
  finderLikePenalty(false);

  let darkCount = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (modules[r][c]) darkCount += 1;
    }
  }
  const percent = (darkCount * 100) / (n * n);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

export function generateQrMatrix(text) {
  const bytes = utf8Bytes(text);
  const spec = selectVersion(bytes.length);
  const codewords = encodeDataCodewords(bytes, spec);
  const bits = interleaveBlocks(codewords, spec);

  const size = 17 + 4 * spec.v;
  const base = createMatrix(size);
  const isFunc = createMatrix(size);
  for (let r = 0; r < size; r += 1) isFunc[r].fill(0);

  placeFinder(base, isFunc, 0, 0);
  placeFinder(base, isFunc, 0, size - 7);
  placeFinder(base, isFunc, size - 7, 0);
  placeAlignment(base, isFunc, spec.align);

  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0;
    if (!isFunc[6][i]) {
      base[6][i] = bit;
      isFunc[6][i] = 1;
    }
    if (!isFunc[i][6]) {
      base[i][6] = bit;
      isFunc[i][6] = 1;
    }
  }

  applyFormatAndVersion(base, isFunc, spec.v, 0);

  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const col = right - j;
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? size - 1 - vert : vert;
        if (!isFunc[row][col] && bitIdx < bits.length) {
          base[row][col] = bits[bitIdx];
          bitIdx += 1;
        }
      }
    }
  }

  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix = null;

  for (let m = 0; m < 8; m += 1) {
    const candidate = base.map((row) => Int8Array.from(row));
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunc[r][c] && maskBit(m, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    applyFormatAndVersion(candidate, createMatrix(size), spec.v, m);
    const s = penaltyScore(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestMask = m;
      bestMatrix = candidate;
    }
  }

  applyFormatAndVersion(bestMatrix, createMatrix(size), spec.v, bestMask);
  return bestMatrix.map((row) => Array.from(row));
}

export function qrMatrixToSvgPath(matrix, quietZone = 4) {
  const rows = Array.isArray(matrix) ? matrix : [];
  const n = rows.length;
  const fullSize = n + quietZone * 2;
  const parts = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (rows[r][c]) {
        parts.push("M" + (c + quietZone) + "," + (r + quietZone) + "h1v1h-1z");
      }
    }
  }
  return {
    size: fullSize,
    viewBox: "0 0 " + fullSize + " " + fullSize,
    path: parts.join(""),
  };
}
