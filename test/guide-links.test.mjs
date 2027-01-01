import { test } from "node:test";
import assert from "node:assert/strict";
import { LANGS, syncLanguage, guideOrder, renderLinks } from "../scripts/guide-links.mjs";

test("every guide lists all other guides (run scripts/guide-links.mjs to fix)", () => {
  for (const lang of LANGS) {
    const stale = syncLanguage(lang).map((c) => c.file);
    assert.deepEqual(stale, [], `${lang}: other-articles lists out of date`);
  }
});

test("guide order comes from the cards on the index, links skip the current guide", () => {
  const idx = '<a href="/en/guides/a/">text link above the cards</a><a class="card" href="/en/guides/b/">B</a><a class="card" href="/en/guides/a/">A</a><a class="card" href="/en/guides/b/">again</a>';
  assert.deepEqual(guideOrder(idx, "en"), ["b", "a"]);
  assert.equal(renderLinks("th", ["b", "a"], { a: "A", b: "B" }, "b"), '<a href="/guides/a/">A</a>');
});
