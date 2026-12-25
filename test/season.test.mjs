import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { LANGS, pickSeason, renderSeason, applySeason } from '../scripts/season.mjs';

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
