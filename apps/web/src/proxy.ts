import { NextResponse, type NextRequest } from "next/server";

// Private pre-launch gate: when DEMO_PASSWORD is set (on Vercel), every page and the site data
// need a username and password. Leave it unset for local development.
export function proxy(request: NextRequest) {
  const password = process.env.DEMO_PASSWORD;
  if (!password) return NextResponse.next();
  const user = process.env.DEMO_USER ?? "intrades";
  const header = request.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const [u, ...rest] = atob(encoded).split(":");
    if (u === user && rest.join(":") === password) return NextResponse.next();
  }
  return new NextResponse("Intrades is private while in preview.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Intrades preview", charset="UTF-8"', "X-Robots-Tag": "noindex" },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
