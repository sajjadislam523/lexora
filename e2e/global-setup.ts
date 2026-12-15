import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

import postgres from "postgres";
import type { TestProject } from "vitest/node";

import { ALLOW_REMOTE_DB, guardDatabaseTarget } from "../scripts/database-target";

import { removeTestPrompts } from "./test-prompts";

/**
 * Two throwaway learners for the whole E2E run, signed up once over HTTP (sign-up is rate limited
 * to three a minute) and deleted afterwards. Tests read them with `inject("learners")`.
 */
export type Learner = { email: string; cookie: string };

declare module "vitest" {
  export interface ProvidedContext {
    learners: [Learner, Learner];
  }
}

// Read the remote override from the shell before .env.local can supply it.
const allowRemote = process.env[ALLOW_REMOTE_DB];

// Locally the database comes from .env.local (as in test/setup.ts); in CI from the workflow.
if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
// The teardown deletes the E2E learners from DATABASE_URL: local databases only.
guardDatabaseTarget(process.env.DATABASE_URL, "the E2E suite", allowRemote);

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

async function signUp(name: string): Promise<Learner> {
  const email = `e2e-${randomUUID()}@lexora.test`;
  const response = await fetch(`${BASE_URL}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: new URL(BASE_URL).origin },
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

/** Runs `task` on the database the server under test uses, when there is one. */
async function withDatabase(task: (sql: ReturnType<typeof postgres>) => Promise<unknown>) {
  if (!process.env.DATABASE_URL) return;
  const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
  try {
    await task(sql);
  } finally {
    await sql.end();
  }
}

export default async function setup(project: TestProject) {
  // Left over from a run that was killed: a published one would make `content:import` refuse.
  await withDatabase(removeTestPrompts);
  const learners: [Learner, Learner] = [
    await signUp("E2E Learner A"),
    await signUp("E2E Learner B"),
  ];
  project.provide("learners", learners);

  return () =>
    withDatabase(async (sql) => {
      await sql`delete from users where email in ${sql(learners.map((l) => l.email))}`;
      await removeTestPrompts(sql);
    });
}
