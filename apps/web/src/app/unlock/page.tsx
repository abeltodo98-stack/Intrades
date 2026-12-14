import { Logo } from "@/components/Logo";

export default async function Unlock({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-slate-900 px-4 py-10">
      <div className="mb-6 text-2xl text-white"><Logo /></div>
      <form method="post" action="/api/unlock" className="card w-full max-w-sm p-6">
        <h1 className="text-lg font-bold">Private preview</h1>
        <p className="mt-1 text-sm text-slate-600">Intrades isn’t public yet. Enter the preview password to continue.</p>
        <input type="hidden" name="next" value={next ?? "/"} />
        <label className="label mt-4" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" className="input" required autoFocus autoComplete="current-password" />
        {error && <p className="mt-2 text-sm text-red-600">That password isn’t right. Check capitals and try again.</p>}
        <button className="btn-brand mt-4 w-full" type="submit">Continue</button>
      </form>
    </main>
  );
}
