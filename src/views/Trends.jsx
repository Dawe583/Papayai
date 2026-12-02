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
  /* Review low: selhany fetch koncil tise v prazdnych stavech bez moznosti
     opakovat. Problem se hlasi a retry znovu spusti cely dotaz pres citac
     pokusu - stejny vzor jako ratesAttempt v Dashboardu. */
  const [problem, setProblem] = useState(false);
  const [attempt, setAttempt] = useState(0);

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
        setProblem(vysledky.some((vysledek) => vysledek.status === "rejected"));
        /* Loading musi skoncit bez ohledu na vysledek - jinak sentiment gauge a
           trending list zustanou navzdy ve stavu Loading i pri uspesnych datech. */
        setLoading(false);
      }
    );

    return () => {
      alive = false;
    };
  }, [attempt]);

  /* Vyber otevre detail mince pres hash, zadnou novou trasu nevymyslime. */
  function otevrit(item) {
    const id = item && item.id;
    if (id == null) return;
    window.location.hash = "#coin/" + id;
  }
  function zkusitZnovu() {
    setProblem(false);
    setLoading(true);
    setAttempt((n) => n + 1);
  }

  return (
    <div className="trends-view">
      {problem ? (
        <div className="crypto-card" role="alert">
          <div className="crypto-card__item" style={{ gridColumn: "1 / -1" }}>
            <span className="crypto-card__change">Some market data failed to load</span>
            <button type="button" className="app-nav-btn" onClick={zkusitZnovu}>
              Retry
            </button>
          </div>
        </div>
      ) : null}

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
