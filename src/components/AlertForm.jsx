/* D88 - formular pro vytvoreni cenoveho alertu.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK.
   Vstup se overi pres validateAlert, ulozeni obstarava addAlert ze store. */
import { useEffect, useMemo, useState } from "react";
import { validateAlert } from "../data/alerts";
import { coinOptions } from "../data/converter";
import { useMarket } from "../data/marketStore";

export default function AlertForm({ markets, coinId }) {
  const { addAlert } = useMarket();

  /* Moznosti minci se odvozi vyhradne z predanych trhu. */
  const options = useMemo(() => coinOptions(markets), [markets]);

  /* Pocatecni vyber: pozadovany coin, pokud je v nabidce, jinak prvni polozka. */
  const [selectedId, setSelectedId] = useState(() =>
    options.some((o) => o.id === coinId) ? coinId : options.length ? options[0].id : ""
  );
  const [direction, setDirection] = useState("above");
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");

  /* Pri navigaci mezi mincemi sleduj zmenu propu coinId. */
  useEffect(() => {
    setSelectedId(
      options.some((o) => o.id === coinId) ? coinId : options.length ? options[0].id : ""
    );
  }, [coinId]);

  /* Pokud se zmeni nabidka minci, drz vyber platny. */
  useEffect(() => {
    if (!options.some((o) => o.id === selectedId)) {
      setSelectedId(options.length ? options[0].id : "");
    }
  }, [options, selectedId]);

  const vybrana = options.find((o) => o.id === selectedId);

  const odeslat = (event) => {
    event.preventDefault();
    const cislo = Number(target);
    const kontrola = validateAlert({ coinId: selectedId, target: cislo, direction });
    if (!kontrola.ok) {
      setError(kontrola.error);
      return;
    }
    addAlert({
      coinId: selectedId,
      symbol: vybrana ? vybrana.symbol : "",
      direction,
      target: cislo,
      created: new Date().toISOString(),
      triggered: false,
    });
    setError("");
    setDirection("above");
    setTarget("");
  };

  return (
    <form className="alert-form" onSubmit={odeslat}>
      <label className="alert-form__label" htmlFor="alert-coin">Coin</label>
      <select
        id="alert-coin"
        className="alert-form__select"
        value={selectedId}
        onChange={(e) => setSelectedId(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.symbol}</option>
        ))}
      </select>

      <label className="alert-form__label" htmlFor="alert-direction">Condition</label>
      <select
        id="alert-direction"
        className="alert-form__select"
        value={direction}
        onChange={(e) => setDirection(e.target.value)}
      >
        <option value="above">Above</option>
        <option value="below">Below</option>
      </select>

      <label className="alert-form__label" htmlFor="alert-target">Target price</label>
      <input
        id="alert-target"
        className="alert-form__input"
        type="number"
        step="any"
        min="0"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
      />

      {error ? <p className="alert-form__error" role="alert">{error}</p> : null}

      <button type="submit" className="app-nav-btn">Create alert</button>
    </form>
  );
}
