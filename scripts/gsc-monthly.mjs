#!/usr/bin/env node
// Pulls last month's Search Console data for sc-domain:maehia.com with a
// read-only service account and writes it as JSON for the monthly report.
// Needs GSC_SERVICE_ACCOUNT_KEY (the service account's JSON key). The service
// account's email must be added in Search Console as a Restricted user.
// Usage: node scripts/gsc-monthly.mjs [--month YYYY-MM] [--out file.json]
import { createSign } from "node:crypto";
import { writeFileSync } from "node:fs";

const SITE = "sc-domain:maehia.com";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };

export function previousMonth(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  const iso = (x) => x.toISOString().slice(0, 10);
  return { month: iso(d).slice(0, 7), startDate: iso(d), endDate: iso(end) };
}

function monthRange(ym) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) throw new Error("--month must be YYYY-MM");
  const [y, m] = ym.split("-").map(Number);
  return previousMonth(new Date(Date.UTC(y, m, 1)));
}

const b64url = (s) => Buffer.from(s).toString("base64url");

export async function accessToken(key) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: key.token_uri, iat: now, exp: now + 3600 }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(key.private_key, "base64url");
  const res = await fetch(key.token_uri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${sig}` }),
  });
  if (!res.ok) throw new Error(`token request failed: HTTP ${res.status}`);
  return (await res.json()).access_token;
}

export async function query(token, range, dimensions, rowLimit = 25000, { filters, dataState = "final" } = {}) {
  const res = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      startDate: range.startDate, endDate: range.endDate, dimensions, rowLimit, dataState, type: "web",
      ...(filters ? { dimensionFilterGroups: [{ filters }] } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Search Console query ${dimensions.join(",") || "totals"} failed: HTTP ${res.status} ${await res.text()}`);
  return (await res.json()).rows ?? [];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const range = arg("--month") ? monthRange(arg("--month")) : previousMonth();
  const out = arg("--out") ?? `gsc-${range.month}.json`;
  if (!process.env.GSC_SERVICE_ACCOUNT_KEY) {
    writeFileSync(out, JSON.stringify({ ...range, error: "missing secret GSC_SERVICE_ACCOUNT_KEY" }, null, 2));
    console.log("::warning::GSC_SERVICE_ACCOUNT_KEY is not set; no Search Console data pulled.");
    process.exit(0);
  }
  const key = JSON.parse(process.env.GSC_SERVICE_ACCOUNT_KEY);
  const token = await accessToken(key);
  const [totals, pages, queries, days] = await Promise.all([
    query(token, range, []),
    query(token, range, ["page"]),
    query(token, range, ["query"], 1000),
    query(token, range, ["date"]),
  ]);
  writeFileSync(out, JSON.stringify({ site: SITE, ...range, totals: totals[0] ?? null, pages, queries, days }, null, 2));
  console.log("Saved Search Console data (totals, pages, queries, days).");
}
