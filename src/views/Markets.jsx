/* D88 - trzni obrazovka: globalni statistiky, vyhledavani, razeni a panely.
   UI anglicky, komentare cesky bez diakritiky. Zadne zakazane pomlcky ani CJK.
   Vsechna data pochazi z hooku, zadne hodnoty se ve view nevymysleji. */
import { useState } from "react";
import { useGlobal, useMarkets } from "../data/marketHooks";
import { sortMarkets, topMovers } from "../data/rank";
import Segmented from "../components/Segmented";
import GlobalStats from "../components/GlobalStats";
import MarketSearch from "../components/MarketSearch";
import MarketTable from "../components/MarketTable";
import Heatmap from "../components/Heatmap";
import ErrorState from "../components/ErrorState";

/* Volby panelu. Hodnoty jsou klicemi lokalniho stavu tab. */
const TABS = [
  { value: "all", label: "All" },
  { value: "gainers", label: "Gainers" },
  { value: "losers", label: "Losers" },
  { value: "heatmap", label: "Heatmap" },
];

/* Vse mimo pole je prazdny seznam, dal uz pracujeme jen s polem. */
function pole(markets) {
  return Array.isArray(markets) ? markets : [];
}

export default function Markets() {
  const { markets, loading, error, updatedAt, refresh } = useMarkets();
  const { global, loading: globalLoading } = useGlobal();

  const [sortKey, setSortKey] = useState("market_cap");
  const [sortDir, setSortDir] = useState("desc");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");

  const seznam = pole(markets);
  const serazene = sortMarkets(seznam, sortKey, sortDir);
  const { gainers, losers } = topMovers(seznam);

  /* Stejny klic prepne smer, novy klic zacne descentne. */
  function razeni(key) {
    if (key === sortKey) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  /* Vyber otevre detail mince pres hash, zadnou novou trasu nevymyslime. */
  function otevrit(id) {
    if (id == null) return;
    window.location.hash = "#coin/" + id;
  }

  /* Vysledek vyhledavani nese cely objekt, zajima nas jen jeho id. */
  function vybrat(market) {
    otevrit(market ? market.id : null);
  }

  const errorMessage =
    typeof error === "string"
      ? error
      : (error && error.message) || "Unable to load market data.";

  /* Data pro tabulku podle aktivniho panelu, heatmapa ma vlastni render. */
  const tabData = tab === "gainers" ? gainers : tab === "losers" ? losers : serazene;
  const obsah =
    !markets && error && !loading ? (
      <ErrorState
        title="Market data unavailable"
        message={errorMessage}
        onRetry={refresh}
      />
    ) : tab === "heatmap" ? (
      <Heatmap markets={seznam} loading={loading} />
    ) : (
      <MarketTable
        markets={tabData}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={razeni}
        onSelect={otevrit}
        loading={loading}
      />
    );

  return (
    <div className="markets-view">
      <section className="app-section" style={{ marginTop: 0 }} aria-label="Market overview">
        <GlobalStats global={global} loading={globalLoading} />
      </section>

      {/* Stale-indikace (produkcni QA 2026-11-30): pri vypadku CoinGecko
          fallback mlcky ukazoval cache bez poznamky. Ted uzivatel vidi,
          jak stara data jsou. */}
      {error && markets ? (
        <p className="app-kpi-hint" role="status">
          Live data unavailable - showing cached values{updatedAt ? ` from ${new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}.
        </p>
      ) : null}

      {/* Unslop: search stoji sam - obalova karta ho zuzovala a pridavala
          dvojity chrom (karta v karte). Samotny input nese hranici. */}
      <section className="app-section" aria-label="Search markets">
        <MarketSearch
          markets={seznam}
          query={query}
          onChange={setQuery}
          onSelect={vybrat}
        />
      </section>

      <section className="app-section" aria-label="Market panels">
        <div className="app-section-head">
          <Segmented
            label="Market panel"
            options={TABS}
            value={tab}
            onChange={setTab}
          />
        </div>
        {obsah}
      </section>
    </div>
  );
}
