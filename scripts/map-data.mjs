#!/usr/bin/env node
// Fill the map pages (/map/ in five languages) from the pages they point to: the pins
// (<script id="map-data">) and the folded list under the map. Coordinates and the directions
// link come from each place's own page; name, line, picture and area from its card on the list
// page. Texts that live nowhere else are in src/map.json.
// Run after adding, removing or renaming a place, restaurant, cafe or hotel page:
//   node scripts/map-data.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LANGS = ['th', 'en', 'zh', 'ja', 'ru'];
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const cfg = JSON.parse(readFileSync(new URL('../src/map.json', import.meta.url), 'utf8'));

// Category: the folder its pages are in and the list page with its cards.
export const CATS = {
  places: { dir: '/chiang-mai/places/', hub: '/chiang-mai/places/' },
  food: { dir: '/chiang-mai/food/restaurants/', hub: '/chiang-mai/food/restaurants/' },
  cafe: { dir: '/chiang-mai/food/cafes/', hub: '/chiang-mai/food/cafes/', also: { '/cafes-near-rajapruek/': 'maehia' } },
  stay: { dir: '/chiang-mai/stay/', hub: '/chiang-mai/areas/' },
};
const START = '<!--map-list-->', END = '<!--/map-list-->';

const text = (s) => s.replace(/<[^<>]*>/g, '').replaceAll('&quot;', '"').replaceAll(/&#(?:39|x27);/g, "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').trim();
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
export const read = (lang, path) => readFileSync(`${PUBLIC}${lang}${path}index.html`, 'utf8');

// Every page that must have a pin, per category, as language-free paths.
export function pagesOf(cat) {
  const { dir, also = {} } = CATS[cat];
  const own = readdirSync(`${PUBLIC}th${dir}`, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `${dir}${e.name}/`);
  const more = cat === 'places' ? cfg.groups.flatMap((g) => g.pages).filter((p) => !p.startsWith(dir)) : Object.keys(also);
  return [...own, ...more];
}

export function coordsOf(html) {
  const m = html.match(/"latitude":([\d.]+),"longitude":([\d.]+)/);
  return m && [Number(m[1]), Number(m[2])];
}

function cardsOf(html, pre) {
  const cards = new Map();
  for (const [card, href, cats] of html.matchAll(/<a class="card" href="([^"]+)" data-cat="([^"]*)">.*?<\/a>/gs)) {
    const top = [...(card.match(/<div class="card-top">(.*?)<\/div>/s)?.[1] ?? '').matchAll(/<span>((?:<span[^>]*>[^<]*<\/span>|[^<])*)<\/span>/g)].map((m) => text(m[1]));
    cards.set(href.slice(pre.length), {
      name: text(card.match(/class="card-title">(.*?)<\/span>/s)[1]),
      text: text(card.match(/class="card-text">(.*?)<\/p>/s)[1]),
      img: card.match(/<img src="([^"]+)"/)[1],
      note: top[1] ?? '',
      cats: cats.split(' '),
    });
  }
  return cards;
}

// The area buttons of a list page, in their order there: [["oldcity", "Old City"], ...]
function areasOf(html) {
  const rows = html.match(/<div class="pills filter".*?<\/div>/gs);
  return [...rows[1].matchAll(/data-filter="([^"]+)"[^>]*>([^<]*?) \d+</g)].map((m) => [m[1], text(m[2])]).filter(([id]) => id !== 'all');
}

export function build(lang) {
  const pre = lang === 'th' ? '' : `/${lang}`;
  const hubs = Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, read(lang, c.hub)]));
  const cards = Object.fromEntries(Object.entries(hubs).map(([k, html]) => [k, cardsOf(html, pre)]));
  // What a card says about its picture ("Illustration", "Example dish", "Taken here"); other small print is not about the picture.
  const notes = new Set([...cards.food.values()].map((c) => c.note));
  const pins = [], lists = [];
  for (const [cat, { also = {} }] of Object.entries(CATS)) {
    const groups = cat === 'places'
      ? cfg.groups.map((g) => ({ name: g.name[lang], pages: g.pages }))
      : areasOf(hubs[cat]).map(([id, name]) => ({ name, pages: [...[...cards[cat]].filter(([p, c]) => c.cats.includes(id)).map(([p]) => p), ...Object.keys(also).filter((p) => also[p] === id)] }));
    const want = new Set(pagesOf(cat)), done = new Set();
    for (const g of groups) {
      g.pages = g.pages.filter((p) => want.has(p) && !done.has(p) && done.add(p));
      g.items = g.pages.map((p) => {
        const c = cards[cat].get(p) ?? cards.places.get(p) ?? { note: '', ...cfg.extra[p]?.[lang] };
        const page = read(lang, p), ll = coordsOf(page);
        const go = page.match(/href="(https:\/\/www\.google\.com\/maps\/dir\/\?api=1&amp;destination=[^"]+)"/)?.[1];
        if (!c.name || !ll || !go) throw new Error(`${lang}${p}: ${!c.name ? 'no card on the list page' : !ll ? 'no coordinates' : 'no directions link'}`);
        if (c.img.startsWith('/') && !existsSync(PUBLIC + c.img)) throw new Error(`${lang}${p}: missing ${c.img}`);
        const pin = { cat, ll, name: c.name, text: c.text, img: c.img, url: pre + p, go: text(go) };
        if (notes.has(c.note) && c.note) pin.note = c.note;
        pins.push(pin);
        return pin;
      });
    }
    const missing = [...want].filter((p) => !done.has(p));
    if (missing.length) throw new Error(`${lang}: not in any area group: ${missing.join(' ')}`);
    lists.push({ cat, count: done.size, groups: groups.filter((g) => g.items.length) });
  }
  const pick = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v[lang]]));
  const data = {
    center: pre + cfg.center, area: cfg.area, areaLabel: cfg.areaLabel[lang], cats: pick(cfg.cats), ui: pick(cfg.ui),
    landmarks: cfg.landmarks.map((l) => ({ ll: l.ll, name: l.name[lang], info: l.info[lang] })), pins,
  };
  return { data, lists };
}

export function apply(html, { data, lists }) {
  const icon = (cat) => html.match(new RegExp(`data-mapcat="${cat}"[^>]*>(<svg.*?</svg>)`))[1];
  const list = lists.map(({ cat, count, groups }) => `<details><summary>${icon(cat)}<span>${esc(data.cats[cat])}</span> <span class="n">${count}</span></summary><div class="map-areas">`
    + groups.map((g) => `<div><h3>${esc(g.name)}</h3><ul>${g.items.map((p) => `<li><a href="${p.url}">${esc(p.name)}</a></li>`).join('')}</ul></div>`).join('')
    + '</div></details>').join('\n');
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('map list markers not found');
  html = html.slice(0, a + START.length) + '\n' + list + '\n' + html.slice(b);
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return html.replace(/(<script type="application\/json" id="map-data">).*?(<\/script>)/s, (m, x, y) => x + json + y);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const lang of LANGS) {
    const built = build(lang), file = `${PUBLIC}${lang}/map/index.html`;
    writeFileSync(file, apply(readFileSync(file, 'utf8'), built));
    console.log(`${lang}: ${built.data.pins.length} pins (${built.lists.map((l) => `${l.cat} ${l.count}`).join(', ')})`);
  }
}
