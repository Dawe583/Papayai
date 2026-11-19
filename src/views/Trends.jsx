/* D89 - Pohled trendu: sentiment, prave trendujici mince a kategorie trhu.
   UI anglicky, komentare cesky bez diakritiky. Zakazane pomlcky ani CJK se
   do souboru nedostanou. Vsechna data pochazi z datovych modulu, zadne
   hodnoty se ve view nevymysleji, prazdne stavy resi detske komponenty. */
import { useEffect, useState } from "react";
import { fetchFearGreed } from "../data/sentiment";
import { fetchTrending } from "../data/trending";
import { fetchCategories } from "../data/categories";
import FearGreedGauge from "../components/FearGreedGauge";
import TrendingList from "../components/TrendingList";
import CategoryGrid from "../components/CategoryGrid";

export default function Trends() {
  const [sentiment, setSentiment] = useState(null);
  const [trending, setTrending] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    /* Kazdy zdroj je nezavisly, selhani jednoho nevyprazdni ostatni.
       alive flag zabrani zapsani vysledku do uz odpojeneho stavu. */
    Promise.allSettled([fetchFearGreed(), fetchTrending(), fetchCategories()]).then(
      (vysledky) => {
        if (!alive) return;
        const [sentimentResult, trendingResult, categoriesResult] = vysledky;
        if (sentimentResult.status === "fulfilled") setSentiment(sentimentResult.value);
        if (trendingResult.status === "fulfilled") setTrending(trendingResult.value);
        if (categoriesResult.status === "fulfilled") setCategories(categoriesResult.value);
        setLoading(false);
      }
    );

    return () => {
      alive = false;
    };
  }, []);

  /* Vyber otevre detail mince pres hash, zadnou novou trasu nevymyslime. */
  function otevrit(item) {
    const id = item && item.id;
    if (id == null) return;
    window.location.hash = "#coin/" + id;
  }

  return (
    <div className="trends-view">
      <section className="app-section" aria-labelledby="sentiment-title">
        <div className="app-section-head">
          <h2 id="sentiment-title">Market sentiment</h2>
        </div>
        <FearGreedGauge sentiment={sentiment} loading={loading} />
      </section>

      <section className="app-section" aria-labelledby="trending-title">
        <div className="app-section-head">
          <h2 id="trending-title">Trending coins</h2>
        </div>
        <TrendingList items={trending} loading={loading} onSelect={otevrit} />
      </section>

      <section className="app-section" aria-labelledby="categories-title">
        <div className="app-section-head">
          <h2 id="categories-title">Top categories</h2>
        </div>
        <CategoryGrid categories={categories} loading={loading} />
      </section>
    </div>
  );
}
