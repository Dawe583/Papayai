import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import App from "./App.jsx";
import { vytvorRuntime } from "./runtime.mjs";

window.PapayaiVisionUI = true;
const runtime = vytvorRuntime(window.Etalon);
window.PapayaiRuntime = runtime;

let pwaRegistration = null;
let announcedWaiting = null;
let watchedInstalling = null;
let activationRequested = false;
let reloadAfterActivation = false;

function isUpdateAvailable() {
  return Boolean(pwaRegistration && pwaRegistration.waiting);
}

function finishRequestedUpdate() {
  if (!activationRequested) return;
  activationRequested = false;
  const shouldReload = reloadAfterActivation;
  reloadAfterActivation = false;
  announcedWaiting = null;
  window.dispatchEvent(new CustomEvent("papayai:pwa-updated"));
  if (shouldReload) window.location.reload();
}

function applyUpdate() {
  const waiting = pwaRegistration && pwaRegistration.waiting;
  if (!waiting || activationRequested) return false;

  activationRequested = true;
  reloadAfterActivation = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);
  try {
    const onStateChange = () => {
      if (waiting.state !== "activated") return;
      waiting.removeEventListener("statechange", onStateChange);
      finishRequestedUpdate();
    };
    waiting.addEventListener("statechange", onStateChange);
    waiting.postMessage("SKIP_WAITING");
    return true;
  } catch (error) {
    activationRequested = false;
    reloadAfterActivation = false;
    console.error("the service worker update could not be requested:", error);
    return false;
  }
}

window.PapayaiPWA = Object.assign(window.PapayaiPWA || {}, {
  isUpdateAvailable,
  applyUpdate
});

function notifyWaitingUpdate() {
  const waiting = pwaRegistration && pwaRegistration.waiting;
  if (!waiting) {
    announcedWaiting = null;
    return;
  }
  if (waiting === announcedWaiting) return;
  announcedWaiting = waiting;
  window.dispatchEvent(new CustomEvent("papayai:pwa-update-available"));
}

function watchInstallingWorker() {
  const installing = pwaRegistration && pwaRegistration.installing;
  if (!installing || installing === watchedInstalling) return;
  watchedInstalling = installing;
  installing.addEventListener("statechange", () => {
    if (installing.state === "installed") notifyWaitingUpdate();
  });
}

function useRegistration(registration) {
  pwaRegistration = registration;
  registration.addEventListener("updatefound", watchInstallingWorker);
  watchInstallingWorker();
  notifyWaitingUpdate();
}

function handleControllerChange() {
  if (activationRequested) {
    finishRequestedUpdate();
    return;
  }
  if (!announcedWaiting) return;
  announcedWaiting = null;
  window.dispatchEvent(new CustomEvent("papayai:pwa-update-activated"));
}

const pwaProtocol = window.location.protocol;
if (
  pwaProtocol !== "file:" &&
  window.isSecureContext &&
  (pwaProtocol === "http:" || pwaProtocol === "https:") &&
  "serviceWorker" in navigator
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);
    navigator.serviceWorker.register("/sw.js").then(useRegistration).catch(error => {
      console.error("the service worker did not register, the app will not run offline:", error);
    });
  });
}

const mount = document.getElementById("papayai-react-root");
if (mount) createRoot(mount).render(<App runtime={runtime} />);
