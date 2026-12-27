import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, CATS, apply, build, coordsOf, pagesOf, read } from '../scripts/map-data.mjs';

const dataOf = (html) => JSON.parse(html.match(/<script type="application\/json" id="map-data">(.*?)<\/script>/s)[1]);

test('every place, restaurant, cafe and hotel page has one pin, at the coordinates on that page', () => {
  for (const lang of LANGS) {
    const { pins } = dataOf(read(lang, '/map/')), pre = lang === 'th' ? '' : `/${lang}`;
    const want = Object.keys(CATS).flatMap((c) => pagesOf(c).map((p) => `${pre}${p} ${c}`)).sort();
    assert.deepEqual(pins.map((p) => `${p.url} ${p.cat}`).sort(), want, `${lang}: run node scripts/map-data.mjs`);
    for (const p of pins) assert.deepEqual(p.ll, coordsOf(read(lang, p.url.slice(pre.length))), `${p.url}: run node scripts/map-data.mjs`);
    assert.equal(new Set(pins.map((p) => String(p.ll))).size, pins.length, `${lang}: two pins on one spot`);
  }
});

test('map pages match their sources (run node scripts/map-data.mjs)', () => {
  for (const lang of LANGS) {
    const html = read(lang, '/map/');
    assert.ok(apply(html, build(lang)) === html, `${lang}/map/ is out of date`);
  }
});
