/* D2026 - sdilena hladka interpolace SVG cest. Monotonni kubicka interpolace
   (Fritsch-Carlson) nikdy nepreceni mezi body - zadne falesne spike.
   Cisty modul bez vedlejsich ucinku, vstup se nemeni. */

/* Vstup: pole bodu [[x, y], ...] s rostoucim x. Vystup: SVG path string.
   Pro mene nez tri body vrati lomenou caru - interpolace nema co hladit. */
export function hladkaCesta(body) {
  if (!Array.isArray(body) || body.length === 0) return "";
  if (body.length < 3) {
    return "M " + body.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" L ");
  }
  const n = body.length;
  const dx = [];
  const dy = [];
  const sklon = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(body[i + 1][0] - body[i][0]);
    dy.push(body[i + 1][1] - body[i][1]);
    sklon.push(dx[i] === 0 ? 0 : dy[i] / dx[i]);
  }
  const tecny = [sklon[0]];
  for (let i = 1; i < n - 1; i++) {
    if (sklon[i - 1] * sklon[i] <= 0) {
      tecny.push(0);
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      const denom = sklon[i - 1] === 0 && sklon[i] === 0 ? 1 : w1 / sklon[i - 1] + w2 / sklon[i];
      tecny.push(denom === 0 ? 0 : (w1 + w2) / denom);
    }
  }
  tecny.push(sklon[n - 2]);

  let d = `M ${body[0][0].toFixed(2)},${body[0][1].toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const x0 = body[i][0];
    const y0 = body[i][1];
    const x1 = body[i + 1][0];
    const y1 = body[i + 1][1];
    const t0 = tecny[i];
    const t1 = tecny[i + 1];
    const seg = dx[i] / 3;
    d += ` C ${(x0 + seg).toFixed(2)},${(y0 + t0 * seg).toFixed(2)} ${(x1 - seg).toFixed(2)},${(y1 - t1 * seg).toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`;
  }
  return d;
}
