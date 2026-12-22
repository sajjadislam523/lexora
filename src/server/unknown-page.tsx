import "server-only";

import { notFound } from "next/navigation";

import { requireSession } from "@/server/auth/session";

/**
 * The page of each signed-in area's `[...unknown]` route: a 404 rendered for the request (P13.5).
 * Without it, Next.js answers with the 404 page it made at build time, whose scripts have no nonce,
 * so the area's Content-Security-Policy would stop them all.
 */
export default async function UnknownPage() {
  await requireSession();
  notFound();
}
