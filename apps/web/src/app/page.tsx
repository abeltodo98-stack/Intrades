"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDemo } from "@/lib/store";

export default function Home() {
  const s = useDemo();
  const router = useRouter();
  useEffect(() => {
    if (!s.hydrated) return;
    router.replace(s.account && s.profile ? "/map" : "/signup");
  }, [s.hydrated, s.account, s.profile, router]);
  return <div className="flex flex-1 items-center justify-center text-slate-500">Loading…</div>;
}
