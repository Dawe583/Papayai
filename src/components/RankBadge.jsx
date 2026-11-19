/* D88 - odznak poradi. Text poradi pocita sdileny modul rank, tato cast jen
   vykresli span. Chybejici hodnota neni nula, ale informace "neni zaznamenano".
   UI anglicky, komentare cesky bez diakritiky. Pomlcky jsou vzdy ASCII (U+002D),
   zakazane U+2010 az U+2015 a U+2212 se do souboru nedostanou. */
import { rankLabel } from "../data/rank";

/* Top tri dostanou modifikator vazany na akcentovy token design systemu. */
const TOP = [1, 2, 3];

export default function RankBadge({ rank }) {
  const n = Number(rank);
  const isTop = TOP.indexOf(n) !== -1;
  const label = rank === null || rank === undefined ? "Not recorded" : rankLabel(rank);
  const cls = isTop ? "rank-badge rank-badge--accent" : "rank-badge";
  return <span className={cls}>{label}</span>;
}
