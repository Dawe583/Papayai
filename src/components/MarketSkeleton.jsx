/* D87 - kostra trhu, dokud nejsou data. Jen Skeleton, zadna vymyslena hodnota.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import Skeleton from "./Skeleton";

/* Radky kostry kopiruji sloupce tabulky: mince, cena, 24h, graf. */
export default function MarketSkeleton({ rows = 8 }) {
  return (
    <div className="market-skeleton" aria-busy="true" aria-label="Loading market data">
      {Array.from({ length: rows }, (_, i) => (
        <div className="market-skeleton__row" key={i}>
          <Skeleton width={40} height={20} />
          <Skeleton width={90} height={12} />
          <Skeleton width={70} height={12} />
          <Skeleton width={90} height={16} />
        </div>
      ))}
    </div>
  );
}
