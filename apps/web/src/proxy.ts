import { NextResponse, type NextRequest } from "next/server";
import { PREVIEW_COOKIE, previewPassword, previewToken } from "@/lib/preview";

// Private pre-launch gate: when DEMO_PASSWORD is set (on Vercel), every page and the site data
// need the password, entered once on /unlock and remembered for 30 days on that device.
// Leave DEMO_PASSWORD unset for local development.
export async function proxy(request: NextRequest) {
  const password = previewPassword();
  if (!password) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (pathname === "/unlock" || pathname === "/api/unlock") return NextResponse.next();
  if (request.cookies.get(PREVIEW_COOKIE)?.value === (await previewToken(password))) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/unlock";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sw.js).*)"] };
