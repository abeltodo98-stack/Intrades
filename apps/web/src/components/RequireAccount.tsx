"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDemo } from "@/lib/store";

/** Intrades needs an account: send anyone without one to sign up. */
export function RequireAccount({ children }: { children: React.ReactNode }) {
  const s = useDemo();
  const router = useRouter();
  const missing = s.hydrated && (!s.account || !s.profile);
  useEffect(() => {
    if (missing) router.replace("/signup");
  }, [missing, router]);
  if (!s.hydrated || missing) return <div className="flex flex-1 items-center justify-center text-slate-500">Loading…</div>;
  return <>{children}</>;
}
