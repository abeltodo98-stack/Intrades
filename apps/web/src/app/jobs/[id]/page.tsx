"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { JobDetail } from "@/components/JobsUI";
import { useJobFilters } from "@/components/JobFilters";
import { useJobs, useJobsState } from "@/lib/jobs";

export default function JobPage() {
  return <RequireAccount><NavBar /><View /></RequireAccount>;
}

function View() {
  const { id } = useParams<{ id: string }>();
  const { jobs } = useJobs({ all: true });
  const st = useJobsState();
  const [f] = useJobFilters();
  // A job the operative was hired on still opens after the post closes.
  const job = jobs?.find((j) => j.id === id) ?? st.hires.find((h) => h.jobId === id)?.job;
  if (!job) return <main className="p-8 text-center text-slate-500">{jobs ? <>This job is no longer listed. <Link href="/jobs" className="underline">See open jobs</Link></> : "Loading…"}</main>;
  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <Link href="/jobs" className="text-sm text-slate-500">← Jobs</Link>
      <div className="card mt-2 overflow-hidden"><JobDetail job={job} from={f.place} /></div>
    </main>
  );
}
