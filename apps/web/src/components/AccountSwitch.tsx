"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDemo, canSwitchHats, currentHat, switchHat, activeRole } from "@/lib/store";

/**
 * One login, two hats: your own operative profile and your company. Shown in the nav menu and on the profile page.
 * Principal contractors get links to their team and staff logins instead.
 */
export function AccountSwitch({ compact = false, onPick }: { compact?: boolean; onPick?: () => void }) {
  const s = useDemo();
  const router = useRouter();
  if (!s.hydrated || !s.profile) return null;
  const p = s.profile;
  const hat = currentHat(s);
  const companyName = s.company?.name ?? (p.role === "contractor" ? "Your company" : "");
  const go = (h: "operative" | "subcontractor", to: string) => { switchHat(h); onPick?.(); router.push(to); };

  if (p.role === "main-contractor") {
    return (
      <div className={compact ? "" : "card p-4"}>
        {!compact && <h2 className="mb-2 font-bold">Your company account</h2>}
        <Link href="/team" onClick={onPick} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-50"><span><b>Team and staff logins</b><span className="block text-xs text-slate-500">Invite site managers, foremen, QC and H&S</span></span><span>›</span></Link>
        <Link href="/my-sites" onClick={onPick} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-50"><b>Your sites</b><span>›</span></Link>
      </div>
    );
  }


  return (
    <div className={compact ? "" : "card p-4"}>
      {!compact && (
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">Your accounts</h2>
          {canSwitchHats(s) && <span className="text-xs text-slate-500">One login, switch any time</span>}
        </div>
      )}
      <div className="grid grid-cols-1 gap-1">
        <Row hat={hat} name={p.fullName} go={go} h="operative" title={p.fullName} sub={`Operative${p.mainTrade ? ` · ${p.mainTrade}` : ""} · your work history`} to="/profile" />
        {canSwitchHats(s) ? (
          <Row hat={hat} name={p.fullName} go={go} h="subcontractor" title={companyName} sub={`Subcontractor · crew and compliance${s.company ? ` · Co. no. ${s.company.number}` : ""}`} to="/crew" />
        ) : (
          <Link href="/account/company" onClick={onPick} className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm hover:border-amber-400">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg">+</span>
            <span><b className="block">Run a Ltd company?</b><span className="text-xs text-slate-500">Prove you&apos;re a director to add a company side</span></span>
          </Link>
        )}
      </div>
      {p.role === "contractor" && !s.company && (
        <Link href="/account/company" onClick={onPick} className="mt-2 block px-3 text-xs text-slate-500 underline">Verify your company with Companies House</Link>
      )}
      {!compact && activeRole(s) === "contractor" && (
        <p className="mt-2 px-3 text-xs text-slate-500">Your personal work history stays on your operative side. Crew, job offers and compliance packs live on the company side. The switch is included in the Subcontractor plan.</p>
      )}
    </div>
  );
}

type H = "operative" | "subcontractor";
function Row({ h, hat, name, title, sub, to, go }: { h: H; hat: H; name: string; title: string; sub: string; to: string; go: (h: H, to: string) => void }) {
  return (
    <button onClick={() => go(h, to)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${hat === h ? "bg-amber-50 ring-1 ring-amber-300" : "hover:bg-slate-50"}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${h === "operative" ? "bg-slate-800 text-white" : "bg-amber-400 text-slate-900"}`}>{h === "operative" ? name.slice(0, 1) : "Ltd"}</span>
      <span className="min-w-0 flex-1"><b className="block truncate">{title}</b><span className="block truncate text-xs text-slate-500">{sub}</span></span>
      {hat === h && <span className="text-xs font-semibold text-amber-700">Active</span>}
    </button>
  );
}
