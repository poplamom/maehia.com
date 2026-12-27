import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { hotelPhoto, PLACES } from "../src/hotel-photo.js";

const secure = (h) => h;
const ask = ({ h = "marriott", w = 390, country = "TH", site = "same-origin", key = "K", get } = {}) => {
  const url = new URL(`https://maehia.com/hotel-photo/?h=${h}&w=${w}`);
  const request = { method: "GET", headers: new Headers({ "sec-fetch-site": site }), cf: { country } };
  return hotelPhoto(request, url, key, secure, get);
};
const google = (calls) => async (url, init) => {
  calls.push([url, init.headers]);
  return Response.json(url.includes("/media")
    ? { photoUri: "https://lh3.googleusercontent.com/x" }
    : { photos: [{ name: "places/P/photos/1", googleMapsUri: "https://maps/1", authorAttributions: [{ displayName: "A", uri: "https://maps/a", photoUri: "https://lh3.googleusercontent.com/a" }] }] });
};
const never = () => assert.fail("asked Google");

test("answers with the photo and its credit, never with the key", async () => {
  const calls = [];
  const res = await ask({ w: 900, get: google(calls) });
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), {
    src: "https://lh3.googleusercontent.com/x", link: "https://maps/1",
    by: { name: "A", link: "https://maps/a", face: "https://lh3.googleusercontent.com/a" },
  });
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.doesNotMatch(text + calls.map(([u]) => u), /\bK\b/);
  // Asking for the photos field alone is free; any other field is billed.
  assert.equal(calls[0][1]["x-goog-fieldmask"], "photos");
  assert.match(calls[1][0], /maxWidthPx=1600&skipHttpRedirect=true$/);
  assert.equal(calls.length, 2);
});

test("does not spend a photo on Europe, other sites, unknown hotels or without a key", async () => {
  for (const [opts, status] of [
    [{ country: "DE" }, 204], [{ country: null }, 204], [{ key: undefined }, 204],
    [{ site: "cross-site" }, 403], [{ site: "none" }, 403], [{ h: "nope" }, 404], [{ h: "toString" }, 404],
  ]) assert.equal((await ask({ get: never, ...opts, ...("key" in opts && { key: "" }) })).status, status, JSON.stringify(opts));
});

test("keeps the page's own picture when the cap is reached or Google fails", async () => {
  assert.equal((await ask({ get: async () => new Response("", { status: 429 }) })).status, 204);
  assert.equal((await ask({ get: async () => { throw new Error("down"); } })).status, 204);
  assert.equal((await ask({ get: async () => Response.json({}) })).status, 204);
});

test("every hotel page has a place ID", () => {
  const pages = readdirSync(new URL("../public/th/chiang-mai/stay/", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  assert.deepEqual(Object.keys(PLACES).sort(), pages.sort());
});
