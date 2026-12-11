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
