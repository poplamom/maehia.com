// Keeps the "Other articles" list at the end of every guide in sync.
//
// Source of truth, per language:
//   - which guides exist and their order: the cards on public/<lang>/guides/index.html
//   - each link's text: the <h1> of that guide's page
// Every guide lists all other guides of its language, in index order.
//
//   node scripts/guide-links.mjs          rewrite the lists in place
//   node scripts/guide-links.mjs --check  exit 1 if any list is out of date
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
export const LANGS = ["th", "en", "zh", "ja", "ru"];
const prefix = (lang) => (lang === "th" ? "" : `/${lang}`);

// <h2 class="…">Other articles</h2><div class="is-6c82f20">…links…</div>
const BLOCK = /(<h2 class="is-[0-9a-f]+">[^<]*<\/h2><div class="is-6c82f20">)(.*?)(<\/div>)/s;

export function guideOrder(indexHtml, lang) {
  const base = `${prefix(lang)}/guides/`;
  // Cards only: the page also links to guides from its text above the cards.
  const re = new RegExp(`<a class="card" href="${base.replace(/\//g, "\\/")}([a-z0-9-]+)\\/"`, "g");
  const seen = [];
  for (const m of indexHtml.matchAll(re)) if (!seen.includes(m[1])) seen.push(m[1]);
  return seen;
}

export function guideTitle(html) {
  const start = html.indexOf("<h1");
  const open = html.indexOf(">", start + 3);
  const end = html.indexOf("</h1>", open + 1);
  if (start === -1 || open === -1 || end === -1) throw new Error("guide page has no <h1>");
  return stripTags(html.slice(open + 1, end)).trim();
}

// Removes every "<…>" tag (at least one character inside), without a regex.
function stripTags(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    if (lt === -1) break;
    const gt = text.indexOf(">", lt + 1);
    if (gt === -1) break;
    if (gt === lt + 1) {
      out += text.slice(i, gt);
      i = gt;
    } else {
      out += text.slice(i, lt);
      i = gt + 1;
    }
  }
  return out + text.slice(i);
}

export function renderLinks(lang, slugs, titles, self) {
  return slugs
    .filter((s) => s !== self)
    .map((s) => `<a href="${prefix(lang)}/guides/${s}/">${titles[s]}</a>`)
    .join("");
}

export function syncLanguage(lang) {
  const dir = path.join(ROOT, lang, "guides");
  const slugs = guideOrder(readFileSync(path.join(dir, "index.html"), "utf8"), lang);
  const pages = {};
  const titles = {};
  for (const s of slugs) {
    const f = path.join(dir, s, "index.html");
    if (!existsSync(f)) throw new Error(`${lang}: guides index links to missing guide ${s}`);
    pages[s] = readFileSync(f, "utf8");
    titles[s] = guideTitle(pages[s]);
  }
  const changed = [];
  for (const s of slugs) {
    const html = pages[s];
    if (!BLOCK.test(html)) throw new Error(`${lang}/${s}: no "other articles" block`);
    const next = html.replace(BLOCK, (_, open, _old, close) => open + renderLinks(lang, slugs, titles, s) + close);
    if (next !== html) changed.push({ file: path.join(dir, s, "index.html"), html: next });
  }
  return changed;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const check = process.argv.includes("--check");
  const changed = LANGS.flatMap(syncLanguage);
  if (check) {
    for (const c of changed) console.error(`out of date: ${path.relative(ROOT, c.file)}`);
    if (changed.length) {
      console.error("Run: node scripts/guide-links.mjs");
      process.exit(1);
    }
    console.log("guide links up to date");
  } else {
    for (const c of changed) writeFileSync(c.file, c.html);
    console.log(`updated ${changed.length} guide pages`);
  }
}
