/* D86 - vstupni bod. */
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/tokens.css";
import "./styles/app.css";

const host = document.getElementById("root");
if (host) {
  createRoot(host).render(<App />);
}
