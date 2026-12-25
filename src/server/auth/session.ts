import "server-only";

import { getSessionCookie } from "better-auth/cookies";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { AUTH_COOKIE_PREFIX } from "@/lib/auth-constants";
import { safeRedirect } from "@/lib/safe-redirect";
import { db } from "@/server/db/client";

import { auth } from "./auth";

/**
 * The validated session, or null for a visitor or an ended session. Better Auth 1.7.7 also answered null
 * when it can't reach the database, which would tell a signed-in learner that their session ended
 * (P13.4). So for a request with a session cookie, null counts only while the database answers;
 * otherwise this throws, and the page or endpoint says that Lexora isn't available.
 */
async function readSession(requestHeaders: Headers) {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session && getSessionCookie(requestHeaders, { cookiePrefix: AUTH_COOKIE_PREFIX })) {
    await db.execute(sql`select 1`);
  }
  return session;
}

/** The validated session for this request, or null. Deduplicated per request. */
export const getSession = cache(async () => readSession(await headers()));

/**
 * The validated session for a route handler's request, or null. Route handlers answer with a
 * status code (401) instead of redirecting, so API callers can react — e.g. the save gate.
 */
export async function getRequestSession(request: Request) {
  return readSession(request.headers);
}

/**
 * Returns the session or redirects to sign-in. This is the authoritative check — the proxy only
 * looks for a cookie. Call it in every protected layout, page, server action and route handler.
 */
export async function requireSession() {
  const session = await getSession();
  if (session) return session;

  const requestHeaders = await headers();
  const params = new URLSearchParams({ next: safeRedirect(requestHeaders.get("x-lexora-path")) });
  // A cookie that no longer maps to a valid session means it expired or was revoked.
  if (getSessionCookie(requestHeaders, { cookiePrefix: AUTH_COOKIE_PREFIX })) {
    params.set("reason", "session-expired");
  }
  redirect(`/sign-in?${params.toString()}`);
}

/** The only user fields that may cross into client components. */
export type SafeUser = { id: string; name: string; email: string };

export function toSafeUser(user: { id: string; name: string; email: string }): SafeUser {
  return { id: user.id, name: user.name, email: user.email };
}
