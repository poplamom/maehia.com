// /google-photo/?h=<hotel>&l=<lang>: the only page that runs Google's code.
// Hotel pages show it in an iframe, so their own strict CSP does not need Google's hosts.
// Google asks for 'unsafe-eval' and a nonce: developers.google.com/maps/documentation/javascript/content-security-policy

// Browser keys are public. This one only works on maehia.com and has a daily cap in Google Cloud.
export const KEY = "AIzaSyAlfndlLizVYgkcjHyyrjeuu4UWNd6CTzs";
// Hotel page slug -> Google place ID (the only Google Maps data the terms let us keep for good).
export const PLACES = {
  "137-pillars-house": "ChIJfRzfKbA62jAR_EzhsXTmMY4",
  "anantara": "ChIJT-F9SKg62jARLeYUQc3AwcE",
  "b2-chang-phueak-gate": "ChIJ0evgtbY72jARsIAKToI7fxc",
  "dusit-princess": "ChIJJRM6TKY62jARaa_TrXxkpF4",
  "eastin-tan": "ChIJExSqGmU62jARf8sD5H7yeBE",
  "four-seasons": "ChIJtfd_KO862jARHpyH167m98M",
  "hotel-m": "ChIJHSUTk5s62jARfNe1YlCRbNc",
  "intercontinental-mae-ping": "ChIJ1_yvEys72jARKyMakNIdEAM",
  "marriott": "ChIJi9NlQ6Y62jARRF-4BONCoPU",
  "melia": "ChIJ003nVK472jAR366QO3FQtE0",
  "mercure": "ChIJa9v8BK862jARLIW_OFD8eXw",
  "movenpick-suriwongse": "ChIJDUtknBYw2jARx95GKtkWue0",
  "pingviman": "ChIJ-Ubvbp062jAR2maXA3YrDbI",
  "por-santitham": "ChIJJb5RNZI62jARB0xtBYTIzto",
  "proud-phu-fah": "ChIJDyKXczVH2jARzOovCAhz348",
  "rachamankha": "ChIJle2FVps62jARwFyZ2OFBMao",
  "rarin-jinda": "ChIJcWRwt6862jARWg7h4vbkQYE",
  "raya-heritage": "ChIJieYgBzM82jARGOIe2G6_Bbo",
  "shangri-la": "ChIJa6MKTwgw2jAR87UK8NeGSPM",
  "smile-lanna": "ChIJiRZrvo8x2jARCKrpw7jbIjY",
  "tamarind-village": "ChIJSZfql5g62jARmEB8luWeFTs",
  "travelodge-nimman": "ChIJ-RvzX5k62jARFj62oIy-YNo",
  "u-nimman": "ChIJA7SL42E62jARIlkSgM1kXaY",
  "wintree-city-resort": "ChIJ54c4-PE62jARUQscxX3RRO8",
};

// EEA, UK and Switzerland: Google's consent policy applies there, so visitors get a link instead.
const LINK_ONLY = new Set(("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
  "IS LI NO GB CH XX T1").split(" "));

const TEXT = {
  th: ["ดูรูปใน Google Maps", "ข้อกำหนดของ Google Maps", "ความเป็นส่วนตัวของ Google"],
  en: ["See photos on Google Maps", "Google Maps terms", "Google privacy policy"],
  zh: ["在 Google 地图上查看照片", "Google 地图条款", "Google 隐私权政策"],
  ja: ["Google マップで写真を見る", "Google マップの利用規約", "Google プライバシーポリシー"],
  ru: ["Фото на Google Картах", "Условия Google Карт", "Конфиденциальность Google"],
};

export const frameCsp = (nonce) =>
  `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-eval' blob:; ` +
  `style-src 'nonce-${nonce}' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; ` +
  "img-src data: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com; " +
  "connect-src data: blob: https://*.googleapis.com https://*.google.com https://*.gstatic.com; " +
  "frame-src https://*.google.com; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'; " +
  "frame-ancestors 'self'; upgrade-insecure-requests";

// The frame is ours and same-origin, so it sets its own height on the hotel page.
const FIT = `const fit = () => { if (frameElement) frameElement.style.height = document.querySelector("main").offsetHeight + "px"; };
new ResizeObserver(fit).observe(document.querySelector("main"));`;

const loader = (key, lang) => `
const fail = () => document.body.classList.add("off");
window.gm_authFailure = fail;
window.ready = async () => {
  try {
    await google.maps.importLibrary("places");
    const el = document.querySelector("gmp-place-details-compact");
    el.addEventListener("gmp-error", fail);
    el.addEventListener("gmp-load", () => document.body.classList.add("on"));
  } catch { fail(); }
};
const s = document.createElement("script");
s.src = "https://maps.googleapis.com/maps/api/js?key=${key}&v=weekly&loading=async&language=${lang}&region=TH&callback=ready";
s.onerror = fail;
document.head.append(s);`;

export function googlePhoto(url, country, secure, { key = KEY, places = PLACES } = {}) {
  const slug = url.searchParams.get("h") || "";
  const lang = url.searchParams.get("l") || "th";
  const id = Object.hasOwn(places, slug) && places[slug];
  const text = Object.hasOwn(TEXT, lang) && TEXT[lang];
  const nonce = crypto.randomUUID();
  const headers = secure({
    "content-type": "text/html; charset=utf-8",
    "content-security-policy": frameCsp(nonce),
    "x-frame-options": "SAMEORIGIN",
    // no-transform: keeps Cloudflare from adding its analytics script, which the nonce would block.
    "cache-control": "no-store, no-transform",
    "x-robots-tag": "noindex",
  });
  if (!id || !text) return new Response("Not found", { status: 404, headers });

  const live = key && !LINK_ONLY.has(country || "XX");
  const [see, terms, privacy] = text;
  const link = "https://www.google.com/maps/search/?api=1&query=hotel&query_place_id=" + encodeURIComponent(id);
  const ext = 'target="_blank" rel="noopener"';
  return new Response(`<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Google Maps</title>
<style nonce="${nonce}">
body{margin:0;font:14px/1.5 system-ui,sans-serif;color:#26352c}
a{color:#1f5c3a}
.see{display:none;padding:12px 0;font-size:16px}
.off .see{display:block}.off #box{display:none}
gmp-place-details-compact{box-sizing:border-box;width:100%;max-width:500px}
main{overflow:hidden}
p{margin:6px 0 0;font-size:13px}
</style></head><body class="${live ? "" : "off"}">
<main><div id="box">${live ? `<gmp-place-details-compact orientation="vertical"><gmp-place-details-place-request place="${id}"></gmp-place-details-place-request><gmp-place-media lightbox-preferred></gmp-place-media><gmp-place-attribution light-scheme-color="black" dark-scheme-color="white"></gmp-place-attribution></gmp-place-details-compact>` : ""}</div>
<a class="see" href="${link}" ${ext}>${see}</a>
<p><a href="https://maps.google.com/help/terms_maps/" ${ext}>${terms}</a> · <a href="https://policies.google.com/privacy" ${ext}>${privacy}</a></p></main>
<script nonce="${nonce}">${FIT}${live ? loader(key, lang === "zh" ? "zh-CN" : lang) : ""}</script>
</body></html>`, { headers });
}
