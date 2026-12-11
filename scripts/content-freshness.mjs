#!/usr/bin/env node
// Lists pages that still need owner work, for the monthly report:
//   - pages that contain the marker [ต้องยืนยัน]
//   - pages with no last-verified date, or one older than MAX_AGE_DAYS
// The date is read from data-last-verified="YYYY-MM-DD" (set from data/last-verified.json
// by scripts/last-verified.mjs). A page with an empty data-last-verified="" has not been
// checked on the ground yet and counts as having no date, even if it has a dateModified.
// Pages without the attribute at all fall back to the JSON-LD dateModified.
// Usage: node scripts/content-freshness.mjs [--json] [--today YYYY-MM-DD] [--days 90]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const MARKER = "[ต้องยืนยัน]";

export function pageUrl(file, root = "public") {
  let p = relative(root, file).split(sep).join("/");
  p = p.replace(/(^|\/)index\.html$/, "$1");
  if (p.startsWith("th/")) p = p.slice(3); // Thai is served at the root
  else if (p === "th") p = "";
  return "/" + p;
}

export function inspect(html) {
  const attr = html.match(/data-last-verified="([^"]*)"/);
  const verified = attr && /^\d{4}-\d{2}-\d{2}$/.test(attr[1]) ? attr : null;
  const modified = attr ? null : html.match(/"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})/);
  return {
    pending: html.split(MARKER).length - 1,
    date: verified?.[1] ?? modified?.[1] ?? null,
    dateSource: verified ? "last-verified" : modified ? "dateModified" : null,
  };
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const f = join(dir, name);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (name === "index.html") out.push(f);
  }
  return out;
}

export function scan({ root = "public", today = new Date(), days = 90 } = {}) {
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return walk(root)
    .map((f) => {
      const info = inspect(readFileSync(f, "utf8"));
      const age = info.date ? Math.floor((t - Date.parse(info.date)) / 86400000) : null;
      return { url: pageUrl(f, root), ...info, ageDays: age, stale: age === null || age > days };
    })
    .sort((a, b) => a.url.localeCompare(b.url));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const days = Number(arg("--days") ?? 90);
  const today = arg("--today") ? new Date(arg("--today")) : new Date();
  const pages = scan({ today, days });
  const pending = pages.filter((p) => p.pending > 0);
  const noDate = pages.filter((p) => p.date === null);
  const old = pages.filter((p) => p.date !== null && p.stale);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ today: today.toISOString().slice(0, 10), days, total: pages.length, pending, noDate, old }, null, 2));
  } else {
    console.log(`Pages: ${pages.length} | with ${MARKER}: ${pending.length} | no date: ${noDate.length} | older than ${days} days: ${old.length}`);
    for (const p of pending) console.log(`PENDING ${p.pending}x ${p.url}`);
    for (const p of old) console.log(`OLD ${p.date} (${p.ageDays}d, ${p.dateSource}) ${p.url}`);
    for (const p of noDate) console.log(`NODATE ${p.url}`);
  }
}
