#!/usr/bin/env node
// Fill the seasonal band on the five homepages from src/seasons.json.
// Usage: node scripts/season.mjs [YYYY-MM-DD]   (default: today in Chiang Mai)
// The first season whose from..until range holds the date is shown; none = the band is removed.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LANGS = ['th', 'en', 'zh', 'ja', 'ru'];
const START = '<!--season-->', END = '<!--/season-->';
const root = new URL('../', import.meta.url);

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

export function pickSeason(seasons, date) {
  return seasons.find((s) => s.from <= date && date <= s.until);
}

export function renderSeason(season, lang) {
  if (!season) return '';
  const t = season.text[lang], pre = lang === 'th' ? '' : `/${lang}`;
  const links = season.links.map((h, i) => `<a href="${pre}${h}">${esc(t.links[i])}</a>`).join('');
  return `<section class="wrap" aria-labelledby="season-title"><div class="season season-${season.id}">`
    + `<div class="season-img"><img src="/img/${season.img}-640.webp" srcset="/img/${season.img}-640.webp 640w, /img/${season.img}-1200.webp 1200w" sizes="(max-width: 760px) 100vw, 50vw" alt="${esc(t.alt)}" loading="lazy" decoding="async"></div>`
    + `<div class="season-body"><span class="season-kicker">${esc(t.kicker)}</span><p class="season-date">${esc(t.date)}</p>`
    + `<h2 id="season-title">${esc(t.title)}</h2><p>${esc(t.body)}</p>`
    + `<a class="btn season-btn" href="${pre}${season.href}">${esc(t.cta)}</a><div class="season-links">${links}</div></div></div></section>`;
}

export function applySeason(html, block) {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('season markers not found');
  return html.slice(0, a + START.length) + block + html.slice(b);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const date = process.argv[2] || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`bad date: ${date}`);
  const season = pickSeason(JSON.parse(readFileSync(new URL('src/seasons.json', root), 'utf8')), date);
  for (const lang of LANGS) {
    const file = new URL(`public/${lang}/index.html`, root);
    writeFileSync(file, applySeason(readFileSync(file, 'utf8'), renderSeason(season, lang)));
  }
  console.log(`${date}: ${season ? season.id : 'no season'}`);
}
