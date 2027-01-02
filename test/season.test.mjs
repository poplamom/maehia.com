import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { LANGS, pickSeason, renderSeason, applySeason, sortFestivals, renderNext } from '../scripts/season.mjs';

const seasons = JSON.parse(readFileSync(new URL('../src/seasons.json', import.meta.url), 'utf8'));

test('a season shows from its first to its last day only', () => {
  const s = [{ id: 'a', from: '2027-01-02', until: '2027-01-04' }];
  assert.equal(pickSeason(s, '2027-01-01'), undefined);
  assert.equal(pickSeason(s, '2027-01-02').id, 'a');
  assert.equal(pickSeason(s, '2027-01-04').id, 'a');
  assert.equal(pickSeason(s, '2027-01-05'), undefined);
});

test('every season has all languages and links to pages that exist', () => {
  for (const s of seasons) for (const lang of LANGS) {
    assert.equal(s.text[lang].links.length, s.links.length, `${s.id} ${lang}`);
    for (const h of [s.href, ...s.links]) {
      assert.ok(existsSync(new URL(`../public/${lang}${h}index.html`, import.meta.url)), `${lang}${h}`);
    }
    assert.ok(renderSeason(s, lang).includes(s.text[lang].date));
  }
});

test('the winter fair gives way to the flower festival, and a drawing is labelled', () => {
  assert.equal(pickSeason(seasons, '2027-01-02').id, 'winterfair');
  assert.equal(pickSeason(seasons, '2027-01-22').id, 'winterfair');
  assert.equal(pickSeason(seasons, '2027-01-23').id, 'flower');
  for (const s of seasons.filter((x) => x.img.includes('art'))) for (const lang of LANGS) {
    assert.ok(s.text[lang].note && renderSeason(s, lang).includes(`>${s.text[lang].note}<`), `${s.id} ${lang}`);
  }
});

test('no season empties the band and keeps the markers', () => {
  const html = 'x<!--season-->old<!--/season-->y';
  assert.equal(applySeason(html, renderSeason(undefined, 'th')), 'x<!--season--><!--/season-->y');
});

test('all five homepages carry the markers', () => {
  for (const lang of LANGS) {
    const html = readFileSync(new URL(`../public/${lang}/index.html`, import.meta.url), 'utf8');
    assert.doesNotThrow(() => applySeason(html, ''));
  }
});

test('festival lists show the next event first and finished ones last', () => {
  const card = (h) => `<a class="card" href="/${h}/"><b>${h}</b></a>`;
  const dates = { '/old/': { start: '2026-11-24', end: '2026-11-25' }, '/later/': { start: '2027-04-13' }, '/now/': { start: '2026-12-29', end: '2026-12-31' } };
  const html = `<p>x</p>${card('old')}${card('later')}${card('now')}<p>y</p>`;
  assert.equal(sortFestivals(html, '2026-12-30', (h) => dates[h]), `<p>x</p>${card('now')}${card('later')}${card('old')}<p>y</p>`);
});

test('between seasons the homepage names the next event and links to it', () => {
  const list = '<a class="card" href="/en/x/"><span class="cal-date">12–14 Feb 2027</span><span class="card-title">Flower Festival</span><p>t</p></a>';
  const out = renderNext(list, 'en');
  assert.match(out, /href="\/en\/x\/"/);
  assert.match(out, /Next event: <b>Flower Festival<\/b>/);
  assert.match(out, /12–14 Feb 2027/);
  assert.equal(renderNext('<p>none</p>', 'en'), '');
});

test('festival lists keep their order when a card has no event dates', () => {
  const card = (h) => `<a class="card" href="/${h}/">${h}</a>`;
  const html = `${card('later')}${card('nodate')}${card('now')}`;
  const dates = { '/later/': { start: '2027-04-13' }, '/nodate/': {}, '/now/': { start: '2027-01-08' } };
  assert.equal(sortFestivals(html, '2027-01-01', (h) => dates[h]), html);
});
