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
