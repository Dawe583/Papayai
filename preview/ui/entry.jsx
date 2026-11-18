/* D84 - vstupni bod. build.mjs:9 cte tuto presnou cestu. */
import React from "react";
import { createRoot } from "react-dom/client";
import AppShell from "./AppShell";
import "./tokens.css";

const host = document.getElementById("papayai-vision-shell-root");
if (host) {
  createRoot(host).render(<AppShell />);
}
