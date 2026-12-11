import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { inspect, MARKER, pageUrl } from "../scripts/content-freshness.mjs";

test("Thai pages map to root URLs, other languages keep their prefix", () => {
  assert.equal(pageUrl("public/th/index.html"), "/");
  assert.equal(pageUrl("public/th/map/index.html"), "/map/");
  assert.equal(pageUrl("public/en/map/index.html"), "/en/map/");
});

test("date comes from JSON-LD dateModified, marker is counted", () => {
  const html = '<p>ราคา [ต้องยืนยัน]</p>{"dateModified":"2026-09-27"}';
  assert.deepEqual(inspect(html), { pending: 1, date: "2026-09-27", dateSource: "dateModified" });
  assert.deepEqual(inspect("<p>none</p>"), { pending: 0, date: null, dateSource: null });
});

// Project rule (Dec 2026): [ต้องยืนยัน] is for drafts only and must never reach the live
// site, not even hidden in markup. A PR that still has one fails here and cannot merge:
// the claim is sourced or cut.
test("no page in public/ contains [ต้องยืนยัน]", () => {
  const root = new URL("../public/", import.meta.url).pathname;
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const hits = walk(root).filter((f) => /\.(html|txt|xml|js|json)$/.test(f) && readFileSync(f, "utf8").includes(MARKER));
  assert.deepEqual(hits.map((f) => f.slice(root.length)), [], "source or remove every [ต้องยืนยัน] before merge");
});
