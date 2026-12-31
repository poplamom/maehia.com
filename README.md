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
| `public/_headers` | cache and security headers (CSP, HSTS, etc.; the Worker's own responses use `SECURITY_HEADERS` in `src/worker.js`) |
| `src/hotel-photo.js` | Google Maps photo for hotel page banners (`/hotel-photo/`); a new hotel page needs its Google place ID here |
| `src/worker.js` | routing: Thai root mapping, `/` language redirect, trailing-slash and `/th/` redirects, Google verification file |

The pages are plain HTML. There is no build step, so edit the files in `public/` directly.

The homepage search box (`site.js`) covers every page that has a card on the homepage or on a section index page (`/guides/`, `/chiang-mai/places/`, ...), read from those pages on first use. A new article is searchable once its card is on its index page.

The seasonal band on the five homepages (between `<!--season-->` markers) is generated: edit `src/seasons.json`, then run `node scripts/season.mjs`, which shows the season whose `from`–`until` range holds today's date in Chiang Mai, or, between seasons, one line that links to the next event. The same run sorts the five festival lists (`/chiang-mai/festivals/`) by the event dates in each page's data, with finished events last. It does not change by itself, so rerun it when a season starts or ends, or after adding a festival page.

**Page design.** One set of styles for every page is at the end of `public/assets/site.css` ("Chiang Mai design"): green for buttons and links, marigold for dates and anything not announced yet, 8px corners on controls and 14px on cards. Every page answers first: the main facts, a tappable list (`.pick-list`, `.day-list`, `.place-rows`) or cards come before the text. The photos lead (`.hero-pic.shots`): under the title and across the page on wide screens, one large and up to two beside it (`one`, `two`, `many`), with a button that opens them all full screen; on phones the first photo comes first, full width in a 3:2 frame and never cut to a strip, and the others are a swipe away. Under them a strip (`.quick-facts`) holds the first four facts and the map buttons, and the other facts stay in the facts box. One exception: on `/chiang-mai/plan/getting-around/` phones show the fares (`.fares`) before the photo, for people standing at the airport. `fy0` to `fy100` on an image sets which part stays when it is cut to a wide shape, so a chedi keeps its tip. Pages with several photos also show up to two between the sections (`.shot`). Never use a photo of another place; a drawing gets a caption that says so. Cards on the places list carry hours and the fee, copied from each place's own facts box (`.card-facts`); when you change one, change the other. Give tables with four or more columns the class `stack` and a `data-label` on each cell, so phones show them as rows.

**Map.** `/map/` shows every place, restaurant, cafe and hotel page. Pins and the folded list under the map are built by `node scripts/map-data.mjs` from the pages themselves: coordinates and the directions link from each page, name, line, picture and area from its card on the list page. Run it after adding, removing or renaming such a page or changing its card, then `node scripts/version-assets.mjs`; `npm test` fails when a page has no pin. A new page under `/chiang-mai/places/` also needs a line in `groups` in `src/map.json`, which holds the few texts that live nowhere else.

## Commands

```sh
npm install
npm run dev      # local preview on http://localhost:8787
npm test         # route() unit tests
npm run deploy   # wrangler deploy to the live site (needs `wrangler login`)
```

`wrangler.jsonc` keeps the three custom domains (`maehia.com`, `www`, `travel`) attached to the Worker. www and travel are redirected to the apex by a Cloudflare Redirect Rule, not by this Worker.

## Deploying from GitHub

Cloudflare Workers Builds is connected to this repository (since 11 Dec 2026). Every push or merge to `main` runs `npx wrangler deploy` and goes live on maehia.com. Builds for other branches are on again (`preview_urls: true`, since 11 Dec 2026) so article PRs get a staging preview at https://staging-maehia.pongsak-y.workers.dev for review before merge. Staging is not DAST-scanned: Aikido scans production after each deploy. GitHub Actions runs the required checks on every branch. Settings: Cloudflare dashboard > Workers & Pages > `maehia` > Settings > Builds.

Article blocks (styles at the end of `site.css`): `figure > figcaption` inside `.article` labels a photo; `dl.fit` is the "suits / doesn't suit" pair; `ul.spots > li` is one named place (hotel, restaurant, cafe) with an optional `figure`, then `.spot` holding `h3`, `.spot-meta`, a sentence and `.spot-go` for the buttons. Without a photo, leave the `figure` out. `div.trio` holds three portrait photos side by side (a sideways swipe on phones), with a `p.trio-cap` under it.

Cards with filters (places, stay): `.pills.filter` buttons carry `data-filter`, cards carry `data-cat`, which may hold several words (`old mid fam`). With two rows of buttons on a page both choices apply together and the counts follow. A card with its own buttons is a `div.card` whose title links to the text below; put the buttons inside `.card-facts`, or phones hide them. Cards without a photo leave out `.card-img` and sit in their own grid. A link with `data-card` is found by the homepage search without being a card.

## Checks and security scanning

Every pull request and every push to `main` runs:

| Workflow | What it checks |
|---|---|
| `ci` / `test` | `npm test`, internal links and sitemap (`scripts/check-links.mjs`), `wrangler deploy --dry-run`, smoke test against `wrangler dev` (`scripts/smoke.sh`) |
| `ci` / `sca` | dependency vulnerabilities: osv-scanner on `package-lock.json`, `npm audit --audit-level=high` |
| `ci` / `secrets` | gitleaks over the full git history |
| `ci` / `zizmor` | security audit of the GitHub Actions workflows themselves |
| `sonarqube` | SAST with SonarQube Cloud (skipped with a warning until the `SONAR_TOKEN` secret is set) |
| `supply-chain` / `sbom-provenance` | CycloneDX SBOM (npm lockfile + vendored Leaflet and fonts) and SLSA v1 provenance, uploaded as the `supply-chain-<sha>` artifact (90 days on `main`) |

Tool versions for osv-scanner and gitleaks are pinned with SHA-256 checksums in `ci.yml`; bump both together. Dependabot (`.github/dependabot.yml`) opens weekly grouped updates for npm and for the pinned actions. Actions are pinned by commit SHA; let Dependabot bump them.

DAST (`.github/workflows/dast.yml`, `scripts/aikido-dast.sh`): `aikido-dast` has Aikido scan https://maehia.com (Aikido domain 189505) once each production deploy passes, every Monday, and on demand, and fails on open critical or high issues. It runs after merge (there is no staging environment), so a failure means fix forward or roll back. It needs the repository secrets `AIKIDO_CLIENT_ID` and `AIKIDO_CLIENT_SECRET` (Aikido REST API client, scopes `domains:read`, `domains:write`, `issues:read`); without them it skips with a warning.

Supply chain: `scripts/supply-chain.mjs` writes `sbom.cdx.json`, `assets-manifest.json`, `provenance.intoto.json` and `SHA256SUMS`. The provenance is unsigned: GitHub artifact attestations need a public repository or GitHub Enterprise Cloud.

Security report: the `security-report` workflow (Mondays and on demand) puts Aikido open issues, the SonarQube Cloud gate and measures, and the latest result of each workflow on `main` on one summary page.

Uptime: the `uptime` workflow runs `scripts/smoke.sh` against https://maehia.com every 3 hours and on demand (three tries, two minutes apart). A failed run means the live site is broken: GitHub emails the owner of the schedule, and the steps are in [docs/incident-runbook.md](docs/incident-runbook.md). It is every 3 hours, not hourly, to save GitHub Actions minutes for the required checks.

`main` is protected by the ruleset `protect-main`: pull request required, checks `test`, `sca`, `secrets`, `zizmor`, and `sonarqube` required, signed commits required (squash merges on GitHub are signed by GitHub), linear history, no force pushes or deletion.

## Draft marker

`[ต้องยืนยัน]` is for drafts only: `npm test` (required check `test`) fails if any file in `public/` contains it, so a PR cannot merge until every one is filled in or the claim is cut.

## Rollback

1. Fast: Cloudflare dashboard > Workers & Pages > `maehia` > Deployments, pick the last good version and choose Rollback (or `npx wrangler rollback`). This does not wait for CI.
2. Then open a PR that `git revert`s the bad change, so `main` matches what is live again.
3. Check: `scripts/smoke.sh https://maehia.com`.

## Content Security Policy

The site loads nothing third-party except map tiles (`*.tile.openstreetmap.org`), the OpenStreetMap embed iframe, photos from `dmc.tatdataapi.io` and hotel banner photos from `lh3.googleusercontent.com` (Google Maps, Places API (New)), plus the Cloudflare Web Analytics beacon that Cloudflare injects on production (`static.cloudflareinsights.com` script, reports to `cloudflareinsights.com`). Fonts (`/assets/fonts/`) and Leaflet (`/assets/vendor/`) are self-hosted, and there are no inline scripts: map data is a `<script type="application/json" id="map-data">` block read by `site.js`. The CSP has no `'unsafe-inline'` for scripts or styles: put styles in `public/assets/site.css` (per-element styles that used to be `style=""` attributes live as `is-*` classes in `public/assets/inline.css`), and build map pins and other script-made markup as DOM nodes, setting colours through `el.style`, not `style=""` in HTML strings. `npm test` fails if a page gains a `style` attribute, a `<style>` tag, an inline script or an `on*=` handler. If you add a new external host or an inline script, update the CSP in both `public/_headers` and `src/worker.js`, or the browser will block it.

Hotel banner photos: the Worker asks Google with the secret `GOOGLE_PLACES_KEY` (Cloudflare dashboard > `maehia` > Settings > Variables and Secrets; never in this repository). Without the secret, for visitors from the EEA, UK and Switzerland, and once the daily cap in Google Cloud is reached, pages keep their own picture. Google does not allow storing the photos, so do not cache them.

**Asset versions.** `/assets/*` is cached for 24 hours, so pages link `site.css`, `site.js`, `inline.css` and `fonts/fonts.css` with a content hash (`?v=…`). After editing any of them, or adding a page, run `node scripts/version-assets.mjs`; `npm test` fails if a page carries a stale or missing hash.
