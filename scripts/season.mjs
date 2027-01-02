#!/usr/bin/env node
// Fill the seasonal band on the five homepages from src/seasons.json, and put the
// next event first on the five festival lists (events that are over go last).
// Usage: node scripts/season.mjs [YYYY-MM-DD]   (default: today in Chiang Mai)
// The first season whose from..until range holds the date is shown; none = one line with the next event.
// A season shown with a drawing needs text.<lang>.note ("Illustration"), printed under the links.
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
    + `<a class="btn season-btn" href="${pre}${season.href}">${esc(t.cta)}</a><div class="season-links">${links}</div>${t.note ? `<small>${esc(t.note)}</small>` : ''}</div></div></section>`;
}

const NEXT = { th: 'งานถัดไป', en: 'Next event', zh: '下一个节庆', ja: '次のイベント', ru: 'Ближайшее событие' };

// Between seasons: one line that links to the next event, read from the sorted festival list.
export function renderNext(listHtml, lang) {
  const card = listHtml.match(/<a class="card" href="([^"]+)".*?<\/a>/s);
  const title = card?.[0].split('class="card-title">')[1]?.split('</span>')[0].replace(/<[^<>]+>/g, '');
  const date = card?.[0].match(/class="cal-date">([^<]*)/)?.[1];
  if (!title || !date) return '';
  return `<section class="wrap"><a class="next-event" href="${card[1]}"><span>${NEXT[lang]}: <b>${title}</b></span><span class="cal-date">${date}</span></a></section>`;
}

export function applySeason(html, block) {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('season markers not found');
  return html.slice(0, a + START.length) + block + html.slice(b);
}

// Cards sorted by event date. datesOf(href) gives { start, end } from that page's own event data.
export function sortFestivals(html, date, datesOf) {
  const cards = html.match(/<a class="card" href="[^"]+".*?<\/a>/gs) || [];
  if (cards.length < 2) return html;
  // A card without its own event dates (e.g. a festival section on a place page) keeps the hand-made order.
  if (cards.some((c) => !datesOf(c.match(/href="([^"]+)"/)[1]).start)) return html;
  const key = (card) => {
    const { start = '9999', end = start } = datesOf(card.match(/href="([^"]+)"/)[1]);
    return `${end < date ? 1 : 0} ${start}`;
  };
  const sorted = cards.map((c) => [key(c), c]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((x) => x[1]);
  let i = 0;
  return html.replace(/<a class="card" href="[^"]+".*?<\/a>/gs, () => sorted[i++]);
}

function eventDates(href, lang) {
  href = href.split('#')[0];
  const file = new URL(`public/${lang}${lang === 'th' ? href : href.slice(lang.length + 1)}index.html`, root);
  const page = readFileSync(file, 'utf8');
  return { start: page.match(/"startDate":"([\d-]+)/)?.[1], end: page.match(/"endDate":"([\d-]+)/)?.[1] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const date = process.argv[2] || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`bad date: ${date}`);
  const season = pickSeason(JSON.parse(readFileSync(new URL('src/seasons.json', root), 'utf8')), date);
  for (const lang of LANGS) {
    const list = new URL(`public/${lang}/chiang-mai/festivals/index.html`, root);
    const sorted = sortFestivals(readFileSync(list, 'utf8'), date, (href) => eventDates(href, lang));
    writeFileSync(list, sorted);
    const file = new URL(`public/${lang}/index.html`, root);
    const block = season ? renderSeason(season, lang) : renderNext(sorted, lang);
    writeFileSync(file, applySeason(readFileSync(file, 'utf8'), block));
  }
  console.log(`${date}: ${season ? season.id : 'no season'}`);
}
