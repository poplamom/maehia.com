// maehia.com Worker
// Thai pages live under public/th/ and are served at the site root (no prefix).
// Other languages (/en/ /zh/ /ja/ /ru/), /assets/, /img/ and /credits/ are served as-is.

const VERIFY = {
  "/google14b366cfc7e9571d.html": "google-site-verification: google14b366cfc7e9571d.html",
};

const PASS = ["/en/", "/zh/", "/ja/", "/ru/", "/assets/", "/img/", "/credits/"];

const isFile = (p) => /\.[a-z0-9]+$/i.test(p);

export function route(path) {
  if (path === "/th" || path.startsWith("/th/")) return { redirect: path.slice(3) || "/" };
  if (path.endsWith("/index.html")) return { redirect: path.slice(0, -"index.html".length) };
  if (PASS.some((p) => path === p.slice(0, -1) || path.startsWith(p)) || (isFile(path) && !path.slice(1).includes("/"))) {
    return { asset: path };
  }
  if (!path.endsWith("/") && !isFile(path)) return { redirect: path + "/" };
  return { asset: "/th" + path };
}

const prefersThai = (request) =>
  (request.headers.get("accept-language") || "").toLowerCase().split(",")[0].startsWith("th");

const hasThaiCookie = (request) =>
  (request.headers.get("cookie") || "").split(";").some((c) => c.trim() === "lang=th");

const isCrawler = (request) =>
  /googlebot|bingbot|duckduckbot|baiduspider|yandex|applebot|slurp|facebookexternalhit|twitterbot|linkedinbot/i.test(
    request.headers.get("user-agent") || "",
  );

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (VERIFY[path]) {
      return new Response(VERIFY[path], {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
      });
    }

    if (path === "/") {
      // Thai language switcher links to /?lang=th: remember the choice and go back to /.
      if (url.searchParams.get("lang") === "th") {
        return new Response(null, {
          status: 302,
          headers: {
            location: "/",
            "set-cookie": "lang=th; Path=/; Max-Age=31536000; SameSite=Lax",
            "cache-control": "no-store",
          },
        });
      }
      // Visitors who have not chosen Thai and do not prefer it go to /en/.
      if (!hasThaiCookie(request) && !prefersThai(request) && !isCrawler(request)) {
        return new Response(null, {
          status: 302,
          headers: { location: "/en/", "cache-control": "no-store", vary: "Accept-Language" },
        });
      }
    }

    const r = route(path);
    if (r.redirect) {
      return new Response(null, {
        status: 301,
        headers: { location: url.origin + r.redirect.replace(/\/{2,}/g, "/") + url.search },
      });
    }
    if (r.asset === path) return env.ASSETS.fetch(request);

    url.pathname = r.asset;
    const res = await env.ASSETS.fetch(new Request(url.toString(), request));

    // Asset redirects for Thai pages point at /th/...; strip the prefix.
    const loc = res.status >= 300 && res.status < 400 && res.headers.get("location");
    if (!loc) return res;
    const target = new URL(loc, url);
    if (!target.pathname.startsWith("/th/")) return res;
    target.pathname = target.pathname.slice(3);
    const h = new Headers(res.headers);
    h.set("location", target.toString());
    return new Response(null, { status: res.status, headers: h });
  },
};
