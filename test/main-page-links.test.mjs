import { test } from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";

// Each language's main search term belongs to its homepage, so no link may carry it to another page.
const TERMS = { th: ["/", "เที่ยวเชียงใหม่"], zh: ["/zh/", "清迈旅游"], ja: ["/ja/", "チェンマイ観光"] };

test("links named with the main search term go to the homepage", () => {
  for (const [lang, [home, term]] of Object.entries(TERMS)) {
    const wrong = [];
    for (const file of globSync(`public/${lang}/**/*.html`).concat(lang === "th" ? globSync("public/*.html") : [])) {
      const html = readFileSync(file, "utf8");
      for (const [, href, text] of html.matchAll(/<a [^>]*?href="([^"]*)"[^>]*>([^<]*)<\/a>/g)) {
        if (text.trim() === term && href !== home) wrong.push(`${file}: ${href}`);
      }
    }
    assert.deepEqual(wrong, [], `${lang}: "${term}" must link to ${home}`);
  }
});
