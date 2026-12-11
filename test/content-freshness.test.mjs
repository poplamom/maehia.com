import { test } from "node:test";
import assert from "node:assert/strict";
import { inspect, pageUrl } from "../scripts/content-freshness.mjs";

test("Thai pages map to root URLs, other languages keep their prefix", () => {
  assert.equal(pageUrl("public/th/index.html"), "/");
  assert.equal(pageUrl("public/th/map/index.html"), "/map/");
  assert.equal(pageUrl("public/en/map/index.html"), "/en/map/");
});

test("last-verified attribute wins over dateModified, marker is counted", () => {
  const html = '<p>ราคา [ต้องยืนยัน]</p><span data-last-verified="2026-12-01"></span>{"dateModified":"2026-09-27"}';
  assert.deepEqual(inspect(html), { pending: 1, date: "2026-12-01", dateSource: "last-verified" });
  assert.deepEqual(inspect("<p>none</p>"), { pending: 0, date: null, dateSource: null });
});

test("an empty data-last-verified means not verified, even with a dateModified", () => {
  const html = '<div data-last-verified="" hidden>[ต้องยืนยัน]</div>{"dateModified":"2026-09-27"}';
  assert.deepEqual(inspect(html), { pending: 1, date: null, dateSource: null });
});
