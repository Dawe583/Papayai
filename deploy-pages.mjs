/* D111 - jednorazovy deploy dist/ na gh-pages. Rucni posloupnost worktree
   prikazu byla nachylna na preklepy (relativni cesty, zapomenuty pull) a na
   inkonzistentni snapshoty, kdy se dist menil mezi buildem a commitem.
   Skript dela vse atomicky: build -> pull -> vycisteni -> kopie -> commit -> push. */
import { execFileSync } from "node:child_process";
import { cpSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(".");
const worktree = resolve(root, ".worktrees/gh-pages");

function run(cmd, args, cwd = root) {
  return execFileSync(cmd, args, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
}

/* 1. Build musi predchazet kopii - snapshot dist je tak z jednoho pruchodu. */
run("npm", ["run", "build"]);

/* 2. Worktree musi existovat a byt aktualni, jinak by push byl non-fast-forward. */
run("git", ["-C", worktree, "pull", "origin", "gh-pages", "-q"]);

/* 3. Vycisteni bez samotne .git - git rm zajisti, ze smazane soubory zmizi z indexu. */
try {
  run("git", ["-C", worktree, "rm", "-rf", ".", "-q"]);
} catch {
  /* Prazdny strom - prvni deploy, neni co mazat. */
}
for (const entry of readdirSync(resolve(root, "dist"))) {
  cpSync(resolve(root, "dist", entry), resolve(worktree, entry), { recursive: true });
}

/* 4. Commit a push - zprava nese hash cache pro sparovani s produkci. */
run("git", ["-C", worktree, "add", "-A"]);
const cache = run("grep", ["-o", 'papayai-[a-f0-9]*', resolve(root, "dist/sw.js")]).trim().split("\n")[0];
try {
  run("git", ["-C", worktree, "commit", "-q", "-m", `deploy: ${cache}`]);
} catch {
  console.log("deploy-pages: zadna zmena oproti gh-pages, push preskocen");
  process.exit(0);
}
run("git", ["-C", worktree, "push", "origin", "gh-pages"]);
console.log("deploy-pages ok:", cache);
