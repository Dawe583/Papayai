/* D88 - tepelna mapa trhu jako vazeny treemap: velikost bunky odpovida
   market capu, barva denni zmene. Vykresli jen radky z buildHeatmap, zadne
   vymyslene hodnoty. UI anglicky, komentare cesky. Vsechny znaky jsou ASCII,
   zakazane pomlcky U+2010 az U+2015 a U+2212 se sem nedostanou. */
import { buildHeatmap } from "../data/heatmap";
import { formatPercent } from "../data/format";

/* Cela jmena nejsou soucasti radku z buildHeatmap. Dohledam je z puvodnich
   trhu podle id. Bez jmena pouziji alespon symbol, nic nevymyslim. */
function jmena(markets) {
  const mapa = new Map();
  const pole = Array.isArray(markets) ? markets : [];
  for (const market of pole) {
    if (!market || typeof market !== "object") continue;
    const id = market.id ?? market.coinId;
    if (id == null) continue;
    if (typeof market.name === "string" && market.name) {
      mapa.set(id, market.name);
    }
  }
  return mapa;
}

/* Vahy bunky z market capu: odmocnina tlumi extrémy, jinak by BTC vyplnilo
   pul plochy a zbytek byly pixely. Bez capu valime na prumernou vahu. */
function vahy(rows) {
  const sCapem = rows.filter((r) => r.cap !== null && r.cap > 0);
  if (sCapem.length === 0) return rows.map(() => 1);
  const odmocniny = sCapem.map((r) => Math.sqrt(r.cap));
  const prumer = odmocniny.reduce((a, b) => a + b, 0) / odmocniny.length;
  return rows.map((r) =>
    r.cap !== null && r.cap > 0 ? Math.sqrt(r.cap) : prumer * 0.4
  );
}

/* Rozlozeni do radku mrizky: greedy baleni podle vah tak, aby kazdy radek
   mel zhruba stejnou celkovou vahu. Vrati pole poli indexu. */
function radkyLayout(rows, vahyPole, cilovyPocetRadku) {
  const total = vahyPole.reduce((a, b) => a + b, 0);
  const vahaRadku = total / cilovyPocetRadku;
  const radky = [];
  let aktualni = [];
  let sum = 0;
  rows.forEach((unusedRow, i) => {
    aktualni.push(i);
    sum += vahyPole[i];
    if (sum >= vahaRadku && aktualni.length > 0) {
      radky.push(aktualni);
      aktualni = [];
      sum = 0;
    }
  });
  if (aktualni.length > 0) radky.push(aktualni);
  return radky;
}

export default function Heatmap({ markets, loading }) {
  /* Nacitani je samostatny stav, zadne casticove ci falesne bunky. */
  if (loading) {
    return (
      <div className="heatmap-grid" role="status" aria-label="Loading heatmap">
        <span className="heatmap-loading">Loading heatmap...</span>
      </div>
    );
  }

  const { rows } = buildHeatmap(markets);

  /* Bez radku neni co zobrazit, zadna vymyslena data. */
  if (rows.length === 0) {
    return (
      <div className="heatmap-grid" role="status">
        <span className="heatmap-loading">No heatmap data.</span>
      </div>
    );
  }

  const mapaJmen = jmena(markets);
  const vahyPole = vahy(rows);

  /* Pocet radku odhad od poctu aktiv - hranaty pomer plochy drzi bunky
     priblizne ctvercove. */
  const pocetRadku = Math.max(2, Math.round(Math.sqrt(rows.length * 0.55)));
  const radky = radkyLayout(rows, vahyPole, pocetRadku);

  /* Souhrn pro ctecky: pocet aktiv, rust a pokles, nejlepsi a nejhorsi. */
  const seZmenou = rows.filter(
    (r) => r.change !== null && r.change !== undefined && Number.isFinite(Number(r.change))
  );
  const rust = seZmenou.filter((r) => Number(r.change) > 0).length;
  const pokles = seZmenou.filter((r) => Number(r.change) < 0).length;
  const nejlepsi = seZmenou.reduce(
    (a, b) => (Number(b.change) > Number(a.change) ? b : a),
    seZmenou[0]
  );
  const nejhorsi = seZmenou.reduce(
    (a, b) => (Number(b.change) < Number(a.change) ? b : a),
    seZmenou[0]
  );
  const jmeno = (r) => mapaJmen.get(r.coinId) || r.symbol || "Unknown";
  const souhrn =
    "Market heatmap: " +
    rows.length +
    " assets, " +
    rust +
    " up, " +
    pokles +
    " down" +
    (nejlepsi ? ", best " + jmeno(nejlepsi) + " " + formatPercent(nejlepsi.change) : "") +
    (nejhorsi ? ", worst " + jmeno(nejhorsi) + " " + formatPercent(nejhorsi.change) : "") +
    ".";

  return (
    <>
    <div className="heatmap-treemap" role="list" aria-label="Market heatmap">
      {radky.map((radek, ri) => {
        const sumaRadku = radek.reduce((a, i) => a + vahyPole[i], 0);
        return (
          <div className="heatmap-row" key={`row-${ri}`} role="presentation">
            {radek.map((i) => {
              const row = rows[i];
              const jmeno = mapaJmen.get(row.coinId) || row.symbol || "Unknown";
              /* Sirka bunky uvnitr radku podle jeji vahy. */
              const podil = sumaRadku > 0 ? (vahyPole[i] / sumaRadku) * 100 : 100 / radek.length;
              /* Velikost bunky ridi detail obsahu - male bunky jen symbol. */
              const maloMista = podil < 7;
              return (
                <div
                  className={"heatmap-cell " + row.cellClass}
                  role="listitem"
                  key={row.coinId ?? row.symbol ?? i}
                  title={
                    row.change == null
                      ? `${jmeno} - no 24h change recorded`
                      : `${jmeno} - ${formatPercent(row.change)} in 24h`
                  }
                  style={{ flex: `0 1 ${podil}%` }}
                >
                  <span className={"heatmap-symbol" + (maloMista ? " heatmap-symbol--tiny" : "")}>
                    {row.symbol}
                  </span>
                  {!maloMista ? (
                    <span className="heatmap-change">{formatPercent(row.change)}</span>
                  ) : null}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
    <p className="sr-only">{souhrn}</p>
    <table className="sr-only">
      <caption>Market heatmap data</caption>
      <thead>
        <tr><th scope="col">Asset</th><th scope="col">24h change</th></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.coinId ?? r.symbol ?? i}>
            <th scope="row">{jmeno(r)}</th>
            <td>{formatPercent(r.change)}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </>
  );
}
