import { NextResponse, type NextRequest } from "next/server";

/** Sends visitors without a session to sign-in. The API still checks every request itself. */
export function proxy(request: NextRequest) {
  if (request.cookies.has("asset_lens_session")) return NextResponse.next();
  const loginUrl = new URL("/login", request.url);
  if (request.nextUrl.pathname !== "/") loginUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = { matcher: ["/", "/imports/:path*"] };
