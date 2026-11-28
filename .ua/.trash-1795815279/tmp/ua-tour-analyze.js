#!/usr/bin/env node
// Analysis script for tour-builder phase 1. Computes structural properties of
// the graph: fan-in/out rankings, entry-point candidates, BFS dependency
// chains, non-code file inventory, tightly coupled clusters, layers and a
// node summary index. Exits 0 on success, 1 on fatal error (stderr).
"use strict";
const fs = require("fs");

function fail(msg) {
  process.stderr.write(String(msg) + "\n");
  process.exit(1);
}

function main() {
  const inputPath = process.argv[2];
  const outputPath = process.argv[3];
  if (!inputPath || !outputPath) fail("usage: node ua-tour-analyze.js <input.json> <output.json>");

  let input;
  try {
    input = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  } catch (e) {
    fail("cannot read/parse input: " + e.message);
  }
  const nodes = Array.isArray(input.nodes) ? input.nodes : [];
  const edges = Array.isArray(input.edges) ? input.edges : [];
  const layers = Array.isArray(input.layers) ? input.layers : [];

  const byId = new Map();
  for (const n of nodes) if (n && n.id) byId.set(n.id, n);

  const isDoc = (n) => n.type === "document";
  const isCodeLike = (n) => ["file", "function", "class"].includes(n.type) && !!n.filePath;
  const codeLikeNodes = nodes.filter(isCodeLike);

  // ---- adjacency ----
  const outAdj = new Map(); // id -> [{to, type}]
  const inAdj = new Map();  // id -> [{from, type}]
  for (const id of nodes.map((n) => n.id)) { if (id) { outAdj.set(id, []); inAdj.set(id, []); } }
  for (const e of edges) {
    if (!e || !e.source || !e.target) continue;
    if (!outAdj.has(e.source)) outAdj.set(e.source, []);
    if (!inAdj.has(e.target)) inAdj.set(e.target, []);
    outAdj.get(e.source).push({ to: e.target, type: e.type });
    inAdj.get(e.target).push({ from: e.source, type: e.type });
  }

  // ---- A. fan-in / fan-out ----
  const fanIn = (id) => (inAdj.get(id) || []).filter((e) => e.from !== id).length;
  const fanOut = (id) => (outAdj.get(id) || []).filter((e) => e.to !== id).length;
  const topById = (list, metricName, keyFn, limit) =>
    [...list].map((n) => ({ id: n.id, [metricName]: keyFn(n), name: n.name, type: n.type }))
      .sort((a, b) => b[metricName] - a[metricName])
      .slice(0, limit);
  const fanInRanking = topById(codeLikeNodes, "fanIn", (n) => fanIn(n.id), 20);
  const fanOutRanking = topById(codeLikeNodes, "fanOut", (n) => fanOut(n.id), 20);

  // percentiles over code-like nodes
  const fanOutVals = codeLikeNodes.map((n) => fanOut(n.id)).sort((a, b) => a - b);
  const fanInVals = codeLikeNodes.map((n) => fanIn(n.id)).sort((a, b) => a - b);
  const pct = (sorted, p) => {
    if (!sorted.length) return 0;
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx), hi = Math.ceil(idx), f = idx - lo;
    return sorted[lo] * (1 - f) + sorted[hi] * f;
  };
  const fanOutTop10 = pct(fanOutVals, 0.9);
  const fanInBottom25 = pct(fanInVals, 0.25);

  // ---- C. entry point candidates ----
  const ENTRY_NAMES = new Set([
    "index.ts", "index.js", "main.ts", "main.js", "app.ts", "app.js",
    "server.ts", "server.js", "mod.rs", "main.go", "main.py", "main.rs",
    "manage.py", "app.py", "wsgi.py", "asgi.py", "run.py", "__main__.py",
    "Application.java", "Main.java", "Program.cs", "config.ru", "index.php",
    "App.swift", "Application.kt", "main.cpp", "main.c",
  ]);
  const depthOf = (p) => {
    const parts = String(p || "").split("/").filter(Boolean);
    if (parts.length === 0) return 0;
    if (parts.length === 1) return 1;
    return parts.length; // >= 2 -> deeper than root/one level
  };
  const candidates = nodes.map((n) => {
    let score = 0;
    if (isCodeLike(n)) {
      const base = n.filePath || "";
      const bname = base.split("/").pop() || "";
      if (ENTRY_NAMES.has(bname)) score += 3;
      if (depthOf(base) <= 2) score += 1; // project root or one level deep
      if (fanOut(n.id) >= fanOutTop10) score += 1;
      if (fanIn(n.id) <= fanInBottom25) score += 1;
    } else if (isDoc(n)) {
      const p = n.filePath || "";
      if (p === "README.md") score += 5;
      else if (p.endsWith(".md") && p === (p.split("/").pop() ? p : p) && depthOf(p) <= 1) score += 2;
    }
    return { id: n.id, score, name: n.name, summary: n.summary };
  }).sort((a, b) => b.score - a.score);
  const entryPointCandidates = candidates.slice(0, 5);

  // ---- D. BFS dependency chains from top non-document code entry point ----
  const bfsFrom = (startId) => {
    const order = [];
    const depthMap = { [startId]: 0 };
    const byDepth = { 0: [startId] };
    const queue = [startId];
    const isTraversable = (id) => !isDoc(byId.get(id) || { type: "other" });
    while (queue.length) {
      const cur = queue.shift();
      for (const e of outAdj.get(cur) || []) {
        if (e.type !== "imports" && e.type !== "calls") continue;
        if (e.to === cur) continue;
        if (depthMap[e.to] !== undefined) continue;
        if (!byId.has(e.to)) continue;
        if (!isTraversable(e.to)) continue; // skip docs mid-chain too
        depthMap[e.to] = depthMap[cur] + 1;
        (byDepth[depthMap[e.to]] = byDepth[depthMap[e.to]] || []).push(e.to);
        order.push(e.to);
        queue.push(e.to);
      }
    }
    return { startNode: startId, order: [startId].concat(order), depthMap, byDepth };
  };
  const topCodeEntry = entryPointCandidates.find((c) => !isDoc(byId.get(c.id) || {})) || entryPointCandidates[0];
  const bfs = topCodeEntry ? bfsFrom(topCodeEntry.id) : null;

  // ---- E. non-code file inventory ----
  const inv = (arr) => arr.map((n) => ({ id: n.id, name: n.name, type: n.type, summary: n.summary }));
  const nonCodeFiles = {
    documentation: inv(nodes.filter((n) => isDoc(n))),
    infrastructure: inv(nodes.filter((n) => ["service", "pipeline", "resource"].includes(n.type))),
    data: inv(nodes.filter((n) => ["table", "schema", "endpoint"].includes(n.type))),
    config: inv(nodes.filter((n) => n.type === "config")),
  };

  // ---- F. tightly coupled clusters ----
  const hasEdge = (a, b, types) =>
    (outAdj.get(a) || []).some((e) => e.to === b && types.includes(e.type)) &&
    (outAdj.get(b) || []).some((e) => e.to === a && types.includes(e.type));
  const CONNECT_TYPES = ["imports", "calls"];
  const clusterSets = [];
  const pairKey = (a, b) => (a < b ? a + "\u0000" + b : b + "\u0000" + a);
  const seenPairs = new Set();
  const clusterNodes = (list) => new Set(list);
  const expandCluster = (seed) => {
    const cluster = new Set(seed);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of nodes) {
        if (cluster.has(n.id)) continue;
        let connections = 0;
        for (const m of cluster) {
          const k = pairKey(n.id, m);
          if (seenPairs.has(k)) continue;
          if (hasEdge(n.id, m, CONNECT_TYPES)) connections++;
        }
        if (connections >= 2) { cluster.add(n.id); changed = true; }
      }
    }
    return [...cluster];
  };
  for (const n of codeLikeNodes) {
    for (const e of outAdj.get(n.id) || []) {
      if (!CONNECT_TYPES.includes(e.type)) continue;
      if (!byId.has(e.to)) continue;
      const key = pairKey(n.id, e.to);
      if (seenPairs.has(key)) continue;
      if (!hasEdge(e.to, n.id, CONNECT_TYPES)) continue; // bidirectional
      seenPairs.add(key);
      const expanded = expandCluster([n.id, e.to]);
      if (expanded.length >= 2) clusterSets.push(expanded);
    }
  }
  const edgeCountIn = (ids) => {
    const s = clusterNodes(ids);
    let c = 0;
    for (const id of ids) for (const e of outAdj.get(id) || []) if (s.has(e.to)) c++;
    return c;
  };
  const clusters = clusterSets
    .map((ids) => ({ nodes: ids.slice().sort(), edgeCount: edgeCountIn(ids) }))
    .filter((c) => c.nodes.length >= 2)
    .sort((a, b) => b.edgeCount - a.edgeCount || b.nodes.length - a.nodes.length)
    .slice(0, 8);

  // ---- G. layers ----
  const layersOut = layers.map((l) => ({ id: l.id, name: l.name, description: l.description }));

  // ---- H. node summary index ----
  const nodeSummaryIndex = {};
  for (const n of nodes) nodeSummaryIndex[n.id] = { name: n.name, type: n.type, summary: n.summary };

  const results = {
    scriptCompleted: true,
    entryPointCandidates,
    fanInRanking,
    fanOutRanking,
    bfsTraversal: bfs,
    nonCodeFiles,
    clusters,
    layers: { count: layersOut.length, list: layersOut },
    nodeSummaryIndex,
    totalNodes: nodes.length,
    totalEdges: edges.length,
  };

  try {
    fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));
  } catch (e) {
    fail("cannot write output: " + e.message);
  }
}

try {
  main();
} catch (e) {
  fail("fatal: " + (e && e.stack ? e.stack : e));
}
