import { NextResponse, type NextRequest } from "next/server";

/**
 * A hand-edited URL with a malformed %-escape (e.g. /review/0x…/%E0%A4%A) makes the Next.js router
 * throw before any page code runs (HTTP 500). Answer 400 instead.
 */
export function proxy(req: NextRequest) {
  try {
    req.nextUrl.pathname.split("/").forEach((seg) => decodeURIComponent(seg));
  } catch {
    return new NextResponse("Bad request: malformed URL encoding.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/review/:path*"] };
