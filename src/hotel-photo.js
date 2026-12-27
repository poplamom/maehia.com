// /hotel-photo/?h=<hotel>&w=<width>: tells a hotel page which Google Maps photo to show in its banner.
// The key stays here (Worker secret GOOGLE_PLACES_KEY). Without a photo (no key, daily cap reached,
// Google down) the answer is 204 and the page keeps its own picture.
// Google's rules: photo names and photos may not be stored, so nothing here is cached.
// developers.google.com/maps/documentation/places/web-service/place-photos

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

// EEA, UK and Switzerland keep the site's own picture, so nothing about those visitors reaches Google.
const NO_GOOGLE = new Set(("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
  "IS LI NO GB CH XX T1").split(" "));

const API = "https://places.googleapis.com/v1/";
const WIDTHS = [800, 1600];

export async function hotelPhoto(request, url, key, secure, get = fetch) {
  const headers = secure({ "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" });
  const none = (status) => new Response(null, { status, headers });
  const place = Object.hasOwn(PLACES, url.searchParams.get("h")) && PLACES[url.searchParams.get("h")];
  if (!place) return none(404);
  // Every photo counts against a small daily cap, so only our own pages may ask for one.
  if (request.method !== "GET" || request.headers.get("sec-fetch-site") !== "same-origin") return none(403);
  if (!key || NO_GOOGLE.has(request.cf?.country ?? "XX")) return none(204);
  const width = WIDTHS.find((w) => w >= Number(url.searchParams.get("w"))) ?? WIDTHS.at(-1);
  try {
    const ask = async (path, extra) => {
      const res = await get(API + path, { headers: { "x-goog-api-key": key, ...extra }, signal: AbortSignal.timeout(4000) });
      if (!res.ok) throw new Error(`Places API answered ${res.status}`);
      return res.json();
    };
    const [photo] = (await ask(`places/${place}`, { "x-goog-fieldmask": "photos" })).photos ?? [];
    if (!photo) return none(204);
    const { photoUri } = await ask(`${photo.name}/media?maxWidthPx=${width}&skipHttpRedirect=true`);
    const [by] = photo.authorAttributions ?? [];
    return new Response(JSON.stringify({ src: photoUri, link: photo.googleMapsUri, by: by && { name: by.displayName, link: by.uri, face: by.photoUri } }), { headers });
  } catch (e) {
    console.warn(e.message);
    return none(204);
  }
}
