/* D87 - vstupni bod s chybovou hranici. */
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/gauge.css";
import "./styles/cards.css";
import "./styles/charts.css";
import "./styles/market.css";
/* D89 - nove styly modulu, cherry-pickuji pred responzivni a animace. */
import "./styles/portfolio.css";
import "./styles/sentiment.css";
import "./styles/screener.css";
import "./styles/compare.css";
import "./styles/responsive.css";
import "./styles/animations.css";

/* Chybova hranice zachyti chybu vykresleni a nabidne obnoveni stranky. */
class ErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  retry = () => {
    window.location.reload();
  };

  render() {
    if (this.state.failed) {
      return (
        <main className="error-boundary">
          <h1>Something went wrong.</h1>
          <button type="button" onClick={this.retry}>
            Retry
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

const host = document.getElementById("root");
if (host) {
  createRoot(host).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

/* D94 - registrace offline service workeru. Kdyz registrace selze, aplikace
   bezi normalne a jen nema offline cache - zadna vyjimka do konzole. */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* Registrace selhala, bez offline rezimu. */
    });
  });
}
