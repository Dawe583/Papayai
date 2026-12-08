/* Renderer uctenek do rasteru - thermal styl: monospace bitmap font,
   cara oddelovace, invertovane hlavicky, carovy kod, papir s noise texturou.
   Layouty se skladaji z typovych radku (ops), papir je vzdy rovny scan
   (zadna rotace - vision modely si poradi a harness testuje extrakci,
   ne odolnost vuci rotaci). */
import { encodePng } from './png.js';
import { glyph, GLYPH_HEIGHT, CHAR_ADVANCE } from './font.js';

/* Deterministicky PRNG - corpus musi byt reprodukovatelny napric stroji. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LINE_GAP = 2; // px mezi radky v meritku 1

function lineHeight(scale) {
  return (GLYPH_HEIGHT + LINE_GAP) * scale;
}

/* Spocita vysku jednoho opu v px (finalni meritko). */
function opHeight(op, scale) {
  switch (op.type) {
    case 'gap':
      return 6 * scale;
    case 'barcode':
      return 34 * scale;
    case 'inverted':
      return (GLYPH_HEIGHT + LINE_GAP + 4) * scale;
    default:
      return lineHeight(scale);
  }
}

export function renderReceipt(ops, options = {}) {
  const {
    widthChars = 40,
    scale = 3,
    bold = false,
    dotMatrix = false,
    noise = 0.6,
    tint = [252, 250, 244],
    marginX = 10,
    marginY = 8,
    seed = 42,
  } = options;

  const textWidth = widthChars * CHAR_ADVANCE * scale;
  const width = textWidth + 2 * marginX * scale;
  const bodyHeight = ops.reduce((h, op) => h + opHeight(op, scale), 0);
  const height = bodyHeight + 2 * marginY * scale;

  const pixels = new Uint8Array(width * height * 3);
  // papir
  for (let i = 0; i < width * height; i++) {
    pixels[i * 3] = tint[0];
    pixels[i * 3 + 1] = tint[1];
    pixels[i * 3 + 2] = tint[2];
  }

  function fillRect(x, y, w, h, r, g, b) {
    for (let yy = y; yy < y + h; yy++) {
      if (yy < 0 || yy >= height) continue;
      for (let xx = x; xx < x + w; xx++) {
        if (xx < 0 || xx >= width) continue;
        const idx = (yy * width + xx) * 3;
        pixels[idx] = r;
        pixels[idx + 1] = g;
        pixels[idx + 2] = b;
      }
    }
  }

  /* Jeden pixel fontu. Dot-matrix rezim kresli mensi tecku s mezerou -
     imitace jehlickoveho/thermal rasteru. */
  function ink(x, y, inverse) {
    const dot = dotMatrix ? Math.max(1, scale - 1) : scale;
    const offset = dotMatrix ? Math.floor((scale - dot) / 2) : 0;
    const shade = inverse ? tint : [25, 25, 25];
    fillRect(x + offset, y + offset, dot, dot, shade[0], shade[1], shade[2]);
    if (bold) {
      fillRect(x + 1 + offset, y + offset, dot, dot, shade[0], shade[1], shade[2]);
    }
  }

  function drawText(text, xStart, yStart, inverse = false) {
    for (let ci = 0; ci < text.length; ci++) {
      const rows = glyph(text[ci]);
      const x0 = xStart + ci * CHAR_ADVANCE * scale;
      for (let gy = 0; gy < GLYPH_HEIGHT; gy++) {
        const row = rows[gy];
        for (let gx = 0; gx < 5; gx++) {
          if (row[gx] === '#') {
            ink(x0 + gx * scale, yStart + gy * scale, inverse);
          }
        }
      }
    }
  }

  const textX = marginX * scale;
  let y = marginY * scale;

  for (const op of ops) {
    const h = opHeight(op, scale);
    switch (op.type) {
      case 'gap':
        break;
      case 'left':
        drawText(op.text, textX, y);
        break;
      case 'center': {
        const w = op.text.length * CHAR_ADVANCE * scale;
        drawText(op.text, textX + Math.max(0, Math.floor((textWidth - w) / 2)), y);
        break;
      }
      case 'right': {
        const w = op.text.length * CHAR_ADVANCE * scale;
        drawText(op.text, textX + Math.max(0, textWidth - w), y);
        break;
      }
      case 'cols': {
        drawText(op.left, textX, y);
        const rw = op.right.length * CHAR_ADVANCE * scale;
        drawText(op.right, textX + Math.max(0, textWidth - rw), y);
        break;
      }
      case 'rule': {
        const ch = op.ch || '-';
        const count = widthChars;
        drawText(ch.repeat(count), textX, y);
        break;
      }
      case 'inverted': {
        fillRect(textX - 2 * scale, y, textWidth + 4 * scale, h - LINE_GAP * scale + 2 * scale, 25, 25, 25);
        const w = op.text.length * CHAR_ADVANCE * scale;
        drawText(op.text, textX + Math.max(0, Math.floor((textWidth - w) / 2)), y + 2 * scale, true);
        break;
      }
      case 'barcode': {
        const rng = mulberry32(seed + (op.seed || 0));
        let bx = textX + 4 * scale;
        const maxX = textX + textWidth - 4 * scale;
        const barH = 26 * scale;
        const top = y + 2 * scale;
        while (bx < maxX) {
          const bw = (1 + Math.floor(rng() * 3)) * scale;
          const gapW = (1 + Math.floor(rng() * 2)) * scale;
          if (rng() > 0.25) {
            fillRect(bx, top, bw, barH, 25, 25, 25);
          }
          bx += bw + gapW;
        }
        break;
      }
      default:
        throw new Error('unknown op: ' + op.type);
    }
    y += h;
  }

  /* Papir noise: jemne zno + par tmavsich skvrnek, deterministicke.
     Text zustava dominantne cerny - noise jen zrealistnuje scan. */
  const rng = mulberry32(seed);
  const amp = Math.round(10 * noise);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 3;
    const jitter = Math.round((rng() - 0.5) * 2 * amp);
    for (let c = 0; c < 3; c++) {
      const v = pixels[idx + c] + jitter;
      pixels[idx + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    if (rng() < 0.0015 * noise) {
      const dark = 30 + Math.floor(rng() * 60);
      for (let c = 0; c < 3; c++) {
        const v = pixels[idx + c] - dark;
        pixels[idx + c] = v < 0 ? 0 : v;
      }
    }
  }

  return encodePng({ width, height, pixels });
}

/* Cesky format cisla: 1234.5 -> "1 234,50". */
export function fmtCzk(n) {
  const negative = n < 0;
  const abs = Math.abs(n);
  const fixed = abs.toFixed(2);
  const [intPart, dec] = fixed.split('.');
  let grouped = '';
  for (let i = 0; i < intPart.length; i++) {
    const posFromEnd = intPart.length - i;
    grouped += intPart[i];
    if (posFromEnd > 1 && posFromEnd % 3 === 1) grouped += ' ';
  }
  return (negative ? '-' : '') + grouped + ',' + dec;
}
