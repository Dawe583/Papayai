/* D95 - vstupni bod s chybovou hranici a kompletni sadou stylu vcetne menu.css. */
import React from "react";
import { requestPersistentStorage } from "./data/idb.js";
import { createRoot } from "react-dom/client";
import App from "./App";
import { formatErrorReport, logBoundaryError } from "./data/errorLog";
import "./styles/tokens.css";
import "./styles/themes.css";
import "./styles/app.css";
import "./styles/menu.css";
import "./styles/gauge.css";
import "./styles/cards.css";
import "./styles/charts.css";
import "./styles/market.css";
import "./styles/portfolio.css";
import "./styles/sentiment.css";
import "./styles/screener.css";
import "./styles/compare.css";
import "./styles/forms.css";
import "./styles/inspector.css";
import "./styles/kanban.css";
import "./styles/responsive.css";
import "./styles/animations.css";
import "./styles/polish.css";
import "./styles/skeuo.css";
import "./styles/portal.css";
import "./styles/ui.css";
import "./styles/views.css";
import "./styles/prism.css";

/* Chybova hranice zachyti chybu vykresleni a nabidne obnoveni stranky. */
class ErrorBoundary extends React.Component {
  state = { failed: false };

  /* React mergeuje vraceny objekt do existujiciho state, softRetried prezije. */
  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    /* Bez logu by pad zustal nediagnostikovatelny (vlna 41 audit mezera). */
    logBoundaryError(error, { boundary: "root" });
  }

  copyReport = () => {
    try {
      navigator.clipboard.writeText(formatErrorReport());
      this.setState({ copied: true });
    } catch {
      this.setState({ copied: false });
    }
  };

  /* Retry nejprve zkusi soft reset v pameti: full reload zahodi vsechny
     neulozene formulare a stav aplikace (review low). Kdyz chyba pretrva i
     po soft retry, teprve pak se provede reload jako posledni zachrana. */
  retry = () => {
    if (!this.state.softRetried) {
      this.setState({ failed: false, softRetried: true });
    } else {
      window.location.reload();
    }
  };

  render() {
    if (this.state.failed) {
      return (
        <main className="error-boundary">
          <h1>The app hit an unexpected error.</h1>
          <p>
            Your data is stored locally in this browser and in the workspace sync,
            so nothing is lost. Try again first - the app state resets in memory
            without a full reload. If the error persists, copy the details and
            report them.
          </p>
          <button type="button" onClick={this.retry}>
            Retry
          </button>
          <button type="button" onClick={this.copyReport}>
            {this.state.copied ? "Error details copied" : "Copy error details"}
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

/* Local-first data safety: pozadame prohlizec o trvale uloziste hned pri
   bootu. Bez persist() muze browser IndexedDB + localStorage pri nedostatku
   mista promazat - pro finance app ztrata vsech dat. Chrome povoluje
   automaticky pro instalovane PWA, jinak podle engagement heuristik;
   zamitnuti nicemu nevadi (best-effort zustane), pokus je jednorazovy
   a neblokujici. */
requestPersistentStorage().catch(() => {});

const host = document.getElementById("root");
if (host) {
  createRoot(host).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

/* Registrace offline service workeru. Pri chybe bezi aplikace dal bez vyjimky. */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    /* Subpath deploy: root-absolutni "/sw.js" se pod vercelfy/base-url
       nenasel a registrace tise selhala (review shell medium). */
    /* import.meta.env existuje jen ve Vite buildu, v esbuild iife je import.meta
       prazdny objekt - prime cteni .env hazi TypeError. Relativni "sw.js" se
       resolvne vuci document base URL, coz zvladne i subpath deploy. */
    navigator.serviceWorker.register("sw.js").then((registration) => {
      /* Update flow: browser sice kontroluje sw.js pri kazdem loadu, ale otevrena
         session by jinak jela na starem cache donekonecna. Kontrola pri zpetnem
         focusu okna + kazdou hodinu; novy SW se aktivuje sam diky skipWaiting
         a clients.claim, proto staci po aktivaci reloadnout pro cerstvou verzi. */
      const check = () => registration.update().catch(() => {});
      window.addEventListener("focus", check);
      setInterval(check, 60 * 60 * 1000);
      /* Reload jen kdyz uz stranka predtim bezelapod starou verzi - pri prvni
         instalaci SW (novy uzivatel) by controllerchange zpusobil zdvojeny load. */
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloaded || !hadController) return;
        reloaded = true;
        window.location.reload();
      });
    }).catch((err) => {
      console.warn("Service worker registration failed; offline mode unavailable.", err);
    });
  });
}
