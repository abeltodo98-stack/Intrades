"use client";
import Link from "next/link";
import { BUILDING_TYPE_LABELS, buildingType, isLikelyHiring, CATEGORY_LABELS, formatDate, timeLeft, describeDuration, hasLongRunway, likelyTrades, siteTags, type Site } from "@intrades/shared";
import { useState } from "react";
import { useDemo, update, isPremium } from "@/lib/store";
import { applyToSite, blockersFor, setApplication } from "@/lib/apply";
import { CATEGORY_COLOURS } from "@/lib/pins";
import { SitePhoto } from "./SitePhoto";
import { PinIcon } from "./MapLegend";
import { SiteQA } from "./SiteQA";
import { COMPANIES } from "@/lib/network";
import { companyMatches, jobOpen, PARKING_LABELS, startLabel } from "@intrades/shared";
import { useJobs } from "@/lib/jobs";


export function SiteDetail({ site, distance, sharing = 0, onClose, onOpenJob }: { site: Site; distance: number | null; sharing?: number; onClose: () => void; onOpenJob?: (id: string) => void }) {
  const s = useDemo();
  const { jobs } = useJobs();
  const posts = (jobs ?? []).filter((j) => j.siteId === site.id && jobOpen(j));
  const t = timeLeft(site);
  const elapsed = t.totalDays ? Math.min(1, Math.max(0, (t.totalDays - t.daysLeft) / t.totalDays)) : 0;
  const notified = s.savedSites.includes(site.id);
  const trades = likelyTrades(site);
  const tags = siteTags(site);
  const mine = new Set(s.profile?.trades ?? []);
  const firm = COMPANIES.find((c) => companyMatches(site.contractor, c.match));
  const app = s.applications.find((a) => a.siteId === site.id && a.status !== "withdrawn");
  const [tried, setTried] = useState<{ id: string; missing: string[] } | null>(null);
  const blocked = tried?.id === site.id ? tried.missing : [];
  function apply() {
    const missing = s.profile ? blockersFor(s.profile) : ["Profile"];
    setTried({ id: site.id, missing });
    if (!missing.length) applyToSite(site, s.profile!);
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <PinIcon type={buildingType(site)} colour={CATEGORY_COLOURS[site.category]} size={20} hiring={isLikelyHiring(site)} />
            {CATEGORY_LABELS[site.category]} · {BUILDING_TYPE_LABELS[buildingType(site)]}
            {isLikelyHiring(site) && <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 normal-case tracking-normal text-green-700" title="Starting soon or just started, when crews are usually taken on"><span className="h-2 w-2 rounded-full bg-green-500" />Likely hiring</span>}
          </span>
          <h2 className="mt-1 text-lg font-bold leading-snug">{site.name}</h2>
          <p className="text-sm text-slate-600">{site.postcode}{distance != null && ` · ${distance.toFixed(1)} miles away`}</p>
        </div>
        <button onClick={onClose} className="rounded-md px-2 text-2xl leading-none text-slate-400 hover:text-slate-700" aria-label="Close">×</button>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        <SitePhoto siteId={site.id} category={site.category} lat={site.lat} lng={site.lng} name={site.name} />
        <section className="rounded-xl bg-slate-900 p-4 text-white">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-amber-400">{t.label}</span>
            {hasLongRunway(site) && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">2+ YEARS</span>}
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-amber-400" style={{ width: `${elapsed * 100}%` }} /></div>
          <div className="mt-2 flex justify-between text-sm text-slate-300">
            <span>Started {formatDate(site.startDate)}</span><span>Ends {formatDate(site.endDate)}</span>
          </div>
          <p className="mt-1 text-sm text-slate-400">Total duration {describeDuration(t.totalDays)}</p>
        </section>

        {posts.length > 0 && (
          <section className="rounded-xl border border-green-200 bg-green-50 p-3">
            <h3 className="text-sm font-bold text-green-900">💷 {posts.length} job{posts.length === 1 ? "" : "s"} posted here</h3>
            <ul className="mt-2 space-y-1.5">
              {posts.map((j) => (
                <li key={j.id}>
                  {onOpenJob ? (
                    <button type="button" onClick={() => onOpenJob(j.id)} className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-left text-sm hover:ring-2 hover:ring-green-300">
                      <span><b>{j.trade}</b><span className="block text-xs text-slate-500">{startLabel(j)} · {j.weeks} wk · {j.firm}</span></span><span className="font-bold">£{j.dayRate}</span>
                    </button>
                  ) : (
                    <Link href={`/jobs/${j.id}`} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm"><b>{j.trade}</b><span className="font-bold">£{j.dayRate}</span></Link>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-green-900">🅿 {PARKING_LABELS[posts[0].parking]}{posts[0].parkingNote && `. ${posts[0].parkingNote}`}{posts[0].station && ` · 🚆 station ${posts[0].station.walkMinutes} min walk`}</p>
          </section>
        )}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="chip border-slate-900 bg-slate-900 text-xs text-white">{t}</span>)}</div>
        )}
        <section>
          <h3 className="text-sm font-semibold text-slate-500">What’s being built</h3>
          <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed">{site.description || "No description published."}</p>
        </section>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-slate-500">Client</dt><dd className="font-medium">{site.client}</dd></div>
          <div><dt className="text-slate-500">Principal contractor</dt><dd className="font-medium">{firm ? <Link href={`/companies/${firm.id}`} className="underline decoration-amber-400 underline-offset-2">{site.contractor}</Link> : site.contractor || "Not published"}</dd></div>
          <div><dt className="text-slate-500">Region</dt><dd className="font-medium">{site.region}</dd></div>
          {site.valueGbp ? <div><dt className="text-slate-500">Contract value</dt><dd className="font-medium">£{Math.round(site.valueGbp).toLocaleString("en-GB")}</dd></div> : null}
        </dl>

        <section>
          <h3 className="text-sm font-semibold text-slate-500">Trades likely needed</h3>
          <p className="mb-2 text-xs text-slate-500">Matched from the project type and the work described. No contractor here is on Intrades yet, so these are frozen. Tap Notify me and we’ll tell you when one joins.</p>
          <div className="flex flex-wrap gap-1.5">
            {trades.map((t) => (
              <span key={t} className={`chip text-xs ${mine.has(t) ? "border-amber-400 bg-amber-50 font-semibold text-amber-900" : "border-slate-200 text-slate-400"}`}>
                ❄ {t}{mine.has(t) ? " · your trade" : ""}
              </span>
            ))}
          </div>
        </section>

        <SiteQA siteId={site.id} contactId={firm?.contactId ?? null} />

        <p className="text-xs text-slate-500">
          {sharing > 2 && <><b>{sharing} other jobs share this postcode</b>, so it is probably the client’s office rather than the site. </>}
          From a public contract notice on <a className="underline" href={site.sourceUrl} target="_blank" rel="noreferrer">Contracts Finder</a>. The pin is the postcode in the notice, which is sometimes the client’s office rather than the site itself.
        </p>
      </div>
      {app && (
        <div className="border-t border-green-200 bg-green-50 p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-green-900">✓ Applied as {app.trade}{app.status === "offered" && ` · offer to start ${formatDate(app.startDate)}`}</p>
            <button className="shrink-0 text-xs text-green-800 underline" onClick={() => setApplication(site.id, { status: "withdrawn" })}>Withdraw</button>
          </div>
          <p className="mt-0.5 text-xs text-green-800">Your verified profile has gone to {app.contractor}. No forms, no CV.</p>
          <div className="mt-2 flex gap-3 text-xs font-semibold">
            <Link href="/work" className="text-green-900 underline">Track in My work</Link>
            <Link href={`/work/induction/${site.id}`} className="text-green-900 underline">{s.inductions[site.id] ? "✓ Induction done" : "Do the site induction now"}</Link>
          </div>
        </div>
      )}
      {!app && blocked.length > 0 && (
        <div className="border-t border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p><b>Add {blocked.join(", ")}</b> to your profile first. Firms need these to take you on, and then every application is one tap.</p>
          <Link href="/profile/setup" className="mt-1 inline-block text-xs font-semibold underline">Finish my profile</Link>
        </div>
      )}
      <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2 border-t border-slate-200 p-3">
        <button className="btn-ghost px-2 text-sm" onClick={() => update((st) => ({ ...st, savedSites: notified ? st.savedSites.filter((x) => x !== site.id) : [...st.savedSites, site.id] }))}>
          {notified ? "✓ Notifying" : "🔔 Notify me"}
        </button>
        {isPremium(s) ? (
          <a className="btn-ghost px-2 text-sm" href={`https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`} target="_blank" rel="noreferrer">Directions</a>
        ) : (
          <Link className="btn-ghost whitespace-nowrap px-2 text-sm" href="/plans">🔒 Directions</Link>
        )}
        {app ? (
          <Link className="btn-primary px-2 text-sm" href="/work">✓ Applied</Link>
        ) : (
          <button className="btn-brand px-2 text-sm" onClick={apply}>⚡ Apply in one tap</button>
        )}
      </div>
    </div>
  );
}
