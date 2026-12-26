#!/usr/bin/env node
// Daily Search Console data for the 09:05 search report and the keyword
// tracker, read with the same read-only service account as gsc-monthly.mjs
// The workflows that run this live in the private repo poplamom/maehia-search-data.
// (GSC_SERVICE_ACCOUNT_KEY). Lets the daily run work without a browser.
//   mtd:      the 1st of yesterday's month .. yesterday (on the 1st: all of last month)
//             -> totals, pages, queries, days (report sections 1-4)
//   keywords: the 28 days ending yesterday -> query rows per language (page filter,
//             as in the keyword tracker's Search Console views) and days
// Uses dataState "all" like the Search Console screens, so the last 2-3 days are not final.
// Usage: node scripts/gsc-daily.mjs [--date YYYY-MM-DD (today, Bangkok)] [--out file.json]
import { writeFileSync } from "node:fs";
import { accessToken, query } from "./gsc-monthly.mjs";

const SITE = "sc-domain:maehia.com";

// Same page filters as the keyword tracker views: Thai = root URLs whose first
// path segment is not a two-letter language prefix.
export const LANGS = {
  th: [{ dimension: "page", operator: "includingRegex", expression: "maehia\\.com/($|[a-z]{3,})" }],
  en: [{ dimension: "page", operator: "contains", expression: "https://maehia.com/en/" }],
  zh: [{ dimension: "page", operator: "contains", expression: "https://maehia.com/zh/" }],
  ja: [{ dimension: "page", operator: "contains", expression: "https://maehia.com/ja/" }],
  ru: [{ dimension: "page", operator: "contains", expression: "https://maehia.com/ru/" }],
};

export function bangkokToday(now = new Date()) {
  return new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
}

export function ranges(today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("--date must be YYYY-MM-DD");
  const day = (d) => d.toISOString().slice(0, 10);
  const t = new Date(`${today}T00:00:00Z`);
  const y = new Date(t.getTime() - 864e5);
  const first = new Date(Date.UTC(y.getUTCFullYear(), y.getUTCMonth(), 1));
  const from28 = new Date(y.getTime() - 27 * 864e5);
  return {
    mtd: { startDate: day(first), endDate: day(y) },
    keywords: { startDate: day(from28), endDate: day(y) },
  };
}

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };

if (import.meta.url === `file://${process.argv[1]}`) {
  const today = arg("--date") ?? bangkokToday();
  const r = ranges(today);
  const out = arg("--out") ?? `gsc-daily-${today}.json`;
  if (!process.env.GSC_SERVICE_ACCOUNT_KEY) {
    writeFileSync(out, JSON.stringify({ today, ...r, error: "missing secret GSC_SERVICE_ACCOUNT_KEY" }, null, 2));
    console.log("::warning::GSC_SERVICE_ACCOUNT_KEY is not set; no Search Console data pulled.");
    process.exit(0);
  }
  const token = await accessToken(JSON.parse(process.env.GSC_SERVICE_ACCOUNT_KEY));
  const all = { dataState: "all" };
  const [totals, pages, queries, days, kwDays, ...perLang] = await Promise.all([
    query(token, r.mtd, [], 1, all),
    query(token, r.mtd, ["page"], 25000, all),
    query(token, r.mtd, ["query"], 1000, all),
    query(token, r.mtd, ["date"], 100, all),
    query(token, r.keywords, ["date"], 100, all),
    ...Object.values(LANGS).map((filters) => query(token, r.keywords, ["query"], 1000, { ...all, filters })),
  ]);
  const langs = Object.fromEntries(Object.keys(LANGS).map((k, i) => [k, perLang[i]]));
  writeFileSync(out, JSON.stringify({
    site: SITE, today,
    mtd: { ...r.mtd, totals: totals[0] ?? null, pages, queries, days },
    keywords: { ...r.keywords, days: kwDays, langs },
  }));
  console.log("Saved daily Search Console data (month to date, 28-day keywords per language).");
}
