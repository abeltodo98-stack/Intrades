# Parked features

These features were built for the prototype and then taken out before launch, so the pitch rests on what clients
can't do without: **finding work on the map**, **a verified work history that replaces the CV**, and **running
the site every day** (quick hire to gate pass, QR snags with an audit trail, permits and RIDDOR, inspections,
daily plan and bookings, daywork, the weekly client report).

Nothing here is lost. The full working code is in git at commit `c46fc10` (the last commit before they were
removed, on `main`). To look at a file as it was: `git show c46fc10:<path>`. To bring a feature back, start from the
files listed under it.

Parked on 19 December 2026.

---

## 1. Pay ratings for firms ("does this firm pay on time?")

**What it did.** Operatives with confirmed time on a firm's site (from Intrades timesheets or signed-off work
history) rated whether the firm paid on time, late, very late or not at all, and whether they'd work for them
again. After 3 ratings a firm got a badge ("Pays on time", "Mostly pays on time", "Often pays late") shown on every
job card and job post, with a `/jobs/pay` page to search firms and leave a rating. Ratings older than 18 months
dropped off, and one rating per firm a month.

**Why parked.** It needs a lot of real, verified ratings before it means anything, and firms on the receiving end
of a bad badge are the same firms we need to sign up as paying customers. Risk of disputes and defamation claims
before we have the moderation to handle them.

**Still in the app.** The turn-up record firms see on applicants ("Turned up 11 of 12 booked shifts") stays.

**Bring back.** `packages/shared/src/jobs.ts` (Payment reputation section: `payReputation`, `canRateFirm`,
`PayRating`, `PAID_LABELS`) and its tests; `apps/web/src/app/jobs/pay/page.tsx`; `PayBadge` and the "How this firm
pays" panel in `apps/web/src/components/JobsUI.tsx`; `seedRatings`, `useReputation`, `workedFor`, `rateFirm` and the
`ratings` store in `apps/web/src/lib/jobs.ts`.

---

## 2. Weather alerts

**What it did.** Pulled an hourly forecast for each site (Open-Meteo) and checked it against working limits: crane
wind speeds, concrete and brickwork in frost, roofing and MEWPs in high wind, heavy rain. Work in the daily plan and
crane lifts in the booking calendar were flagged "take care" or "stop" when the forecast crossed a limit, the 6am
briefing carried the warnings, and there was a Weather tab with a "demo storm" switch.

**Why parked.** Site managers already check the weather, so it's not why anyone buys. Launch would also need a
paid commercial forecast feed (Open-Meteo's free tier is non-commercial only, or the Met Office).

**Bring back.** `apps/web/src/lib/weather.ts`; `apps/web/src/components/ops/weather.tsx`; the Weather section of
`packages/shared/src/siteops.ts` (`WEATHER_RULES`, `weatherRisks`, `workAtRisk`, `bookingTags`) and its test;
`useSiteWeather` and `RiskPill` in `apps/web/src/components/ops/common.tsx`; the weather parts of
`ops/today.tsx` (stats, "needs a decision" list, briefing section) and `ops/bookings.tsx` (wind windows on the
crane timeline, "lifts at wind risk"); `demoStorm` in `lib/siteops.ts`; weather strings in `lib/i18n.ts`.

---

## 3. Travel-time filter (commute by car or public transport)

**What it did.** On the map, the jobs board and saved searches you could filter by minutes ("up to 30 min by car",
"up to 45 min on public transport") instead of miles. Each job card showed estimated drive and public transport
times from your postcode.

**Why parked.** The times were estimates from straight-line distance, and doing it properly needs a paid routing
API. Distance in miles works fine for launch, and every job still links to the exact route in Google Maps.

**Bring back.** Travel time section of `packages/shared/src/jobs.ts` (`travelMinutes`, `describeMinutes`,
`TravelMode`, and `maxMinutes` / `mode` on `SavedSearch`) and its test; `TravelSelect`, `TravelLine` and
`TRAVEL_OPTIONS` in `apps/web/src/components/JobsUI.tsx`; the travel filter in `components/JobFilters.tsx`,
`app/map/page.tsx`, `app/jobs/page.tsx` and `app/jobs/saved/page.tsx`.

---

## 4. Welfare ratings and wellbeing links

**What it did.** Operatives rated a site's welfare out of 5 (toilets, drying room, canteen, hot water,
cleanliness, somewhere to rest), shown as scores per facility. A Welfare tab also had one-tap links to the
Lighthouse construction charity, the HARDHAT text line and Samaritans.

