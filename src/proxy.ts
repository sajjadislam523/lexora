import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE_PREFIX } from "@/lib/auth-constants";
import { contentSecurityPolicy } from "@/lib/content-security-policy";

/**
 * Optimistic route protection for personal learning areas: a fast cookie-presence check that
 * redirects obviously signed-out visitors before rendering. Public discovery pages (/, /explore,
 * /language/*) are outside the matcher and never run this. It does NOT validate the session — `requireSession()` in the (app)
 * layout and in every server action does that against the database. It also gives these pages
 * their Content-Security-Policy.
 */
export function proxy(request: NextRequest) {
  const path = `${request.nextUrl.pathname}${request.nextUrl.search}`;

  if (!getSessionCookie(request, { cookiePrefix: AUTH_COOKIE_PREFIX })) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", path);
    return NextResponse.redirect(signIn);
  }

  // Lets server components know the requested path (used for the post-sign-in redirect).
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-lexora-path", path);

  // A new nonce for every page. Next.js reads it from the request's policy and puts it on its
  // scripts; the response's policy tells the browser to run no others.
  const policy = contentSecurityPolicy({
    nonce: btoa(crypto.randomUUID()),
    dev: process.env.NODE_ENV === "development",
  });
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

// Must be a static literal (Next.js). Keep in sync with PROTECTED_ROUTES in src/lib/auth-constants.ts.
export const config = {
  matcher: [
    "/home/:path*",
    "/finder/:path*",
    "/bank/:path*",
    "/practice/:path*",
    "/writing/:path*",
    "/speaking/:path*",
    "/reading/:path*",
    "/progress/:path*",
    "/settings/:path*",
  ],
};
