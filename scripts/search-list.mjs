#!/usr/bin/env node
// Builds the lists the site search reads (public/assets/search-<lang>.json) from the pages themselves.
// One row per page Google may index: [path, title, line under it, other words, chosen words from src/search-words.json].
// Run after adding a page or changing a page's H1, description or card:  node scripts/search-list.mjs
// `node scripts/search-list.mjs --check` exits 1 if a list doesn't match the pages (npm test checks the same).
import { readFileSync, writeFileSync, globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LANGS = ['th', 'en', 'zh', 'ja', 'ru'];
const root = new URL('../', import.meta.url);
export const listUrl = (lang) => new URL(`public/assets/search-${lang}.json`, root);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const decode = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
  if (hex || dec) return String.fromCodePoint(hex ? Number.parseInt(hex, 16) : Number(dec));
  if (!(name in ENTITIES)) throw new Error(`unknown entity ${all}`);
  return ENTITIES[name];
});
// Inline tags inside a word (line-break helpers) vanish; every other tag separates words.
export const plain = (s) => decode(s.replace(/<(svg|script)\b[\s\S]*?<\/\1>/g, '')
  .replace(/<\/?(?:bdi|wbr|span|b|em|i|strong)\b[^<>]*>/g, '').replace(/<[^<>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const home = (lang) => (lang === 'th' ? '/' : `/${lang}/`);
const inner = (html, cls, tags) => html.match(new RegExp(`class="${cls}"[^>]*>([\\s\\S]*?)</(?:${tags})>`))?.[1];

function cardsOn(html) {
  return [...html.matchAll(/<a\b([^>]*(?:class="[^"]*\bcard\b[^"]*"|data-card)[^>]*)>([\s\S]*?)<\/a>/g)].flatMap(([, attrs, body]) => {
    const href = attrs.match(/href="([^"#]+)"/)?.[1], title = inner(body, 'card-title', 'h\\d|span|b|p|div');
    if (!href || !title) return [];
    return [{ href, title: plain(title), text: plain(inner(body, 'card-text', 'p|span|div') ?? ''), words: plain(body.replace(/<h\d[\s\S]*?<\/h\d>/g, '')) }];
  });
}

// files: { th: { '': html, 'map/': html, … }, en: …, … }
export function buildLists(files, chosen) {
  const cards = {}, pages = {};
  for (const lang of LANGS) {
    cards[lang] = {}; pages[lang] = {};
    for (const path of Object.keys(files[lang]).sort((a, b) => (a < b ? -1 : 1))) {
      const html = files[lang][path];
      // The card on the page's nearest parent hub wins; a card elsewhere is only a fallback.
      for (const card of cardsOn(html)) {
        const near = card.href.startsWith(home(lang) + path) ? path.length : 0, old = cards[lang][card.href];
        if (!old || near > old.near) cards[lang][card.href] = { ...card, near };
      }
      if (/name="robots"[^>]*noindex/.test(html)) continue;
      const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/), description = html.match(/name="description" content="([^"]*)"/);
      if (!h1 || !description) throw new Error(`${lang}/${path}: no h1 or description`);
      pages[lang][path] = { h1: plain(h1[1]), description: decode(description[1]) };
    }
  }
  return Object.fromEntries(LANGS.map((lang) => {
    const paths = Object.keys(pages[lang]).filter(Boolean);
    const rows = paths.map((path) => {
      const { h1, description } = pages[lang][path], card = cards[lang][home(lang) + path];
      // On a section page the H1 says more than its one-word card.
      const section = paths.some((p) => p !== path && p.startsWith(path));
      const title = card && !section ? card.title : h1, text = (card && !section && card.text) || description;
      // A Thai or English name finds the page in every language.
      const names = ['th', 'en'].filter((l) => l !== lang && pages[l][path]).map((l) => pages[l][path].h1);
      const other = [h1, text === description ? '' : description, card?.words ?? '', ...names].filter(Boolean).join(' | ');
      return [home(lang) + path, title, text, other, chosen[`/${path}`] ?? ''];
    });
    // Two pages with one name look the same in the results: the place keeps the name, the other shows its H1.
    const names = rows.map((r) => r[1]), twice = (name) => names.indexOf(name) !== names.lastIndexOf(name);
    rows.forEach((row, i) => { if (twice(names[i]) && !row[0].includes('/places/')) row[1] = pages[lang][paths[i]].h1; });
    return [lang, rows];
  }));
}

export const render = (rows) => `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`;

export function readPages() {
  return Object.fromEntries(LANGS.map((lang) => {
    const cwd = fileURLToPath(new URL(`public/${lang}/`, root));
    return [lang, Object.fromEntries(globSync('**/index.html', { cwd }).map((f) => [f.slice(0, -'index.html'.length), readFileSync(cwd + f, 'utf8')]))];
  }));
}
export const readWords = () => JSON.parse(readFileSync(new URL('src/search-words.json', root), 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'), lists = buildLists(readPages(), readWords());
  for (const lang of LANGS) {
    const out = render(lists[lang]);
    if (!check) writeFileSync(listUrl(lang), out);
    else if (readFileSync(listUrl(lang), 'utf8') !== out) { console.error(`search-${lang}.json is out of date: run node scripts/search-list.mjs`); process.exitCode = 1; }
  }
  console.log(LANGS.map((l) => `${l} ${lists[l].length}`).join(', '));
}
