// Generuje merge parity vektory z records.js mergeCollection pro cross-language
// verifikaci JS <-> Swift. Spusteni: node scripts/gen-merge-parity.mjs
// Vystup: ios/PapayaiCore/Fixtures/merge-parity.json
import { writeFileSync } from "node:fs";
import { mergeCollection } from "../src/data/records.js";

const vectors = [];
function addVector(name, local, server) {
  const merged = mergeCollection(local, server);
  vectors.push({
    name,
    local,
    server,
    // tag rekni, ktery input radek vyhral (merge vraci instanci viteze)
    expected: merged.map((row) => ({ id: row.id ?? null, zmeneno: row.zmeneno ?? null, tag: row.tag ?? null })),
  });
}

// 1. server newer wins
addVector(
  "server-newer-wins",
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "local" }],
  [{ id: "a", zmeneno: "2026-01-01T10:00:01.000Z", tag: "server" }]
);
// 2. local newer wins
addVector(
  "local-newer-wins",
  [{ id: "a", zmeneno: "2026-01-01T10:00:02.000Z", tag: "local" }],
  [{ id: "a", zmeneno: "2026-01-01T10:00:01.000Z", tag: "server" }]
);
// 3. exact tie -> server wins (documented behavior)
addVector(
  "tie-server-wins",
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "local" }],
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "server" }]
);
// 4. fractional milliseconds matter
addVector(
  "fractional-ms",
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.500Z", tag: "local" }],
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.499Z", tag: "server" }]
);
// 5. rows without id pass through unsynced
addVector(
  "null-id-rows",
  [{ id: null, zmeneno: null, tag: "local-noid" }],
  [{ id: null, zmeneno: null, tag: "server-noid" }]
);
// 6. local-only rows first, then server rows in server order
addVector(
  "local-only-first",
  [
    { id: "local1", zmeneno: "2026-01-01T10:00:00.000Z", tag: "l1" },
    { id: "local2", zmeneno: "2026-01-02T10:00:00.000Z", tag: "l2" },
  ],
  [
    { id: "server1", zmeneno: "2026-01-01T09:00:00.000Z", tag: "s1" },
    { id: "server2", zmeneno: "2026-01-01T08:00:00.000Z", tag: "s2" },
  ]
);
// 7. nil server keeps local intact
addVector(
  "nil-server",
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "local" }],
  null
);
// 8. nil local returns server copy
addVector(
  "nil-local",
  null,
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "server" }]
);
// 9. mixed overlap: shared id + local-only + server-only
addVector(
  "mixed-overlap",
  [
    { id: "shared", zmeneno: "2026-01-01T10:00:05.000Z", tag: "local-newer" },
    { id: "localonly", zmeneno: "2026-01-01T10:00:00.000Z", tag: "lo" },
  ],
  [
    { id: "shared", zmeneno: "2026-01-01T10:00:03.000Z", tag: "server-older" },
    { id: "serveronly", zmeneno: "2026-01-01T10:00:00.000Z", tag: "so" },
  ]
);
// 10. invalid zmeneno treated as -Infinity (oldest)
addVector(
  "invalid-zmeneno",
  [{ id: "a", zmeneno: "not-a-date", tag: "local" }],
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "server" }]
);
// 11. duplicate ids in local: last one wins as lookup source
addVector(
  "duplicate-local-ids",
  [
    { id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "first" },
    { id: "a", zmeneno: "2026-01-01T11:00:00.000Z", tag: "last" },
  ],
  [{ id: "a", zmeneno: "2026-01-01T10:30:00.000Z", tag: "server" }]
);
// 12. smazano rows merge normally (no special handling)
addVector(
  "smazano-normal",
  [{ id: "a", zmeneno: "2026-01-01T10:00:00.000Z", tag: "local", smazano: true }],
  [{ id: "a", zmeneno: "2026-01-01T09:00:00.000Z", tag: "server", smazano: false }]
);

writeFileSync("ios/PapayaiCore/Fixtures/merge-parity.json", JSON.stringify(vectors, null, 1));
console.log("merge vectors written:", vectors.length);
