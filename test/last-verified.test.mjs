import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { apply, block, formatDate, MARKER, pageKey, run } from "../scripts/last-verified.mjs";

test("dates use each language's existing style", () => {
  assert.equal(formatDate("2026-09-27", "th"), "27 กันยายน 2569");
  assert.equal(formatDate("2026-09-27", "en"), "27 September 2026");
  assert.equal(formatDate("2026-09-27", "zh"), "2026年9月27日");
  assert.equal(formatDate("2026-09-27", "ja"), "2026年9月27日");
  assert.equal(formatDate("2026-09-27", "ru"), "27 сентября 2026");
});

test("page keys are the same for all languages", () => {
  assert.deepEqual(pageKey("/x/public/th/map/index.html", "/x/public"), { lang: "th", key: "/map/" });
  assert.deepEqual(pageKey("/x/public/ru/map/index.html", "/x/public"), { lang: "ru", key: "/map/" });
  assert.deepEqual(pageKey("/x/public/th/index.html", "/x/public"), { lang: "th", key: "/" });
  assert.deepEqual(pageKey("/x/public/credits/index.html", "/x/public"), { lang: "en", key: "/credits/" });
});

test("unverified pages get no line and no marker", () => {
  assert.equal(block("en", null), "<!-- last-verified --><!-- /last-verified -->");
  assert.match(block("th", "2026-12-14"), /data-last-verified="2026-12-14">ตรวจสอบข้อมูลล่าสุด: 14 ธันวาคม 2569</);
});

test("a newer verified date moves dateModified and the Updated line, never back", () => {
  const page = '{"dateModified":"2026-09-27"}<div class="meta">Updated 27 September 2026 | x</div><footer class="ftr">';
  const out = apply(page, "en", "2026-12-14");
  assert.match(out, /"dateModified":"2026-12-14"/);
  assert.match(out, /Updated 14 December 2026/);
  assert.equal(apply(out, "en", "2026-12-14"), out, "idempotent");
  const older = apply(page, "en", "2026-01-01");
  assert.match(older, /"dateModified":"2026-09-27"/);
});

test("every page in public/ matches data/last-verified.json", () => {
  assert.deepEqual(run(), []);
});

// Project rule (Dec 2026): [ต้องยืนยัน] is for drafts only and must never reach the live
// site, not even hidden in markup. A PR that still has one fails here and cannot merge:
// the owner fills in the real value, or the unverified claim is cut.
test("no page in public/ contains [ต้องยืนยัน]", () => {
  const root = new URL("../public/", import.meta.url).pathname;
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const hits = walk(root).filter((f) => /\.(html|txt|xml|js|json)$/.test(f) && readFileSync(f, "utf8").includes(MARKER));
  assert.deepEqual(hits.map((f) => f.slice(root.length)), [], "fill in or remove every [ต้องยืนยัน] before merge");
});
