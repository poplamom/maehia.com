// Checks that every internal link, image and script in public/*.html points at
// something the Worker will serve. Run: node scripts/check-links.mjs
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { route } from "../src/worker.js";

const ROOT = new URL("../public/", import.meta.url).pathname;
// Paths the Worker answers itself, without a file in public/.
const VIRTUAL = new Set(["/google14b366cfc7e9571d.html", "/google-photo/"]);
// Known, accepted exceptions ("file: href"). 404.html's canonical points at /404 (see SEO review).
const ALLOW = new Set(["404.html: https://maehia.com/404"]);

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

// Resolve a site path the way the Worker + assets binding would.
// Returns the final path a visitor lands on (after redirects), or null if it 404s.
function served(path, depth = 0) {
  if (depth > 3) return null;
  if (VIRTUAL.has(path)) return path;
  const r = route(path);
  if (r.redirect) return served(r.redirect, depth + 1);
  const p = r.asset;
  const file = p.endsWith("/") ? join(ROOT, p, "index.html") : join(ROOT, p);
  if (existsSync(file) && statSync(file).isFile()) return path;
  if (!p.endsWith("/") && existsSync(join(ROOT, p, "index.html"))) return path + "/";
  return null;
}

const ATTR = /(?:href|src)="([^"]+)"/g;
const broken = [];
let checked = 0;
for (const file of walk(ROOT).filter((f) => f.endsWith(".html"))) {
  const html = readFileSync(file, "utf8");
  for (const [, raw] of html.matchAll(ATTR)) {
    let url;
    if (raw.startsWith("https://maehia.com/") || raw === "https://maehia.com") url = new URL(raw);
    else if (raw.startsWith("/") && !raw.startsWith("//")) url = new URL(raw, "https://maehia.com");
    else continue;
    if (url.searchParams.get("lang") === "th" && url.pathname === "/") continue;
    checked++;
    const key = `${relative(ROOT, file)}: ${raw}`;
    if (!ALLOW.has(key) && !served(decodeURI(url.pathname))) broken.push(key);
  }
}

const sitemap = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
for (const [, loc] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  checked++;
  const p = new URL(loc).pathname;
  if (served(p) !== p) broken.push(`sitemap.xml: ${loc} (missing or redirects)`);
}

console.log(`checked ${checked} internal links`);
if (broken.length) {
  console.error(`${broken.length} broken:\n` + [...new Set(broken)].join("\n"));
  process.exit(1);
}
