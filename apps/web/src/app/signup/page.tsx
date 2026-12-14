"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { update, hash, emptyProfile, type Profile } from "@/lib/store";

const ROLES: { id: Profile["role"]; title: string; text: string }[] = [
  { id: "tradesperson", title: "I'm looking for work", text: "Tradespeople, labourers, operatives and cleaners" },
  { id: "contractor", title: "I'm a contractor", text: "Recruit and track workers across your sites" },
  { id: "main-contractor", title: "I run sites", text: "List your projects and every trade on them" },
];

export default function SignUp() {
  const router = useRouter();
  const [role, setRole] = useState<Profile["role"]>("tradesperson");
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Use at least 8 characters for your password.");
    const passwordHash = await hash(form.password);
    update((s) => ({
      ...s,
      account: { email: form.email.trim().toLowerCase(), passwordHash, createdAt: new Date().toISOString() },
      profile: emptyProfile(form.fullName.trim(), form.email.trim().toLowerCase(), role),
    }));
    router.push("/profile/setup");
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-slate-900 px-4 py-10">
      <div className="mb-6 text-2xl text-white"><Logo /></div>
      <div className="card w-full max-w-md p-6">
        <h1 className="text-xl font-bold">Create your account</h1>
        <p className="mt-1 text-sm text-slate-600">Find construction sites near you and build a verified work history that works as your CV.</p>
        <div className="mt-5 grid gap-2">
          {ROLES.map((r) => (
            <button key={r.id} type="button" onClick={() => setRole(r.id)}
              className={`rounded-lg border p-3 text-left ${role === r.id ? "border-amber-500 bg-amber-50 ring-2 ring-amber-200" : "border-slate-200 hover:border-slate-300"}`}>
              <div className="font-semibold">{r.title}</div>
              <div className="text-sm text-slate-600">{r.text}</div>
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="mt-5 grid gap-3">
          <div><label className="label" htmlFor="name">Full name</label>
            <input id="name" className="input" required autoComplete="name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div><label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label" htmlFor="pw">Password</label>
            <input id="pw" className="input" type="password" required autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn-brand mt-1 w-full" type="submit">Continue</button>
          <p className="text-center text-xs text-slate-500">Prototype: your details stay on this device only.</p>
        </form>
      </div>
    </main>
  );
}
