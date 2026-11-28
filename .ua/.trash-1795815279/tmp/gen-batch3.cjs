const fs = require("fs");
const root = "/Users/dawe/Developer/Claude-Projects/Papayai";
const batches = JSON.parse(fs.readFileSync(root + "/.ua/intermediate/batches.json", "utf8"));
const entry = batches.batches.find((b) => b.batchIndex === 3);
const resultsParsed = JSON.parse(fs.readFileSync(root + "/.ua/tmp/ua-file-extract-results-3.json", "utf8"));
const results = resultsParsed.results || resultsParsed;

const catMap = { code: "file", config: "config", docs: "document", infra: "service", script: "file", markup: "file", data: "table" };

const fileInfo = new Map(entry.files.map((f) => [f.path, f]));
const nodes = [];
const edges = [];

for (const f of entry.files) {
  const cat = f.fileCategory;
  const nodeType = catMap[cat] || "file";
  nodes.push({
    id: f.path,
    type: nodeType,
    label: f.path.split("/").pop(),
    path: f.path,
    lines: f.sizeLines,
  });
}

for (const res of results) {
  for (const sec of res.sections || []) {
    const id = res.path + "#" + sec.heading;
    nodes.push({
      id,
      type: "section",
      label: sec.heading,
      path: res.path,
      line: sec.line,
    });
    edges.push({ source: res.path, target: id, type: "contains" });
  }
  for (const fn of res.functions || []) {
    const id = res.path + "::fn:" + fn.name;
    nodes.push({ id, type: "function", label: fn.name, path: res.path, lines: fn.lineCount });
    edges.push({ source: res.path, target: id, type: "contains" });
  }
  for (const cl of res.classes || []) {
    const id = res.path + "::class:" + cl.name;
    nodes.push({ id, type: "class", label: cl.name, path: res.path, lines: cl.lineCount });
    edges.push({ source: res.path, target: id, type: "contains" });
  }
}

// imports from batchImportData: 1:1 edges file->file, skip self loops/missing
for (const [from, targets] of Object.entries(entry.batchImportData || {})) {
  for (const to of targets || []) {
    if (from !== to && fileInfo.has(to) && fileInfo.has(from)) {
      edges.push({ source: from, target: to, type: "imports" });
    }
  }
}

fs.writeFileSync(root + "/.ua/intermediate/batch-3.json", JSON.stringify({ nodes, edges }, null, 2));
console.log("nodes:", nodes.length, "edges:", edges.length);
