import { test } from "node:test";
import assert from "node:assert/strict";
import { bangkokToday, LANGS, ranges } from "../scripts/gsc-daily.mjs";

test("month to date ends yesterday; on the 1st it is the whole previous month", () => {
  assert.deepEqual(ranges("2026-12-26").mtd, { startDate: "2026-12-01", endDate: "2026-12-25" });
  assert.deepEqual(ranges("2027-01-01").mtd, { startDate: "2026-12-01", endDate: "2026-12-31" });
  assert.deepEqual(ranges("2027-03-01").mtd, { startDate: "2027-02-01", endDate: "2027-02-28" });
});

test("keyword window is the 28 days ending yesterday", () => {
  assert.deepEqual(ranges("2026-12-26").keywords, { startDate: "2026-11-28", endDate: "2026-12-25" });
  assert.throws(() => ranges("26/12/2026"));
});

test("Bangkok date rolls over at 17:00 UTC", () => {
  assert.equal(bangkokToday(new Date("2026-12-25T16:59:00Z")), "2026-12-25");
  assert.equal(bangkokToday(new Date("2026-12-25T17:00:00Z")), "2026-12-26");
});

test("Thai filter matches root pages, not language prefixes", () => {
  const re = new RegExp(LANGS.th[0].expression);
  for (const u of ["https://maehia.com/", "https://maehia.com/guides/doi-suthep-guide/", "https://maehia.com/map/"]) assert.ok(re.test(u), u);
  for (const u of ["https://maehia.com/en/", "https://maehia.com/zh/map/", "https://maehia.com/ru/guides/"]) assert.ok(!re.test(u), u);
});
