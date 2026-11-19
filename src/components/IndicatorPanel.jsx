/* D89 - panel technickych indikatoru z pole cen. Pouciva jen ciste funkce
   z data/indicators. Zadna data se nevymysli, vstup se nikdy nemeni.
   UI anglicky, komentare cesky, vsechny znaky ASCII (bez zakazanych pomlcek
   a bez CJK). */

import { sma, ema, rsi, latest } from "../data/indicators";
import { formatPrice } from "../data/format";
import StatTile from "./StatTile";

/* Perioda je pevna, panel ji podle vstupu nemeni. */
const PERIOD = 14;

/* Rozvrzeni je inline, aby panel nezavisel na externich CSS souborech. */
const PANEL_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--s2)",
  alignItems: "stretch",
};

/* RSI pasmo podle klasickych hranic 30 a 70. Bez hodnoty zadny popisek. */
function rsiBand(value) {
  if (value == null) return "";
  if (value <= 30) return "Oversold";
  if (value >= 70) return "Overbought";
  return "Neutral";
}

/* RSI jako cislo s jednim desetinnym mistem. Chyba neni nula, ale "Not recorded". */
function rsiText(value) {
  if (value == null) return "Not recorded";
  return value.toFixed(1);
}

export default function IndicatorPanel({ prices }) {
  const smaValue = latest(prices, sma, PERIOD);
  const emaValue = latest(prices, ema, PERIOD);
  const rsiValue = latest(prices, rsi, PERIOD);

  return (
    <div className="indicator-panel" style={PANEL_STYLE} role="group" aria-label="Technical indicators">
      <StatTile label="SMA 14" value={formatPrice(smaValue)} />
      <StatTile label="EMA 14" value={formatPrice(emaValue)} />
      <StatTile label="RSI 14" value={rsiText(rsiValue)} hint={rsiBand(rsiValue)} />
    </div>
  );
}