**Why parked.** Nice to have, but nobody buys the product for it, and public welfare scores could put off the
principal contractors we're selling to.

**Still in the app.** Anonymous concern reporting stays and has moved into each site's **H&S** section:
operatives get a "Raise a concern" tab (with or without their name, plus a code to check replies), and H&S and site
managers get a "Concerns" inbox to answer them.

**Bring back.** Welfare section of `packages/shared/src/siteops.ts` (`WELFARE_FACILITIES`, `welfareScores`) and its
test; `apps/web/src/components/ops/welfare.tsx` (`SupportLines`, `Scores`, `RateForm`, `WelfareTab`); `ratings` in
`lib/siteops.ts`; welfare and support-line strings in `lib/i18n.ts`.

---

## 5. Payments and CIS tracking

**What it did.** Subcontractors submitted monthly payment applications; the QS valued them with retention,
previously certified amounts and CIS deducted on the labour part only (0%, 20% or 30% by HMRC status). It tracked
Construction Act dates (payment notice, pay-less notice, final date for payment), flagged overdue steps, and kept a
CIS status panel for each subcontractor.

**Why parked.** Accounting and commercial tools (Sage, Xero, COINS, Causeway) already do this, and getting
payment or tax figures wrong carries real legal and financial risk. Not something to launch on.

**Still in the app.** Daywork sheets signed on site and variations stay; the QS can still mark signed daywork as
valued. The worker profile still records whether someone is paid CIS gross, CIS net or PAYE.

**Bring back.** Payments section of `packages/shared/src/siteops.ts` (`valuation`, `paymentDates`,
`nextPaymentStep`, `CIS_RATE`, `CIS_LABEL`, `DEFAULT_TERMS`) and its tests; `PaymentsTab`, `AppCard`, `ApplyForm`
and `CisPanel` in `apps/web/src/components/ops/money.tsx` (now `daywork.tsx`); `PaymentApp`, `apps` and `cis` in
`lib/siteops.ts`.

---

## 6. Labour forecasting

**What it did.** The site set how many of each trade the programme needed each day next week; each subcontractor
posted the headcount they'd send. It showed the gaps by trade and day, the worst shortfalls, and which
subcontractors hadn't forecast yet.

**Why parked.** Only useful once most of a site's subcontractors are on Intrades and filling it in every week. Worth
bringing back once we have that density.

**Bring back.** Labour forecasting section of `packages/shared/src/siteops.ts` (`labourGaps`, `shortfalls`,
`missingForecasts`, `LabourNeed`, `LabourForecast`) and its test; `apps/web/src/components/ops/labour.tsx`; `needs`,
`forecasts`, `NEEDS_ST0` and the forecast seeding in `refreshDays` in `lib/siteops.ts`.

---

## 7. Simulated offline sync

**What it did.** In the QC and H&S hub and on QR location pages, a banner showed "No signal" with a count of
changes waiting to sync, a demo switch to pretend the phone had lost signal, and a "synced" message when it came
back. Trail entries made offline were tagged "(made offline)". The queue was simulated; nothing actually synced.

**Why parked.** It was a fake feature. Working with no signal on site stays a promise in the pitch and gets built
properly with the real backend.

**Still in the app.** The service worker (`apps/web/public/sw.js`) still keeps pages already opened on the phone
available with no signal.

**Bring back.** Offline section of `apps/web/src/lib/quality.ts` (`isOffline`, `setForceOffline`, `clearPending`,
the `pending` queue and `offline` flag on events); `OfflineBanner` and `useOffline` in
`apps/web/src/components/hub/common.tsx`; the offline queue in `packages/shared/src/quality.ts` (`enqueue`,
`Queued`) and its test.
