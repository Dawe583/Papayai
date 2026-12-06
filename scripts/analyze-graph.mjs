/* Analyza knowledge grafu: orphan moduly, god objekty, layer statistiky.
   Pouziti: node scripts/analyze-graph.mjs */
import fs from "node:fs";

const graph = JSON.parse(fs.readFileSync(".ua/knowledge-graph.json", "utf8"));
const nodes = graph.nodes || [];
const edges = graph.edges || [];

const byId = new Map(nodes.map((n) => [n.id, n]));
const inDeg = new Map(), outDeg = new Map();
for (const e of edges) {
  outDeg.set(e.source, (outDeg.get(e.source) || 0) + 1);
  inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1);
}

/* file-level nody bez jakychkoli hran = potencialni mrtvy kod */
const fileTypes = new Set(["file", "config", "document", "service", "pipeline", "table", "schema", "resource", "endpoint"]);
const fileNodes = nodes.filter((n) => fileTypes.has(n.type));
const orphans = fileNodes.filter((n) => !inDeg.has(n.id) && !outDeg.has(n.id));
const noIncoming = fileNodes.filter((n) => !inDeg.has(n.id) && (outDeg.get(n.id) || 0) > 0)
  .filter((n) => !/test|main\.jsx|index\.html|\.md|README/i.test(n.id));

/* god objects podle celkove connectivity */
const degree = (id) => (inDeg.get(id) || 0) + (outDeg.get(id) || 0);
const hubs = [...fileNodes].sort((a, b) => degree(b.id) - degree(a.id)).slice(0, 12);

/* tested_by coverage: produkcni file nody bez testu */
const tested = new Set(edges.filter((e) => e.type === "tested_by").map((e) => e.source));
const untestedSrc = fileNodes.filter((n) =>
  n.type === "file" && /^file:src\//.test(n.id) && !/\.test\./.test(n.id) && !tested.has(n.id)
);

console.log("=== ORPHAN file nodes (zadne hrany) ===");
for (const n of orphans.slice(0, 20)) console.log(" " + n.id);
console.log("pocet: " + orphans.length);
console.log("\n=== BEZ incoming edges (nic je neimportuje; potencialne mrtve) ===");
for (const n of noIncoming.slice(0, 20)) console.log(" " + n.id);
console.log("pocet: " + noIncoming.length);
console.log("\n=== TOP HUBS (deg) ===");
for (const n of hubs) console.log(" " + degree(n.id) + "  " + n.id);
console.log("\n=== PRODUKCNI src bez tested_by ===");
for (const n of untestedSrc.slice(0, 25)) console.log(" " + n.id);
console.log("pocet: " + untestedSrc.length);
console.log("\n=== stats ===");
console.log("nodes: " + nodes.length + ", edges: " + edges.length + ", layers: " + (graph.layers || []).length + ", tour: " + (graph.tour || []).length);
