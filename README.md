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

`/hub` gives each person their own slice: operatives (snags to fix with a photo, toolbox talks to sign, live permits), QC (fixes to check, ITPs and hold points, handover packs), H&S (permits to work, incidents with a RIDDOR check, anonymous concerns, scored audits, equipment, fire and first aid checks) and managers (open issues by subcontractor and zone, overdue items, trends, the weekly client report). Every floor, zone and room has a QR code (`/hub/print?doc=qr`); scanning it opens `/q/<code>` for that spot. Anonymous concerns live in H&S: operatives raise them with or without their name and keep a code to read replies; H&S and managers answer from the Concerns tab. The rules (permit clashes, hold points, RIDDOR deadlines, inspection intervals, handover readiness) are in `packages/shared/src/quality.ts` with tests.

## Sign-up checks

Everyone gives their right to work when they sign up: a Home Office share code and date of birth, or a British or Irish passport checked by digital ID. Everyone also gives their CSCS card (type, number, expiry), except operatives who pick **Cleaner with no CSCS card**. Those cleaners only see job posts that don't ask for a CSCS card, on the map and in every job list, until they add a card to their profile. Firms leave CSCS off a post to open it to them.

Firms see the share code (with a link to the GOV.UK check), date of birth, CSCS card and every other ticket on a person's profile and on applicants to their posts; other operatives only see whether each check is done.

## Jobs

`/jobs` is where operatives find real shifts, and the map shows them as green day-rate tags (red for short notice) on top of the site pins. Each post has the day rate, start date and time, duration, places left, tickets needed, parking and the nearest station.

- **Saved searches** ("Electrician, 15 miles of SE1, £200+ a day") alert with a badge and a phone notification when a new match is posted.
- **Short notice** (`/jobs/urgent`): posts starting today or tomorrow go first to operatives who are available now and within 10 miles, then to everyone after 30 minutes.
- **Quick hire**: apply, offer, accept, a 5-minute induction and a gate pass with a QR code, all in the app, so someone can start the next morning. Firms post jobs and run the same steps from `/jobs/post`.

The rules are in `packages/shared/src/jobs.ts` with tests.

## Running the site

`/site` covers the day-to-day running of a site, each person seeing their own slice: operatives (the 6am briefing in their language, toolbox talks), subcontractors (book gate slots, crane lifts and the hoist, daywork sheets), logistics (approve bookings, see clashes), site managers (daily plan by zone, the briefing, signing daywork) and QS/commercial (daywork and variations). The rules (booking clashes, plan conflicts, daywork totals, variation values) are in `packages/shared/src/siteops.ts` with tests.

Operative screens and toolbox talks come in English, Polish, Romanian, Lithuanian, Bulgarian, Portuguese and Ukrainian (`apps/web/src/lib/i18n.ts`).

**Live demo site:** the "View as" button has a *Live site: Canary Wharf* section that puts you on Dockside Quarter, Block C (made up): job accepted, inducted, clocked in today with past shifts, on the roll call, and opens the site as an operative, subcontractor, site manager, logistics, QS, QC or H&S.

## Parked for after launch

Some features were taken out to keep the launch focused. What each did, why it was parked and where the code lives in git history are in [`docs/parked-features.md`](docs/parked-features.md).

## Data

Site data comes from [Contracts Finder](https://www.contractsfinder.service.gov.uk/) under the Open Government Licence v3.0: awarded contracts with construction work codes (CPV 45), a location, and an end date in the future. Frameworks and call-off arrangements are skipped. The location is the postcode in the notice, which is sometimes the client's office rather than the site.

## Demo-only parts to replace

- `apps/web/src/lib/store.ts`: localStorage account and profile, to be replaced by Supabase Auth and Postgres.
- `apps/web/src/lib/firm.ts`: localStorage crew, job offers, compliance packs, managed sites, check-ins and roll calls for the firm tools (`/crew`, `/my-sites`), seeded with made-up people. Offer replies and check-ins are simulated.
- `apps/web/src/lib/team.ts`: localStorage staff seats, visitors, site diary, inspections and snags, spot-checks, deliveries and toolbox talks for a principal contractor's team (`/team`, `/team/view/[id]`), seeded with a made-up company.
- `apps/web/src/lib/quality.ts`: localStorage QR locations, inspection and test plans and sign-offs, certificates, permits to work, incidents, audits, equipment and fire/first aid checks and the audit trail for the quality and safety hub (`/hub`, `/q/[id]`, `/hub/print`), seeded with made-up records. Snags live with the team's issues in `team.ts`. `public/sw.js` keeps pages already opened on the phone available with no signal.
- `apps/web/src/lib/siteops.ts`: localStorage daily plans, briefings, bookings, daywork, variations and concerns for `/site` and H&S, seeded with made-up data. The 6am push and translation of free text are simulated. `apps/web/src/lib/demoSite.ts` puts the demo user on the Canary Wharf site.
- `apps/web/src/lib/jobs.ts`: localStorage job posts, saved searches, quick hires and applicants. Job posts are made up and placed on real sites from the map data; applicants on a firm's own posts are made-up people, and the firm's replies are simulated.
- `apps/web/src/lib/companies.ts`: the Companies House check (subcontractors verify their company and that they are a director) is simulated; the real build calls the Companies House API from the server.
- `apps/web/src/components/DemoSwitcher.tsx`: the "View as" button that jumps between every account type and staff login with no checks. Demo only: remove before launch.
- Plans page: no payment is taken; Stripe and RevenueCat come in phase 4.
- Trade packages on a site are shown as frozen placeholders until contractors join.
