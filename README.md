# maehia.com

Source for https://maehia.com, a travel guide to Mae Hia, Chiang Mai. It runs as the Cloudflare Worker `maehia` with static assets.

This repository was rebuilt on 11 Dec 2026 from the live site (Worker version `fd69a122`) after the original local source was lost. Every URL in `sitemap.xml` served by `wrangler dev` from this repo is byte-identical to the live site, and the redirects match.

## Layout

| Path | Served at |
|---|---|
| `public/th/` | Thai pages, at the site root (`/`, `/map/`, `/guides/...`) |
| `public/en/`, `zh/`, `ja/`, `ru/` | `/en/`, `/zh/`, `/ja/`, `/ru/` |
| `public/assets/`, `public/img/` | CSS/JS and images |
| `public/credits/` | `/credits/` |
| `public/404.html` | 404 page for every path |
| `public/robots.txt`, `sitemap.xml`, `favicon.svg` | root files |
| `public/_headers` | cache and security headers |
| `src/worker.js` | routing: Thai root mapping, `/` language redirect, trailing-slash and `/th/` redirects, Google verification file |

The pages are plain HTML. There is no build step, so edit the files in `public/` directly.

## Commands

```sh
npm install
npm run dev      # local preview on http://localhost:8787
npm test         # route() unit tests
npm run deploy   # wrangler deploy to the live site (needs `wrangler login`)
```

`wrangler.jsonc` keeps the three custom domains (`maehia.com`, `www`, `travel`) attached to the Worker. www and travel are redirected to the apex by a Cloudflare Redirect Rule, not by this Worker.

## Deploying from GitHub

In the Cloudflare dashboard, open Workers & Pages > `maehia` > Settings > Build, connect this repository, and set the deploy command to `npx wrangler deploy`. Every merge to `main` then deploys.
