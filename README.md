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

Each site panel shows two things:

1. **An illustrative photo** for its project type, labelled as such and credited: a fixed, hand-checked set of wide whole-site photos from [Unsplash](https://unsplash.com) (free licence, commercial use allowed), listed in `apps/web/src/lib/stockPhotos.ts`. No API key or live search is needed; to swap a photo, edit that file.
2. **The real location**: with `NEXT_PUBLIC_GOOGLE_MAPS_KEY` set, an interactive 360° Google Street View (Maps Embed API, no usage charge); without it, a button that opens Street View in Google Maps.

Street imagery is often a few years old, so it can show the plot before building started.

## Quality and safety hub

`/hub` gives each person their own slice: operatives (snags to fix with a photo, toolbox talks to sign, live permits), QC (fixes to check, ITPs and hold points, handover packs), H&S (permits to work, incidents with a RIDDOR check, scored audits, equipment, fire and first aid checks) and managers (open issues by subcontractor and zone, overdue items, trends, the weekly client report). Every floor, zone and room has a QR code (`/hub/print?doc=qr`); scanning it opens `/q/<code>` for that spot. The rules (permit clashes, hold points, RIDDOR deadlines, inspection intervals, handover readiness) are in `packages/shared/src/quality.ts` with tests.

## Running the site

`/site` covers the day-to-day running of a site, each person seeing their own slice: operatives (the 6am briefing in their language, weather warnings, welfare, toolbox talks), subcontractors (book gate slots, crane lifts and the hoist, post next week's headcount, daywork sheets, payment applications), logistics (approve bookings, see clashes and lifts at wind risk), site managers (daily plan by zone, the briefing, shortfalls, signing daywork, concerns) and QS/commercial (valuations with retention and CIS, Construction Act notice dates, variations). The rules (booking clashes, labour gaps, daywork totals, valuations and CIS, payment dates, weather limits, welfare scores) are in `packages/shared/src/siteops.ts` with tests.

Weather is live from [Open-Meteo](https://open-meteo.com/) (free for non-commercial use, CC BY 4.0, no key) with a "demo storm" switch; launch needs a commercial feed (Open-Meteo's paid plan or the Met Office). Operative screens and toolbox talks come in English, Polish, Romanian, Lithuanian, Bulgarian, Portuguese and Ukrainian (`apps/web/src/lib/i18n.ts`).

**Live demo site:** the "View as" button has a *Live site: Canary Wharf* section that puts you on Dockside Quarter, Block C (made up): job accepted, inducted, clocked in today with past shifts, on the roll call, and opens the site as an operative, subcontractor, site manager, logistics, QS, QC or H&S.

## Data

Site data comes from [Contracts Finder](https://www.contractsfinder.service.gov.uk/) under the Open Government Licence v3.0: awarded contracts with construction work codes (CPV 45), a location, and an end date in the future. Frameworks and call-off arrangements are skipped. The location is the postcode in the notice, which is sometimes the client's office rather than the site.

## Demo-only parts to replace

- `apps/web/src/lib/store.ts`: localStorage account and profile, to be replaced by Supabase Auth and Postgres.
- `apps/web/src/lib/firm.ts`: localStorage crew, job offers, compliance packs, managed sites, check-ins and roll calls for the firm tools (`/crew`, `/my-sites`), seeded with made-up people. Offer replies and check-ins are simulated.
- `apps/web/src/lib/team.ts`: localStorage staff seats, visitors, site diary, inspections and snags, spot-checks, deliveries and toolbox talks for a principal contractor's team (`/team`, `/team/view/[id]`), seeded with a made-up company.
- `apps/web/src/lib/quality.ts`: localStorage QR locations, inspection and test plans and sign-offs, certificates, permits to work, incidents, audits, equipment and fire/first aid checks and the audit trail for the quality and safety hub (`/hub`, `/q/[id]`, `/hub/print`), seeded with made-up records. Snags live with the team's issues in `team.ts`. The offline queue only simulates syncing; `public/sw.js` keeps opened pages working with no signal.
- `apps/web/src/lib/siteops.ts`: localStorage daily plans, briefings, bookings, labour forecasts, daywork, variations, payment applications, CIS statuses, welfare ratings and concerns for `/site`, seeded with made-up data. The 6am push, HMRC CIS verification and translation of free text are simulated. `apps/web/src/lib/demoSite.ts` puts the demo user on the Canary Wharf site.
- `apps/web/src/lib/companies.ts`: the Companies House check (subcontractors verify their company and that they are a director) is simulated; the real build calls the Companies House API from the server.
- `apps/web/src/components/DemoSwitcher.tsx`: the "View as" button that jumps between every account type and staff login with no checks. Demo only: remove before launch.
- Plans page: no payment is taken; Stripe and RevenueCat come in phase 4.
- Trade packages on a site are shown as frozen placeholders until contractors join.
