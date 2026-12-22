import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

import postgres from "postgres";

import { ALLOW_REMOTE_DB, guardDatabaseTarget } from "../scripts/database-target";

/**
 * Throwaway learners for the end-to-end suites, shared by the HTTP suite's global setup
 * (e2e/global-setup.ts) and the browser tests' (e2e/browser/global-setup.ts): the database guard,
 * signing up over HTTP and deleting afterwards. Sign-up is limited to three a minute for each
 * client address, so the browser tests sign up from an address of their own (`someIp`): run right
 * after the HTTP suite, or again straight away, they never share its count.
 */
export type Learner = { email: string; cookie: string };

/**
 * Finds the database the server under test uses and refuses anything but a local one, before a
 * setup writes to it: locally from .env.local (as in test/setup.ts), in CI from the workflow.
 */
export function prepareLocalDatabase(operation: string) {
  // Read the remote override from the shell before .env.local can supply it.
  const allowRemote = process.env[ALLOW_REMOTE_DB];
  if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
  // The teardowns delete the E2E learners from DATABASE_URL: local databases only.
  guardDatabaseTarget(process.env.DATABASE_URL, operation, allowRemote);
}

/** A random address in the benchmarking range (RFC 2544, 198.18.0.0/15): 2^17 to choose from. */
export const someIp = () => `198.${18 + randomInt(2)}.${randomInt(256)}.${randomInt(1, 255)}`;

/** Signs up a new learner and returns its session cookie, which is never logged. */
export async function signUp(
  baseUrl: string,
  name: string,
  { clientAddress }: { clientAddress?: string } = {},
): Promise<Learner> {
  const email = `e2e-${randomUUID()}@lexora.test`;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    origin: new URL(baseUrl).origin,
  };
  if (clientAddress) headers["x-forwarded-for"] = clientAddress;
  const response = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name, email, password: randomBytes(12).toString("hex") }),
  });
  if (response.status !== 200) throw new Error(`E2E sign-up failed: ${response.status}`);
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0]!)
    .filter((c) => c.includes("session_token"))
    .join("; ");
  if (!cookie) throw new Error("E2E sign-up returned no session cookie");
  return { email, cookie };
}

/**
 * The learner's session as a Playwright storage state, for the browser global setup and the
 * journeys' fixture. Plain data, so this file needs no Playwright import (Vitest's setup loads it).
 */
export function storageStateFor(learner: Learner, baseUrl: string) {
  const url = new URL(baseUrl);
  const cookies = learner.cookie.split("; ").map((pair) => {
    const at = pair.indexOf("=");
    return {
      name: pair.slice(0, at),
      value: pair.slice(at + 1),
      domain: url.hostname,
      path: "/",
      expires: -1,
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "Lax" as const,
    };
  });
  return { cookies, origins: [] };
}

/** Runs `task` on the database the server under test uses, when there is one. */
export async function withDatabase(task: (sql: ReturnType<typeof postgres>) => Promise<unknown>) {
  if (!process.env.DATABASE_URL) return;
  const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
  try {
    await task(sql);
  } finally {
    await sql.end();
  }
}

/** Deletes the learners, with everything that belongs to them. */
export async function deleteLearners(sql: ReturnType<typeof postgres>, learners: Learner[]) {
  await sql`delete from users where email in ${sql(learners.map((l) => l.email))}`;
}
