/* D88 - převodník mincí nad předanými trhy. Nic se nevymýšlí, vše se počítá
   z coinOptions(markets). UI anglicky, komentáře česky. Žádné zakázané pomlcky ani CJK. */
import { useEffect, useState } from "react";
import { coinOptions, convert, parseAmount, rate } from "../data/converter";
import { formatPrice } from "../data/format";

/* Fiat USD v seznamu mincí není, ale všechny ceny jsou v USD.
   Umělá položka s cenou 1 zajistí, že převod do USD vyjde správně. */
const USD_OPTION = Object.freeze({ id: "usd", symbol: "USD", name: "US Dollar", price: 1 });

/* Rozvržení držíme v inline stylech, aby byl převodník nezávislý na CSS. */
const ROOT_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--s2)",
  padding: "var(--s2)",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-capsule)",
};

const ROW_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--s2)",
  alignItems: "flex-end",
};

const FIELD_STYLE = { display: "flex", flexDirection: "column", gap: "var(--s1)" };

const PRICES_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--s2)",
  fontVariantNumeric: "tabular-nums",
};

/* Skupinování tisícovek pro výsledek: 63182 -> 63,182. Chyba není nula. */
function grouped(value) {
  if (value == null || !Number.isFinite(value)) return "Not recorded";
  try {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
  } catch {
    return String(value);
  }
}

/* Výběrové pole s jednou položkou na řádek. */
function CoinSelect({ label, value, options, onChange }) {
  return (
    <label className="converter__field" style={FIELD_STYLE}>
      <span className="converter__label">{label}</span>
      <select
        className="converter__select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.symbol}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Converter({ markets }) {
  const coins = coinOptions(markets);
  const options = [USD_OPTION, ...coins];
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
      <section className="converter" style={ROOT_STYLE} role="status">
        <span className="app-label">Converter unavailable.</span>
      </section>
    );
  }

  return (
    <section className="converter" style={ROOT_STYLE} aria-label="Currency converter">
      <h2 className="converter__title">Converter</h2>

      <div className="converter__row" style={ROW_STYLE}>
        <CoinSelect
          label="From"
          value={fromId}
          options={options}
          onChange={(value) => {
            setFromId(value);
            setTouched(true);
          }}
        />
        <label className="converter__field" style={FIELD_STYLE}>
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

      <div className="converter__prices" style={PRICES_STYLE}>
        <span>
          {from.symbol}: {formatPrice(from.price)}
        </span>
        <span>
          {to.symbol}: {formatPrice(to.price)}
        </span>
      </div>

      <div className="converter__result" role="status" aria-live="polite">
        {converted == null
          ? "Enter a valid amount"
          : `${grouped(amount)} ${from.symbol} = ${grouped(converted)} ${to.symbol}`}
      </div>
      <div className="converter__rate">
        {oneRate == null
          ? "Rate unavailable"
          : `Rate: 1 ${from.symbol} = ${grouped(oneRate)} ${to.symbol}`}
      </div>
    </section>
  );
}
