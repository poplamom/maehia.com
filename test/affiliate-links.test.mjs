// Every Trip.com partner link must be marked as sponsored, carry its own page's label, and sit on a page that tells readers about the commission.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";

const LANGS = ["th", "en", "zh", "ja", "ru"];

test("Trip.com partner links on hotel pages", () => {
  const hotelIds = new Map();
  for (const lang of LANGS) {
    const root = `public/${lang}/chiang-mai/stay`;
    for (const slug of readdirSync(root)) {
      const file = `${root}/${slug}/index.html`;
      if (!existsSync(file)) continue;
      const html = readFileSync(file, "utf8");
      const links = [...html.matchAll(/<a [^>]*href="(https:\/\/[a-z]+\.trip\.com\/[^"]*Allianceid=[^"]*)"[^>]*>/g)];
      if (!links.length) continue;
      assert.match(html, /<p class="aff-note">[^<]+<\/p>/, `${file}: no commission note`);
      for (const [tag, href] of links) {
        assert.match(tag, /rel="sponsored nofollow noopener"/, `${file}: rel`);
        assert.ok(href.includes(`trip_sub1=${slug}-${lang}&amp;`), `${file}: label of another page`);
        const id = href.match(/hotel-detail-(\d+)\//)?.[1];
        assert.ok(id, `${file}: no hotel id`);
        assert.equal(hotelIds.get(slug) ?? id, id, `${file}: different hotel than the other languages`);
        hotelIds.set(slug, id);
      }
    }
  }
  assert.equal(new Set(hotelIds.values()).size, hotelIds.size, "two hotels share one Trip.com page");
});
