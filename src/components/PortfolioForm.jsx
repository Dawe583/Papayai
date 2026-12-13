/* D89 - formulář pro přidání držby do portfolia.
   UI anglicky, komentáře česky. Žádné zakázané pomlcky ani CJK.
   Vstup se ověří před zavoláním onAdd, uložení obstarává nadřazená vrstva. */
import { useEffect, useMemo, useState } from "react";
import { coinOptions } from "../data/converter";
import { isValidHoldingDate } from "../data/portfolio";

/* Dnešní datum ve formátu YYYY-MM-DD, vhodné pro input type="date". */
function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function PortfolioForm({ markets, onAdd }) {
  /* Možnosti mincí se odvozují výhradně z předaných trhů. */
  const options = useMemo(() => coinOptions(markets), [markets]);
  const [selectedId, setSelectedId] = useState(() => (options.length ? options[0].id : ""));
  const [amount, setAmount] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(today);
  const [error, setError] = useState("");

  /* Trhy mohou přijít až po mountu. Je-li výběr prázdný, sáhneme po první minci. */
  useEffect(() => {
    if (selectedId === "" && options.length > 0) setSelectedId(options[0].id);
  }, [options, selectedId]);

  const odeslat = (event) => {
    event.preventDefault();
    const mnozstvi = Number(amount);
    const nakup = Number(price);

    /* Prázdný text se převede na nulu, proto kontrolujeme i původní řetězce. */
    if (amount.trim() === "" || !Number.isFinite(mnozstvi) || mnozstvi <= 0) {
      setError("Amount must be a number greater than zero.");
      return;
    }
    if (price.trim() === "" || !Number.isFinite(nakup) || nakup <= 0) {
      setError("Buy price must be a number greater than zero.");
      return;
    }
    if (selectedId === "") {
      setError("Select a coin.");
      return;
    }
    /* Review low: datum nakupu se drive nikdy nevalidovalo, prazdne ci
       vadne hodnoty vlezly do store. Kontrola je sdilena se store vrstvou,
       hlasky jsou anglicky jako ostatni validace formulare. */
    if (!isValidHoldingDate(date)) {
      if (date.trim() !== "" && date > today()) {
        setError("Buy date cannot be in the future.");
      } else {
        setError("Date must be a valid date in the format YYYY-MM-DD.");
      }
      return;
    }

    const vybrana = options.find((option) => option.id === selectedId);
    const ulozeno = onAdd({
      coinId: selectedId,
      symbol: vybrana ? vybrana.symbol : "",
      amount: mnozstvi,
      priceBuy: nakup,
      date,
    });
    if (!ulozeno) return;

    /* Po úspěchu formulář vyčistíme a datum vrátíme na dnešek. */
    setError("");
    setAmount("");
    setPrice("");
    setDate(today());
    setSelectedId(options.length ? options[0].id : "");
  };

  return (
    <form className="portfolio-form" onSubmit={odeslat}>
      <label className="portfolio-form__label" htmlFor="portfolio-coin">Coin</label>
      <select
        id="portfolio-coin"
        className="portfolio-form__select"
        value={selectedId}
        onChange={(event) => setSelectedId(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.symbol}</option>
        ))}
      </select>

      <label className="portfolio-form__label" htmlFor="portfolio-amount">Amount</label>
      <input
        id="portfolio-amount"
        className="portfolio-form__input"
        type="number"
        step="any"
        min="0"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
      />

      <label className="portfolio-form__label" htmlFor="portfolio-price">Buy price</label>
      <input
        id="portfolio-price"
        className="portfolio-form__input"
        type="number"
        step="any"
        min="0"
        value={price}
        onChange={(event) => setPrice(event.target.value)}
      />

      <label className="portfolio-form__label" htmlFor="portfolio-date">Date</label>
      <input
        id="portfolio-date"
        className="portfolio-form__input"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
      />

      {error ? <p className="portfolio-form__error" role="alert">{error}</p> : null}

      <button type="submit" className="app-nav-btn">Add holding</button>
    </form>
  );
}
