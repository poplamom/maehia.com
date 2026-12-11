// Stamps a content hash on our own CSS/JS links in every page (?v=<hash>), so a deploy
// that changes one of them is picked up at once instead of after the 24h asset cache.
// Run after editing any of ASSETS:  node scripts/version-assets.mjs
// `node scripts/version-assets.mjs --check` exits 1 if a page carries a stale or missing hash.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../public/", import.meta.url).pathname;
export const ASSETS = ["/assets/site.css", "/assets/site.js", "/assets/inline.css", "/assets/fonts/fonts.css"];
export const assetHash = (a) => createHash("sha256").update(readFileSync(join(ROOT, a))).digest("hex").slice(0, 10);
const pages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? pages(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : []);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function stamp(html) {
  for (const a of ASSETS) html = html.replace(new RegExp(`(["'])${esc(a)}(?:\\?v=[0-9a-f]*)?\\1`, "g"), `$1${a}?v=${assetHash(a)}$1`);
  return html;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const f of pages(ROOT)) {
    const html = readFileSync(f, "utf8"), out = stamp(html);
    if (out !== html) { stale++; if (check) console.error("stale asset hash: " + f.slice(ROOT.length)); else writeFileSync(f, out); }
  }
  console.log(check ? `${stale} pages with stale asset hashes` : `stamped ${stale} pages`);
  if (check && stale) process.exit(1);
}
