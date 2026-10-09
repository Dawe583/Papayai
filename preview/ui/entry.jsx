import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import App from "./App.jsx";
import { vytvorRuntime } from "./runtime.mjs";

window.PapayaiVisionUI = true;
const runtime = vytvorRuntime(window.Etalon);
window.PapayaiRuntime = runtime;
const mount = document.getElementById("papayai-react-root");
if (mount) createRoot(mount).render(<App runtime={runtime} />);
