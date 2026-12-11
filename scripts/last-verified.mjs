#!/usr/bin/env node
// Puts the "last verified" line on every page from one data file.
//
//   data/last-verified.json   one entry per page path (same date for all 5 languages):
//     "/royal-park-rajapruek/": { "group": "1", "verified": "2026-12-14", "note": "" }
//   "verified" is the date the owner last checked the page against the real place.
//   Leave it null until then: the page gets [ต้องยืนยัน] instead of a date.
//
// Usage:
//   node scripts/last-verified.mjs            check that every page matches the data file (CI)
//   node scripts/last-verified.mjs --write    rewrite the pages from the data file
//   node scripts/last-verified.mjs --list     print the checklist (Markdown) grouped by area
//   node scripts/last-verified.mjs --csv      print the checklist as CSV
//
// When a page has a JSON-LD dateModified older than its verified date, --write moves
// dateModified (and the visible "Updated" line) up to the verified date, so the two match
// as VISION.md asks. It never moves them back.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("../public/", import.meta.url).pathname;
const DATA = new URL("../data/last-verified.json", import.meta.url).pathname;
export const MARKER = "[ต้องยืนยัน]";
export const LANGS = ["th", "en", "zh", "ja", "ru"];

const MONTHS = {
  th: ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};

// Same date style as the existing "Updated" lines on each language's pages.
export function formatDate(iso, lang) {
  const [y, m, d] = iso.split("-").map(Number);
  switch (lang) {
    case "th": return `${d} ${MONTHS.th[m - 1]} ${y + 543}`;
    case "ru": return `${d} ${MONTHS.ru[m - 1]} ${y}`;
    case "zh":
    case "ja": return `${y}年${m}月${d}日`;
    default: return `${d} ${MONTHS.en[m - 1]} ${y}`;
  }
}

const LABEL = {
  th: "ตรวจสอบข้อมูลล่าสุด",
  en: "Last verified",
  zh: "最近核实",
  ja: "最終確認日",
  ru: "Последняя проверка",
};
const SEP = { th: ": ", en: ": ", ru: ": ", zh: "：", ja: "：" };

const START = "<!-- last-verified -->";
const END = "<!-- /last-verified -->";
const BLOCK = /<!-- last-verified -->[\s\S]*?<!-- \/last-verified -->/;
const FOOTER = '<footer class="ftr"';

export function block(lang, verified, showPending = false) {
  const value = verified ? formatDate(verified, lang) : MARKER;
  const hidden = verified || showPending ? "" : " hidden";
  return `${START}<div class="wrap last-verified" data-last-verified="${verified ?? ""}"${hidden}>${LABEL[lang]}${SEP[lang]}${value}</div>${END}`;
}

// Returns the page with the block in place (before the footer) and, when verified is
// newer, dateModified and the visible "Updated" date moved up to it.
export function apply(html, lang, verified, showPending = false) {
  const b = block(lang, verified, showPending);
  let out = BLOCK.test(html) ? html.replace(BLOCK, () => b) : html.replace(FOOTER, () => b + FOOTER);
  if (!out.includes(b)) throw new Error("no footer to put the last-verified line before");
  const mod = out.match(/"dateModified":"(\d{4}-\d{2}-\d{2})"/);
  if (verified && mod && mod[1] < verified) {
    out = out.replaceAll(`"dateModified":"${mod[1]}"`, `"dateModified":"${verified}"`);
    out = out.replace(/(<div class="meta">[^<]*)/, (m) => m.replace(formatDate(mod[1], lang), formatDate(verified, lang)));
  }
  return out;
}

// public/en/map/index.html -> { lang: "en", key: "/map/" }; Thai and /credits/ have no prefix.
export function pageKey(file, root = ROOT) {
  const p = "/" + relative(root, file).split(sep).join("/").replace(/index\.html$/, "");
  const m = p.match(/^\/(th|en|zh|ja|ru)(\/.*)$/);
  return m ? { lang: m[1], key: m[2] } : { lang: "en", key: p };
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const f = join(dir, name);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (name === "index.html") out.push(f);
  }
  return out;
}

export function loadData(path = DATA) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  for (const [key, e] of Object.entries(data.pages)) {
    if (e.verified !== null && !/^\d{4}-\d{2}-\d{2}$/.test(e.verified ?? ""))
      throw new Error(`${key}: "verified" must be null or YYYY-MM-DD, got ${JSON.stringify(e.verified)}`);
    if (e.verified && Number.isNaN(Date.parse(e.verified))) throw new Error(`${key}: ${e.verified} is not a real date`);
  }
  return data;
}

export function run({ write = false, root = ROOT, data = loadData() } = {}) {
  const problems = [];
  const seen = new Set();
  for (const file of walk(root)) {
    const { lang, key } = pageKey(file, root);
    const entry = data.pages[key];
    if (!entry) { problems.push(`${key}: missing from data/last-verified.json`); continue; }
    seen.add(key);
    const html = readFileSync(file, "utf8");
    const next = apply(html, lang, entry.verified, data.showPending);
    if (next !== html) {
      if (write) writeFileSync(file, next);
      else problems.push(`${relative(root, file)}: out of date, run node scripts/last-verified.mjs --write`);
    }
  }
  for (const key of Object.keys(data.pages)) if (!seen.has(key)) problems.push(`${key}: in data file but no page`);
  return problems;
}

function checklist(data, csv) {
  const rows = Object.entries(data.pages).map(([key, e]) => ({ key, ...e }));
  if (csv) {
    const q = (s) => `"${String(s ?? "").replaceAll('"', '""')}"`;
    const lines = ["group,group_name,page,title,km_from_rajapruek,verified,th_url,en_url"];
    for (const r of rows)
      lines.push([r.group, data.groups[r.group], r.key, r.title, r.km ?? "", r.verified ?? "", `https://maehia.com${r.key}`, r.key === "/credits/" ? "" : `https://maehia.com/en${r.key}`].map(q).join(","));
    return lines.join("\n");
  }
  const done = rows.filter((r) => r.verified).length;
  let md = `# รายการหน้าที่ต้องตรวจสอบ\n\nสร้างจาก \`data/last-verified.json\` ด้วย \`node scripts/last-verified.mjs --list\`. ตรวจแล้ว ${done} จาก ${rows.length} หน้า (แต่ละหน้ามี 5 ภาษา ใช้วันที่เดียวกัน)\n`;
  for (const [g, name] of Object.entries(data.groups)) {
    const rs = rows.filter((r) => r.group === g);
    md += `\n## ${g}. ${name} (${rs.length} หน้า)\n\n| | หน้า | กม. จากราชพฤกษ์ | ตรวจล่าสุด |\n|---|---|---|---|\n`;
    for (const r of rs) md += `| ${r.verified ? "✅" : "⬜"} | [${r.title}](https://maehia.com${r.key}) \`${r.key}\` | ${r.km ?? "–"} | ${r.verified ?? MARKER} |\n`;
  }
  return md;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = loadData();
  if (process.argv.includes("--list") || process.argv.includes("--csv")) {
    console.log(checklist(data, process.argv.includes("--csv")));
  } else {
    const write = process.argv.includes("--write");
    const problems = run({ write, data });
    for (const p of problems) console.error(p);
    if (problems.length) process.exit(1);
    console.log(write ? "Pages updated from data/last-verified.json" : "All pages match data/last-verified.json");
  }
}
