import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import App from "./App.jsx";

window.PapayaiVisionUI = true;
const mount = document.getElementById("papayai-react-root");
if (mount) createRoot(mount).render(<App />);
