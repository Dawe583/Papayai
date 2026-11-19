/* D89 - samoovereni cistych datovych helperu. Zadny import store ani view,
   zadny sitovy pozadavek a zadne vedlejsi ucinky mimo navratovou hodnotu.
   Funkce se nespousti pri importu, exports je jen runSelfTests. Testovaci
   vstupy jsou trivialni ciselne rady a minimalni objekty, zadna vymyslena
   business data. Komentare cesky bez diakritiky, vystupni popisky anglicky.
   Vsechny znaky jsou ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212
   se do souboru nedostanou. */

import { sma, ema, rsi, latest } from "./indicators.js";
import { trendLine, project, trendLabel } from "./regression.js";
import { screenMarkets, activeFilterCount } from "./screener.js";
import { portfolioStats, removeHolding } from "./portfolio.js";
import { checkAlerts, summarizeAlerts, validateAlert } from "./alerts.js";
import { returns, stddev, annualizedVol, volatilityLabel } from "./volatility.js";
import { priceValues } from "./priceArray.js";
import { sentimentLabel } from "./sentiment.js";

const EPS = 1e-9;

/* Srovnani desetinnych vysledku s malou toleranci. */
function close(a, b) {
  return typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= EPS;
}

export function runSelfTests() {
  const results = [];
  let passed = 0;
  let failed = 0;

  /* Zaznam jednoho testu. Predpoklada pravdivy boolean, vse ostatni je fail. */
  function record(name, ok) {
    const entry = { name, passed: ok === true };
    results.push(entry);
    if (ok === true) passed += 1;
    else failed += 1;
  }

  /* Indikatory: znama monotonna rada a chybejici vstup. */
  const rising = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  record("sma last value", close(latest([1, 2, 3, 4, 5], sma, 3), 4));
  record("ema last value", close(latest([1, 2, 3, 4, 5], ema, 3), 4));
  record("rsi rising series", close(latest(rising, rsi, 14), 100));
  record("sma empty input", Array.isArray(sma([], 3)) && sma([], 3).length === 0);

  /* Regrese: presne linearni rada ma sklon 1, prusecik 1 a urcenost 1. */
  const line = trendLine([1, 2, 3, 4, 5]);
  record("trend slope", line !== null && close(line.slope, 1));
  record("trend intercept", line !== null && close(line.intercept, 1));
  record("trend r2", line !== null && close(line.r2, 1));
  const projected = project([1, 2, 3, 4, 5], 2);
  record("project values", projected.length === 2 && close(projected[0], 6) && close(projected[1], 7));
  record("trend label up", trendLabel(1, 100) === "Uptrend");
  record("trend label flat", trendLabel(0, 100) === "Flat");

  /* Screener: minimalni market records a aktivni prahy. */
  const markets = [
    { market_cap: 100, total_volume: 10, price_change_percentage_24h: 5 },
    { market_cap: 50, total_volume: 5, price_change_percentage_24h: -2 },
  ];
  record("screen minCap", screenMarkets(markets, { minCap: 80 }).length === 1);
  record("screen onlyPositive", screenMarkets(markets, { onlyPositive: true }).length === 1);
  record("screen no filters", screenMarkets(markets).length === 2);
  record("active filter count", activeFilterCount({ minCap: 80, onlyPositive: true }) === 2);

  /* Portfolio: cista statika bez localStorage. */
  const holdings = [{ coinId: "a", amount: 2, priceBuy: 10 }];
  const prices = [{ id: "a", current_price: 15 }];
  const stats = portfolioStats(holdings, prices);
  record("portfolio cost", close(stats.totalCost, 20));
  record("portfolio value", close(stats.totalValue, 30));
  record("portfolio pnl", close(stats.totalPnl, 10));
  record("portfolio pnl pct", close(stats.pnlPct, 50));
  const two = [{ id: "x" }, { id: "y" }];
  record("remove holding", removeHolding(two, "x").length === 1 && removeHolding(two, "x")[0].id === "y");

  /* Alerty: validace, prehled a spusteni na zaklade poctu. */
  const valid = validateAlert({ coinId: "a", target: 100, direction: "above" });
  record("validate alert ok", valid.ok === true && valid.error === "");
  record("validate alert bad target", validateAlert({ coinId: "a", target: 0, direction: "above" }).ok === false);
  const summary = summarizeAlerts([{ triggered: true }, { triggered: false }, {}]);
  record("alert summary", summary.active === 2 && summary.triggered === 1);
  const fired = checkAlerts(
    [
      { coinId: "a", target: 100, direction: "above" },
      { coinId: "a", target: 200, direction: "above" },
    ],
    { a: 150 }
  );
  record("alert trigger counts", fired.triggered.length === 1 && fired.active.length === 1);

  /* Volatilita: vynosy, odchylka a popisky pasem. */
  const rets = returns([100, 110, 99]);
  record("returns first null", rets[0] === null);
  record("returns up", close(rets[1], 0.1));
  record("returns down", close(rets[2], -0.1));
  record("stddev", close(stddev([100, 110, 99]), 0.1));
  const vol = annualizedVol([100, 110, 99]);
  record("annualized vol positive", typeof vol === "number" && vol > 0);
  record("annualized vol short series null", annualizedVol([100, 100]) === null);
  record("vol label low", volatilityLabel(20) === "Low");
  record("vol label moderate", volatilityLabel(45) === "Moderate");
  record("vol label high", volatilityLabel(80) === "High");
  record("vol label extreme", volatilityLabel(120) === "Extreme");
  record("vol label null", volatilityLabel(null) === null);

  /* D92 - normalizace cenoveho radu. Cisty helper, zadny sitovy pozadavek.
     Par [cas, cena] se rozbali na plocha cisla, obal { prices: ... } stejne.
     Vstup se nikdy nemeni. coinlore a categories nemaji exportovanou cistou
     normalizacni funkci (je uvnitr async funkce), proto se preskakuji. */
  const pairValues = priceValues([[1000, 1.5], [2000, 2.5], [3000, 3.5]]);
  record("priceValues pairs", pairValues.length === 3 && close(pairValues[0], 1.5) && close(pairValues[1], 2.5) && close(pairValues[2], 3.5));
  const wrappedValues = priceValues({ prices: [[1000, 4], [2000, 5]] });
  record("priceValues wrapped", wrappedValues.length === 2 && close(wrappedValues[0], 4) && close(wrappedValues[1], 5));
  const changeInput = [[1000, 1.5], [2000, 2.5]];
  const inputSnapshot = JSON.stringify(changeInput);
  priceValues(changeInput);
  record("priceValues no input mutation", JSON.stringify(changeInput) === inputSnapshot);

  /* Sentiment: hranice pasem 24/25, 44/45, 54/55 a 74/75. */
  record("sentiment 24 extreme fear", sentimentLabel(24) === "Extreme fear");
  record("sentiment 25 fear", sentimentLabel(25) === "Fear");
  record("sentiment 44 fear", sentimentLabel(44) === "Fear");
  record("sentiment 45 neutral", sentimentLabel(45) === "Neutral");
  record("sentiment 54 neutral", sentimentLabel(54) === "Neutral");
  record("sentiment 55 greed", sentimentLabel(55) === "Greed");
  record("sentiment 74 greed", sentimentLabel(74) === "Greed");
  record("sentiment 75 extreme greed", sentimentLabel(75) === "Extreme greed");

  return { passed, failed, results };
}
