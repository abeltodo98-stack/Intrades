"use client";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { SiteSection } from "@/components/hub/SiteSection";

export default function SiteQcPage() {
  const { id } = useParams<{ id: string }>();
  return <RequireAccount><NavBar /><Suspense fallback={null}><SiteSection siteId={id} section="qc" /></Suspense></RequireAccount>;
}
