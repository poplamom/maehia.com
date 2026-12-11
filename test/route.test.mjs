import { test } from "node:test";
import assert from "node:assert/strict";
import { route } from "../src/worker.js";

test("Thai pages map to /th/", () => {
  assert.deepEqual(route("/"), { asset: "/th/" });
  assert.deepEqual(route("/map/"), { asset: "/th/map/" });
});
test("other languages and assets pass through", () => {
  for (const p of ["/en/", "/zh/guides/", "/img/x.webp", "/assets/site.css", "/credits/", "/robots.txt"]) {
    assert.deepEqual(route(p), { asset: p });
  }
});
test("redirects", () => {
  assert.deepEqual(route("/th/map/"), { redirect: "/map/" });
  assert.deepEqual(route("/th"), { redirect: "/" });
  assert.deepEqual(route("/map"), { redirect: "/map/" });
  assert.deepEqual(route("/guides/index.html"), { redirect: "/guides/" });
});

// fetch(): Worker-built responses carry the security headers and the lang cookie flags.
import worker, { SECURITY_HEADERS } from "../src/worker.js";

const env = {
  ASSETS: {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (p === "/th/redir/") return new Response(null, { status: 307, headers: { location: "/th/target/" } });
      return new Response("asset " + p, { status: 200 });
    },
  },
};
const get = (path, headers = {}) => worker.fetch(new Request("https://maehia.com" + path, { headers }), env);
const assertSecure = (res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.equal(res.headers.get(k), v, k);
};

test("security headers include CSP, HSTS and frame protection", () => {
  assert.match(SECURITY_HEADERS["content-security-policy"], /script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
  assert.match(SECURITY_HEADERS["content-security-policy"], /frame-ancestors 'none'/);
  assert.match(SECURITY_HEADERS["content-security-policy"], /style-src 'self';/);
  assert.doesNotMatch(SECURITY_HEADERS["content-security-policy"], /unsafe-inline|unsafe-eval/);
  assert.match(SECURITY_HEADERS["strict-transport-security"], /max-age=31536000/);
  assert.equal(SECURITY_HEADERS["x-frame-options"], "DENY");
});
test("/?lang=th permanently redirects to / without a cookie", async () => {
  const res = await get("/?lang=th");
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://maehia.com/");
  assert.equal(res.headers.get("set-cookie"), null);
  assertSecure(res);
});
test("/ serves the Thai homepage to everyone, with no language redirect", async () => {
  for (const h of [{}, { "accept-language": "en" }, { "accept-language": "ja,en;q=0.8" }, { "user-agent": "Googlebot" }, { "accept-language": "th" }]) {
    const res = await get("/", h);
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "asset /th/");
  }
});
test("path redirects carry security headers", async () => {
  const res = await get("/map");
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://maehia.com/map/");
  assertSecure(res);
});
test("verification file is served with security headers", async () => {
  const res = await get("/google14b366cfc7e9571d.html");
  assert.match(await res.text(), /google-site-verification/);
  assertSecure(res);
});
test("pass-through and Thai asset redirects", async () => {
  assert.equal(await (await get("/en/")).text(), "asset /en/");
  const res = await get("/redir/");
  assert.equal(res.headers.get("location"), "https://maehia.com/target/");
});

// The CSP has no 'unsafe-inline': public HTML must not carry inline styles or scripts.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const htmlFiles = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? htmlFiles(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : []);
test("public/_headers CSP matches the Worker's CSP", () => {
  const m = readFileSync("public/_headers", "utf8").match(/Content-Security-Policy: (.+)/);
  assert.equal(m[1].trim(), SECURITY_HEADERS["content-security-policy"]);
});
test("HTML pages have no inline styles or inline scripts", () => {
  const files = htmlFiles("public");
  assert.ok(files.length > 300);
  for (const f of files) {
    const html = readFileSync(f, "utf8").replace(/<script type="application\/(?:ld\+)?json"[^>]*>[\s\S]*?<\/script>/g, "");
    assert.doesNotMatch(html, /<[^>]+\sstyle\s*=/i, f + " has a style attribute");
    assert.doesNotMatch(html, /<style[\s>]/i, f + " has a <style> tag");
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/i, f + " has an inline script");
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, f + " has an inline event handler");
  }
});
// Our CSS/JS are cached 24h, so pages must link them with the current content hash, or a
// deploy can pair new HTML/CSP with a stale cached site.js (Dec 2026: map pins vanished).
import { stamp } from "../scripts/version-assets.mjs";
test("pages link CSS/JS with the current content hash (run scripts/version-assets.mjs)", () => {
  for (const f of htmlFiles("public")) {
    const html = readFileSync(f, "utf8");
    assert.equal(stamp(html), html, f + " has a stale or missing ?v= asset hash");
    assert.doesNotMatch(html, /(href|src)="\/assets\/(site|inline)\.(css|js)"/, f);
  }
});
