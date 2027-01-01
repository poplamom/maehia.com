import { test } from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { LANGS, buildLists, listUrl, readPages, readWords, render } from "../scripts/search-list.mjs";

const pages = readPages(), words = readWords(), lists = buildLists(pages, words);

test("every page has the search button, once, pointing at its own language", () => {
  const wrong = [];
  for (const file of globSync("public/**/*.html")) {
    const html = readFileSync(file, "utf8"), lang = html.match(/<html[^>]*lang="(\w\w)/)[1];
    const hrefs = [...html.matchAll(/<a class="find" href="([^"]*)" aria-label="[^"]+">/g)].map((m) => m[1]);
    if (hrefs.join() !== (lang === "th" ? "/#q" : `/${lang}/#q`)) wrong.push(file);
  }
  assert.deepEqual(wrong, [], 'copy the <a class="find"> block from another page of the same language into the header, before <div class="langs">');
});

test("the search lists match the pages (fix: node scripts/search-list.mjs)", () => {
  for (const lang of LANGS) assert.ok(readFileSync(listUrl(lang), "utf8") === render(lists[lang]), `search-${lang}.json is out of date: run node scripts/search-list.mjs`);
});

test("a new page, a new title and a noindex page change the list", () => {
  const page = (h1, robots = "") => `<meta name="description" content="About &amp; more">${robots}<h1>${h1}</h1>`;
  const files = Object.fromEntries(LANGS.map((l) => [l, { "": page("Home"), "a/": page("A"), "b/": page("B") }]));
  const titles = () => buildLists(files, {}).en.map((r) => r[1]);
  assert.deepEqual(titles(), ["A", "B"]);
  files.en["a/"] = page("New<wbr> A");
  files.en["c/"] = page("C");
  files.en["b/"] = page("B", '<meta name="robots" content="noindex">');
  assert.deepEqual(titles(), ["New A", "C"]);
});

test("search-words.json names real pages, and no two results look the same", () => {
  for (const path of Object.keys(words)) assert.ok(pages.th[path.slice(1)], `no page ${path}`);
  for (const lang of LANGS) assert.equal(new Set(lists[lang].map((r) => r[1])).size, lists[lang].length, `${lang}: two pages with the same title in the search results`);
});

// The matcher is browser code inside site.js; run just that part.
function searcher(lang) {
  const code = readFileSync("public/assets/site.js", "utf8").match(/\/\/ search matcher[^\n]*\n([\s\S]*?)\/\/ end of search matcher/)[1];
  const box = { window: { Intl }, Intl, document: { documentElement: { lang } } };
  vm.runInNewContext(`${code};globalThis.run = find;`, box);
  return (typed) => box.run(lists[lang], typed).map((r) => r[0]);
}

test("common searches find the right page", () => {
  const FIRST = { // the page must come first
    th: { "เฮือนเพ็ญ": "/chiang-mai/food/restaurants/huen-phen/", "ศิริภูมิ": "/chiang-mai/places/siriphum-waterfall/", "ดอยสุเทพ": "/chiang-mai/places/doi-suthep/", "ยี่เป็ง": "/chiang-mai/festivals/yi-peng/", "ฝุ่น": "/chiang-mai/plan/best-time-to-visit/", "ศูนย์ประชุม": "/chiang-mai-convention-centre/", "ร้านอาหาร": "/chiang-mai/food/restaurants/" },
    en: { "Huen Phen": "/en/chiang-mai/food/restaurants/huen-phen/", elephants: "/en/guides/ethical-elephant-sanctuary-chiang-mai/", "doi suthep": "/en/chiang-mai/places/doi-suthep/", "lantern festival": "/en/chiang-mai/festivals/yi-peng/", "burning season": "/en/chiang-mai/plan/best-time-to-visit/", cafes: "/en/chiang-mai/food/cafes/" },
    zh: { "大象": "/zh/guides/ethical-elephant-sanctuary-chiang-mai/", "水灯节": "/zh/chiang-mai/festivals/yi-peng/", "夜市": "/zh/guides/chiang-mai-night-markets/" },
    ja: { "象": "/ja/guides/ethical-elephant-sanctuary-chiang-mai/", "ニマンカフェ": "/ja/chiang-mai/food/cafes/", "ドイ・ステープ": "/ja/chiang-mai/places/doi-suthep/" },
    ru: { "слоны": "/ru/guides/ethical-elephant-sanctuary-chiang-mai/", "где жить": "/ru/chiang-mai/areas/", "водопад": "/ru/chiang-mai/places/siriphum-waterfall/" },
  };
  for (const [lang, cases] of Object.entries(FIRST)) {
    const find = searcher(lang);
    for (const [typed, path] of Object.entries(cases)) assert.equal(find(typed)[0], path, `${lang}: ${typed}`);
  }
  assert.ok(searcher("ru")("Дой Сутхеп").slice(0, 2).includes("/ru/chiang-mai/places/doi-suthep/"));
  assert.deepEqual(searcher("th")("วีซ่า"), []);
});
