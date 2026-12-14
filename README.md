# Intrades

Find construction work near you: a map of live UK construction sites, worker profiles with verified cards, and a work history that works as a CV.

This is the **demo prototype**. It is private (password-protected) and stores accounts in the browser only.

## Layout

| Path | What |
| --- | --- |
| `apps/web` | Next.js website (also installable on a phone from the browser) |
| `packages/shared` | Types and rules shared by web and the future Expo app: site categories, time remaining, distance, filters |
| `scripts/import-sites.mjs` | Pulls active construction contracts from Contracts Finder into `apps/web/public/data/sites.json` |

## Run it

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm test           # shared logic tests
```

Refresh the site data (takes about 20 minutes; Node 22+):

```bash
NODE_USE_ENV_PROXY=1 pnpm import:sites -- --from 2019-01
```

## Keep it private

Set `DEMO_PASSWORD` in the hosting environment (Vercel: Settings > Environment Variables, then redeploy). Every page and the site data then redirect to `/unlock`, which asks for that password once and remembers it on the device for 30 days. Search engines are told not to index anything (`robots.txt`, `X-Robots-Tag`, `noindex` meta).

## Site photos

Each site shows a street-level photo, depending on which key is set in the hosting environment:

| Variable | Shows | Cost |
| --- | --- | --- |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | Interactive 360° Street View (Maps Embed API) | Free, unlimited; needs a Google Cloud key |
| `NEXT_PUBLIC_MAPILLARY_TOKEN` | Newest Mapillary photo within about 150 m, panoramas first | Free |
| neither | A button that opens Google Street View at the pin | Free |

Street imagery is often a few years old, so it can show the plot before building started.

## Data

Site data comes from [Contracts Finder](https://www.contractsfinder.service.gov.uk/) under the Open Government Licence v3.0: awarded contracts with construction work codes (CPV 45), a location, and an end date in the future. Frameworks and call-off arrangements are skipped. The location is the postcode in the notice, which is sometimes the client's office rather than the site.

## Demo-only parts to replace

- `apps/web/src/lib/store.ts`: localStorage account and profile, to be replaced by Supabase Auth and Postgres.
- Plans page: no payment is taken; Stripe and RevenueCat come in phase 4.
- Trade packages on a site are shown as frozen placeholders until contractors join.
