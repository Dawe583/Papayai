/* D88 - převodník mincí nad předanými trhy. Nic se nevymýšlí, vše se počítá
   z coinOptions(markets). UI anglicky, komentáře česky. Žádné zakázané pomlcky ani CJK. */
import { useEffect, useState } from "react";
import { coinOptions, convert, fiatUsdPrice, parseAmount, rate } from "../data/converter";
import { formatPrice } from "../data/format";
import { ArrowRight, ArrowUpDown } from "lucide-react";

/* Fiat USD v seznamu mincí není, ale všechny ceny jsou v USD.
   Umělá položka s cenou 1 zajistí, že převod do USD vyjde správně. */
const USD_OPTION = Object.freeze({ id: "usd", symbol: "USD", name: "US Dollar", price: 1 });

/* Ticker symboly se zobrazuji velkymi pismeny, i kdyz API posila lowercase. */
function tick(symbol) {
  return typeof symbol === "string" ? symbol.toUpperCase() : symbol;
}

/* Skupinování tisícovek pro výsledek: 63182 -> 63,182. Chyba není nula.
   Mali mnozstvi (1 USD v BTC = 0.0000168) nesmi zaokrouhlit na nulu -
   pod jednickou ukazujeme az 8 desetinnych mist, nad jednickou 2. */
function grouped(value) {
  if (value == null || !Number.isFinite(value)) return "Not recorded";
  const abs = Math.abs(value);
  const digits = abs >= 1 ? 2 : abs === 0 ? 2 : 8;
  try {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
  } catch {
    return String(value);
  }
}

/* Výběrové pole s jednou položkou na řádek. */
function CoinSelect({ label, value, options, onChange }) {
  return (
    <label className="converter__field">
      <span className="converter__label">{label}</span>
      <select
        className="converter__select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {typeof option.symbol === "string" ? option.symbol.toUpperCase() : option.symbol}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Converter({ markets, usdToCzk }) {
  const coins = coinOptions(markets);
  /* CZK jako fiat cil: usdToCzk je pocet CZK za 1 USD z frankfurter mechanismu,
     fiatUsdPrice prevede na USD za 1 CZK. Bez kurzu se CZK v nabidce neobjevi. */
  const czkPrice = fiatUsdPrice(usdToCzk);
  const fiatOptions = czkPrice == null
    ? [USD_OPTION]
    : [USD_OPTION, { id: "czk", symbol: "CZK", name: "Czech Koruna", price: czkPrice }];
  const options = [...fiatOptions, ...coins];
  const btc = coins.find((coin) => coin.symbol === "BTC");
  const initialFrom = btc ? btc.id : coins.length > 0 ? coins[0].id : USD_OPTION.id;

  const [fromId, setFromId] = useState(initialFrom);
  const [toId, setToId] = useState(USD_OPTION.id);
  const [amountText, setAmountText] = useState("1");
  const [touched, setTouched] = useState(false);

  /* Trhy mohou přijít až po mountu. Dokud uživatel nezasáhl, držíme výchozí BTC. */
  useEffect(() => {
    if (touched || coins.length === 0) return;
    const preferred = coins.find((coin) => coin.symbol === "BTC") || coins[0];
    if (preferred && preferred.id !== fromId) setFromId(preferred.id);
  }, [markets, touched, coins, fromId]);

  const from = options.find((option) => option.id === fromId) || USD_OPTION;
  const to = options.find((option) => option.id === toId) || USD_OPTION;
  const amount = parseAmount(amountText);
  const converted = convert(amount, from.price, to.price);
  const oneRate = rate(from.price, to.price);

  /* Bez trhů není co převádět. Hooks už jsou výše, návrat je bezpečný. */
  if (coins.length === 0) {
    return (
      <section className="converter" role="status">
        <span className="app-label">Converter unavailable.</span>
      </section>
    );
  }

  return (
    <section className="converter" aria-label="Currency converter">
      <div className="converter__row">
        <CoinSelect
          label="From"
          value={fromId}
          options={options}
          onChange={(value) => {
            setFromId(value);
            setTouched(true);
          }}
        />
        <label className="converter__field converter__field--amount">
          <span className="converter__label">Amount</span>
          <input
            className="converter__amount"
            type="number"
            value={amountText}
            onChange={(event) => {
              setAmountText(event.target.value);
              setTouched(true);
            }}
            aria-label="Amount"
          />
        </label>
        <button
          type="button"
          className="converter__swap"
          aria-label="Swap currencies"
          onClick={() => {
            setFromId(toId);
            setToId(fromId);
            setTouched(true);
          }}
        >
          <ArrowUpDown size={16} aria-hidden="true" />
        </button>
        <CoinSelect
          label="To"
          value={toId}
          options={options}
          onChange={(value) => {
            setToId(value);
            setTouched(true);
          }}
        />
      </div>

      {/* Vysledek je LCD display - jedna dominantni hodnota, kurz jako podtitul. */}
      <div className="converter__display">
        {converted == null ? (
          <span className="converter__result-value converter__result-value--empty">
            Enter a valid amount
          </span>
        ) : (
          <span className="converter__result-value">
            {grouped(amount)} {tick(from.symbol)}
            <ArrowRight size={20} aria-hidden="true" className="converter__arrow" />
            {grouped(converted)} {tick(to.symbol)}
          </span>
        )}
        <span className="converter__rate">
          {oneRate == null
            ? "Rate unavailable"
            : `1 ${tick(from.symbol)} = ${grouped(oneRate)} ${tick(to.symbol)}`}
        </span>
      </div>

      <div className="converter__prices">
        <span>
          {tick(from.symbol)}: {formatPrice(from.price)}
        </span>
        <span>
          {tick(to.symbol)}: {formatPrice(to.price)}
        </span>
      </div>
    </section>
  );
}
