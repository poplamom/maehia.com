import test from "node:test";
import assert from "node:assert/strict";
import { googlePhoto } from "../src/google-photo.js";
import { SECURITY_HEADERS } from "../src/worker.js";

const secure = (h) => ({ ...SECURITY_HEADERS, ...h });
const opts = { key: "TESTKEY", places: { demo: "ChIJdemo" } };
const get = (q, country = "TH", o = opts) => googlePhoto(new URL("https://maehia.com/google-photo/?" + q), country, secure, o);

test("only listed hotels and languages get a page", async () => {
  for (const q of ["", "h=nope&l=th", "h=__proto__&l=th", "h=demo&l=xx", "h=demo&l=constructor", 'h="><script>&l=th']) {
    const res = get(q);
    assert.equal(res.status, 404, q);
    assert.equal(await res.text(), "Not found");
  }
});
test("the photo page has its own CSP with a fresh nonce and can only be framed by us", async () => {
  const a = get("h=demo&l=th"), b = get("h=demo&l=th");
  const csp = a.headers.get("content-security-policy");
  const nonce = csp.match(/'nonce-([^']+)'/)[1];
  assert.notEqual(csp, b.headers.get("content-security-policy"));
  assert.match(csp, /frame-ancestors 'self'/);
  assert.doesNotMatch(csp, /unsafe-inline/);
  const html = await a.text();
  for (const [tag] of html.matchAll(/<(?:script|style)[^>]*>/g)) assert.ok(tag.includes(`nonce="${nonce}"`), tag);
  assert.match(html, /place="ChIJdemo"/);
});
test("no Google code for EEA, UK, Swiss or unknown visitors, or without a key", async () => {
  for (const [c, o] of [["DE", opts], ["GB", opts], ["CH", opts], [null, opts], ["TH", { ...opts, key: "" }]]) {
    const html = await get("h=demo&l=en", c, o).text();
    assert.doesNotMatch(html, /maps\.googleapis\.com|<gmp-place|TESTKEY/);
    assert.match(html, /See photos on Google Maps/);
  }
});
