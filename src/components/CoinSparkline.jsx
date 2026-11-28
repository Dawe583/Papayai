/* D88 - CoinSparkline: miniaturni krivka jako polyline bez vyplne. UI anglicky, komentare cesky. */

// Vychozi rozmery viewBoxu, volajici muze predat vlastni width a height.
const VYCHOZI_SIRKA = 100;
const VYCHOZI_VYSKA = 32;

// Okraj, aby tah linky nebyl u hrany viewBoxu odstrizen.
const OKRAJ = 2;

/* Z libovolneho podporovaneho vstupu vyteci pole konecnych cisel. */
function cisla(zdroj) {
  let pole;
  if (Array.isArray(zdroj)) {
    pole = zdroj;
  } else if (zdroj && Array.isArray(zdroj.prices)) {
    pole = zdroj.prices;
  } else if (zdroj && Array.isArray(zdroj.price)) {
    pole = zdroj.price;
  } else {
    return [];
  }

  // Dvojice [cas, cena] se zpracuje jako posledni prvek, ciste cislo zustane.
  return pole
    .map((bod) => (Array.isArray(bod) ? bod[bod.length - 1] : bod))
    .filter((v) => typeof v === "number" && Number.isFinite(v));
}

export default function CoinSparkline({
  coin,
  width = 100,
  height = 32,
  chart,
  data,
  prices,
  values,
}) {
  // Prvni platna sada vyhrava, zadne hodnoty se nedoplnuji.
  const kandidati = [coin && coin.sparkline_in_7d, values, prices, data, chart];
  let hodnoty = [];
  for (const kandidat of kandidati) {
    const n = cisla(kandidat);
    if (n.length > 0) {
      hodnoty = n;
      break;
    }
  }

  const w = Number(width);
  const h = Number(height);
  const sirka = Number.isFinite(w) && w > 0 ? w : VYCHOZI_SIRKA;
  const vyska = Number.isFinite(h) && h > 0 ? h : VYCHOZI_VYSKA;
  const viewBox = `0 0 ${sirka} ${vyska}`;

  // Bez dat zobrazim plochou vodorovnou linku, zadne vymyslene hodnoty.
  if (hodnoty.length === 0) {
    return (
      <svg
        className="coin-sparkline"
        viewBox={viewBox}
        width={sirka}
        height={vyska}
        role="img"
        aria-label="No chart data"
      >
        <line
          x1="0"
          y1={vyska / 2}
          x2={sirka}
          y2={vyska / 2}
          stroke="var(--surface-3)"
          strokeWidth="1"
        />
      </svg>
    );
  }

  const min = Math.min(...hodnoty);
  const max = Math.max(...hodnoty);
  const rozpeti = max - min;
  const uzitna = Math.max(vyska - 2 * OKRAJ, 0);

  // Vyssi hodnota = mensi y. Pri konstantnich datech linka uprostred.
  const yPro = (v) =>
    rozpeti === 0 ? vyska / 2 : OKRAJ + (1 - (v - min) / rozpeti) * uzitna;

  // Jeden bod natahnu na celou sirku, aby vznikla vodorovna linka.
  let body;
  if (hodnoty.length === 1) {
    const y = yPro(hodnoty[0]);
    body = [
      [0, y],
      [sirka, y],
    ];
  } else {
    body = hodnoty.map((v, i) => [
      (i / (hodnoty.length - 1)) * sirka,
      yPro(v),
    ]);
  }

  const points = body
    .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");

  return (
    <svg
      className="coin-sparkline"
      viewBox={viewBox}
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      role="img"
      aria-label="Price sparkline"
    >
      <polyline
        points={points}
        fill="none"
        stroke="var(--accent-cyan)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
