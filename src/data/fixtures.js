/* D89 - popis tvaru API odpovedi, ktere normalizery v data/ pouze ctenim
   konzumuji. Kazda konstanta je seznam nazvu poli, zadne obchodni udaje a
   zadne hodnoty. Vse znaku ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212
   se do souboru nedostanou. Komentare cesky bez diakritiky, vystupy anglicky.
   Vnorena pole jsou zapsana teckovou cestou podle toho, odkud normalizator
   hodnotu cte. */

/* fetchMarkets() v crypto.js cte tato pole z kazde polozky /coins/markets. */
export const MARKET_FIELDS = Object.freeze([
  "id",
  "symbol",
  "name",
  "image",
  "current_price",
  "market_cap",
  "market_cap_rank",
  "total_volume",
  "price_change_percentage_24h",
  "price_change_percentage_7d_in_currency",
  "ath",
  "ath_change_percentage",
  "circulating_supply",
  "total_supply",
  "sparkline_in_7d",
]);

/* fetchGlobal() v crypto.js cte tato pole z objektu data odpovedi /global. */
export const GLOBAL_FIELDS = Object.freeze([
  "total_market_cap.usd",
  "total_volume.usd",
  "market_cap_percentage.btc",
  "market_cap_percentage.eth",
  "market_cap_change_percentage_24h_usd",
  "active_cryptocurrencies",
]);

/* fetchChart() v crypto.js cte tato pole z odpovedi /market_chart. */
export const CHART_FIELDS = Object.freeze([
  "prices",
  "market_caps",
  "total_volumes",
]);

/* normalizuj() v trending.js cte tato pole z polozky coins[].item odpovedi
   /search/trending, vcetne pole rank jako zastupce za market_cap_rank. */
export const TRENDING_FIELDS = Object.freeze([
  "id",
  "symbol",
  "name",
  "market_cap_rank",
  "rank",
  "score",
  "thumb",
]);

/* fetchCategories() v categories.js cte tato pole z polozek /coins/categories. */
export const CATEGORY_FIELDS = Object.freeze([
  "category_id",
  "name",
  "market_cap",
  "market_cap_change_24h",
  "volume_24h",
  "top_3_coins_ids",
]);

/* fetchFearGreed() v sentiment.js cte tato pole z polozky data[0] odpovedi
   alternative.me /fng/. */
export const FNG_FIELDS = Object.freeze([
  "value",
  "value_classification",
  "timestamp",
]);

/* fetchFiatRates() v fiat.js cte tato pole z odpovedi Frankfurter /latest. */
export const FIAT_FIELDS = Object.freeze([
  "date",
  "rates.CZK",
  "rates.EUR",
  "rates.GBP",
]);
