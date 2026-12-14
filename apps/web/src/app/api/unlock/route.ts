import { NextResponse } from "next/server";
import { PREVIEW_COOKIE, previewPassword, previewToken } from "@/lib/preview";

export async function POST(request: Request) {
  const form = await request.formData();
  const typed = String(form.get("password") ?? "").trim();
  const next = String(form.get("next") ?? "/");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const password = previewPassword();
  if (!password) return NextResponse.redirect(new URL(safeNext, request.url), 303);
  if (typed !== password) return NextResponse.redirect(new URL(`/unlock?error=1&next=${encodeURIComponent(safeNext)}`, request.url), 303);
  const res = NextResponse.redirect(new URL(safeNext, request.url), 303);
  res.cookies.set(PREVIEW_COOKIE, await previewToken(password), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
