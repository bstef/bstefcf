# bstefcf

Personal dashboards, utilities, and experiments hosted on Cloudflare Pages.

🔗 **Live:** [bstef.pages.dev](https://bstef.pages.dev)

> This repository may be kept **private**. Cloudflare Pages can deploy a private GitHub repository as long as the Cloudflare GitHub App remains authorized for the repo.

## What's here

Cloudflare Pages deploys this repository automatically from `main`. There is no frontend build step: the site is primarily plain HTML/CSS/JavaScript plus Cloudflare Pages Functions under `functions/`.

| Path | Description |
| --- | --- |
| `index.html` | Landing page / app launcher |
| `perodic.html` | Interactive periodic table |
| `qr.html` | QR code generator |
| `whois.html` | Domain & IP WHOIS lookup |
| `fork-sync.html` | GitHub fork sync status report |
| `lxc-updates.html` | Weekly Proxmox LXC update status (per-container app/OS results, reboot flags); data in `lxc-update-history.json`, written by the `pve-weekly-update.sh` job on the inwood node |
| `n8n-status.html` | n8n workflow run status (per-workflow last run, 24h/7d runs and failures); data in `n8n-run-history.json`, written daily by an n8n workflow |
| `cloudflare.html` | Cloudflare traffic/cache/error dashboard |
| `inwood-eero-network.html` | Interactive home network topology |
| `volvo.html` | Volvo dashboard — vehicle status, controls, trips, map, fuel tracking and updates |
| `home-value.html` | Private Home Value Tracker — family properties, valuations, rent data, taxes and value-history charts |
| `magic-kingdom-shade-map.html` | Magic Kingdom sun position calculator and queue shade guide, by date/time of year |
| `/fuel-upload` | Private route (no HTML file): after the dashboard-key login it redirects to the n8n Fuelly CSV upload form (see [Fuel log](#fuel-log-airtable--n8n)) |
| [ubuntu.peacock.computer](https://ubuntu.peacock.computer) | External app card: browser SSH to the Ubuntu VM, behind Cloudflare Access (SSH key required) |

## Project overview page (GitHub Pages)

`docs/index.html` is a standalone overview of the project (pages, architecture diagram, data flows, access control). It is separate from the Cloudflare site: it has no dependency on `site-nav.js` or `site-nav.css` and links to the live site with absolute URLs, so it works under a GitHub Pages project path. To publish it, set Settings > Pages > Source to "Deploy from a branch", branch `main`, folder `/docs`. Cloudflare Pages ignores the folder's contents unless they are linked. The launcher card list on that page is static, so update it when you add a page.

## Adding a new page

1. Add the new `.html` file to the repo.
2. Add one entry to `SITE_APPS` in `site-nav.js`.
3. Commit/push to `main`.
4. Cloudflare Pages deploys the change automatically.

`SITE_APPS` is the shared source of truth for the homepage cards and footer navigation, so a single entry keeps navigation in sync across the site.

## Shared navigation

`site-nav.js` + `site-nav.css` provide the shared navigation system.

| Mount point | Renders |
| --- | --- |
| `<div class="grid" id="app-grid"></div>` | Cards on `index.html` |
| `<div id="site-back"></div>` | Back-to-home link on app pages |
| `<div id="site-footer"></div>` | Links to the other apps plus site/source links |

## Map basemap key

CARTO began enforcing API keys on `basemaps.cartocdn.com` in August 2026; unkeyed tiles render an "API KEY REQUIRED" watermark. Pages using a CARTO basemap pass a free [CARTO Basemaps key](https://carto.com/basemaps/apikey/) as `?key=` on the tile URL.

Unlike the Pages secrets below, this key is **not** a server-side secret: browsers request tiles directly, so it is visible in page source and network requests by design (same model as a Mapbox public token). It is rate limited to 5M tile requests/month rather than granting account access.

It is defined as a `CARTO_KEY` constant in each page that needs it, so rotating it means updating both:

| File | Usage |
| --- | --- |
| `magic-kingdom-shade-map.html` | Dark basemap under the shadow map |
| `volvo.html` | Dark basemap for the trips map (light theme uses OpenStreetMap tiles) |

Keys are managed at [dashboard.basemaps.carto.com/keys](https://dashboard.basemaps.carto.com/keys).

## Magic Kingdom shade map data

`magic-kingdom-shade-map.html` draws building shadows from OpenStreetMap geometry. That geometry is committed as **`mk-geo.json`** and served as a static file, so the page has no runtime dependency on Overpass — public Overpass instances rate limit per IP, and Cloudflare's shared egress IPs took the map down once because of it.

| Path | Role |
| --- | --- |
| `mk-geo.json` | The committed snapshot the page actually reads |
| `scripts/refresh-mk-geo.sh` | Regenerates the snapshot |
| `functions/api/mk-geo.js` | Queries Overpass and normalizes it; used by the refresh script, and as a fallback if the snapshot is missing |

Park geometry changes rarely, so refreshing is a manual, occasional step rather than part of any build:

```sh
./scripts/refresh-mk-geo.sh
git add mk-geo.json && git commit -m "Refresh Magic Kingdom OSM snapshot"
```

The script refuses to overwrite a good snapshot with an error body or an empty result, so a refresh attempted while Overpass is rate limiting fails loudly instead of committing a broken file.

### Weather and alerts

`functions/api/mk-weather.js` adds conditions for the selected date plus any active National Weather Service alerts. Both upstreams are keyless, so there is nothing to configure:

| Upstream | Provides |
| --- | --- |
| [Open-Meteo](https://open-meteo.com/) | Hourly temperature, apparent temperature, cloud cover, rain chance and UV index; daily highs, lows and WMO condition codes |
| [NWS](https://www.weather.gov/documentation/services-web-api) | Active watches, warnings and advisories for the park's coordinates |

Notes on behaviour:

- Daily figures are derived from the hourly series rather than requested as daily variables, so the payload does not depend on aggregation names that differ between Open-Meteo models.
- Weather covers roughly 90 days back to 16 days ahead. Outside that the page says so rather than showing anything invented — the date picker happily goes to any solstice.
- Alerts are matched by whether their active window overlaps the selected date, so a hurricane watch issued today appears when you select the day it applies to.
- Alert responses are cached for two minutes only, since they are safety information.
- Cloud cover feeds the sun-intensity readout: sun angle sets the ceiling, but an overcast hour reports as overcast rather than "very high".

## Home Value Tracker

`home-value.html` is a personal real-estate dashboard for a small set of family properties. The current UI includes:

- Portfolio overview with five tracked properties
- Separate tabs for each property
- Current valuation and valuation range
- Bedrooms, bathrooms, living area, year built, assessment and other property facts
- Property tax / parcel information where available
- Rental-estimate fields, including support for Zillow and planned RentCast data
- Value-history charts per property
- Source separation so Zillow, Redfin, Realtor and RentCast values are not silently blended
- Image slots intended for exact-property listing images or exact-address Street View fallbacks

### Home Value Tracker access control

Because the dashboard contains residential addresses, `/home-value.html` is protected by a Pages middleware gate in `functions/_middleware.js`.

The login form posts to `functions/api/home-auth.js` and uses the existing Cloudflare Pages secret:

- `DASHBOARD_TOKEN`

A successful login creates an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. The protected response is also marked `private, no-store` and `noindex, nofollow, noarchive`.

The token is **not embedded in the HTML or committed to GitHub**. Keeping this repository private is additionally recommended because the property dataset currently lives in `home-value.html` itself.

This is intentionally a lightweight shared-secret gate. Cloudflare Access / Zero Trust remains the stronger option if identity-based access is desired later.

### Fuel Log Uploader access control

`/fuel-upload` uses the same login gate and `hv_auth` cookie as the Home Value Tracker (secret `DASHBOARD_TOKEN`), so one login covers both. After login it redirects to the n8n upload form, whose URL is held in a second Pages secret so it is not in the repo:

- `FUEL_UPLOAD_URL` — the full n8n form URL (`https://n8n.peacock.computer/form/...`)

Pages only reads a new secret on the next deployment, so redeploy after adding it. If it is missing the route answers 503. The n8n form path is itself unguessable, but anyone with the URL can reach the form directly, so treat it as a secret and rotate the path in n8n if it leaks.

## Fuel log (Airtable + n8n)

Fuel history for all cars lives in an Airtable base, separate from the Volvo dashboard's own D1 fuel log (`functions/api/volvo/fuel.js`). Nothing in this repo reads or writes Airtable; the pieces below run outside it and are linked from the site.

| Piece | Where | Role |
| --- | --- | --- |
| Fuel Log table | Airtable (base "Auto maintenance Records") | One row per fill-up for the XC90, the Honda Accord and the old XC60, with calculated MPG |
| "Fuel Log" interface | Airtable | Dashboard with a vehicle filter and a fill-type filter |
| Fuelly CSV upload | n8n form workflow | Imports a Fuelly export; rows already in Airtable are skipped, MPG is computed on the way in |
| `/fuel-upload` | This repo (`functions/_middleware.js`) | Dashboard-key login in front of the n8n form |
| ⛽ Fuel Log Uploader card | `site-nav.js` (`tools` category) | Homepage and footer link to `/fuel-upload` |

How to update the log: open the ⛽ card on the homepage, log in with the dashboard key, then upload a fresh Fuelly CSV export for any of the cars.

MPG is miles since the previous **full** fill-up divided by the gallons used since then (partial fill-ups count toward the gallons). Partials, a car's first fill-up and rows Fuelly flags as missed fill-ups get no MPG, and values outside 10 to 45 are not stored.

Fuelly refuses automated reads of its RSS feeds (HTTP 403), so there is no scheduled import; the CSV upload is the supported route.

## Cloudflare dashboard backend

`cloudflare.html` uses Pages Functions in `functions/`:

| Path | Description |
| --- | --- |
| `functions/api/analytics.js` | Queries Cloudflare GraphQL Analytics and aggregates traffic |
| `functions/api/zones.js` | Lists account zones for the domain picker |
| `functions/_shared/cf.js` | Shared Cloudflare GraphQL/REST helpers |

Required Pages secret:

- `CLOUDFLARE_API_TOKEN`

## Volvo dashboard backend

`volvo.html` talks to Volvo's official Connected Vehicle, Location and Energy APIs through Pages Functions in `functions/api/volvo/`.

| Path | Description |
| --- | --- |
| `functions/api/volvo/vehicle.js` | Aggregates vehicle state and diagnostics |
| `functions/api/volvo/location.js` | Current vehicle location |
| `functions/api/volvo/commands.js` | Supported remote commands |
| `functions/api/volvo/command.js` | Executes remote commands |
| `functions/api/volvo/trips.js` | Trip list/detail from D1 |
| `functions/api/volvo/poll.js` | Saves location samples and derives trip state |
| `functions/api/volvo/updates.js` | Software/app update information |
| `functions/api/volvo/fuel.js` | Fuel log and calculated fuel stats |
| `functions/api/volvo/fuel-import.js` | CSV fuel-history importer |
| `functions/api/volvo/oauth-setup.js` | OAuth setup helper |
| `functions/_shared/volvo.js` | Shared auth, Volvo API and token-refresh helpers |

### Why there is a GitHub Action

Volvo's public API exposes the vehicle's **current location**, but does not provide a complete historical trip log. The dashboard therefore creates its own trip history by periodically sampling the vehicle location and storing those samples in D1.

`.github/workflows/volvo-poll.yml` is the scheduler. Every five minutes it calls:

`POST /api/volvo/poll`

with a dedicated bearer secret. `poll.js` then fetches the current vehicle location and updates the trip start/continue/close state machine.

### GitHub Action configuration

The workflow needs two **GitHub Actions repository secrets**:

- `VOLVO_POLL_URL` — normally `https://bstef.pages.dev/api/volvo/poll`
- `VOLVO_POLL_SECRET` — must match the Cloudflare Pages `POLL_SECRET`

Previously the workflow intentionally exited with an error when either secret was missing, which caused repeated red/failing scheduled runs. It now **skips successfully with a notice when polling is not configured**.

To enable trip polling, set both GitHub repository secrets and make sure Cloudflare Pages also has the matching `POLL_SECRET`.

### Volvo access control

User-facing routes under `/api/volvo/` use `DASHBOARD_TOKEN` as a bearer token. The unattended poll endpoint uses its separate `POLL_SECRET`.

The shared-secret model is a minimum protection layer. Cloudflare Access is recommended if the Volvo dashboard and APIs need identity-based protection.

### Volvo setup summary

Cloudflare Pages environment/bindings used by the Volvo dashboard include:

- `VOLVO_CLIENT_ID`
- `VOLVO_CLIENT_SECRET`
- `VOLVO_API_KEY`
- `VOLVO_VIN`
- `DASHBOARD_TOKEN`
- `POLL_SECRET` (when scheduled trip polling is enabled)
- `VOLVO_DB` D1 binding
- Optional bootstrap `VOLVO_REFRESH_TOKEN`

GitHub Actions secrets used for trip polling:

- `VOLVO_POLL_URL`
- `VOLVO_POLL_SECRET`

## Private-repository notes

The site can continue deploying from a private GitHub repository. After changing repository visibility:

1. Confirm the Cloudflare Pages project still shows `bstef/bstefcf` as its connected Git repository.
2. Confirm the Cloudflare GitHub App has access to the private repo.
3. Make a small commit to `main` and verify a Pages deployment starts.
4. GitHub Actions continue to work in private repositories, but hosted-runner usage is subject to the account's private-repo Actions allowance.

The deployed Pages site is still publicly reachable unless individual routes are protected. Repository privacy hides the source; it does **not** automatically make `bstef.pages.dev` private.

## Stack

- **Hosting:** Cloudflare Pages
- **Source:** GitHub (`main`)
- **Frontend:** HTML / CSS / JavaScript
- **Backend:** Cloudflare Pages Functions
- **Database:** Cloudflare D1 where needed
- **Scheduled Volvo polling:** GitHub Actions
- **Automation:** self-hosted n8n (run-status snapshot, fork sync, fuel log upload form), with Airtable for the fuel log
- **Authentication:** Lightweight shared-secret gates, with Cloudflare Access recommended for stronger identity-based protection. `DASHBOARD_TOKEN` gates the Volvo dashboard, the Home Value Tracker and the Fuel Log Uploader

---
Part of the [bstef.com](https://bstef.com) / [peacock.computer](https://peacock.computer) network.
