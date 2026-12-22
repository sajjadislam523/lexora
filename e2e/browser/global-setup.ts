import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import type { FullConfig } from "@playwright/test";

import { deleteLearners, prepareLocalDatabase, signUp, someIp, withDatabase } from "../learners";
import { addTestPrompts, removeTestPrompts } from "../test-prompts";

/**
 * One throwaway learner for the browser tests, signed in through a storage state file, and the
 * shared test prompts (e2e/test-prompts.ts) for the whole run. No browser test removes the prompts,
 * so they are added once here. The teardown Playwright runs afterwards deletes the learner, the
 * prompts and the file. The learner signs up from an address of its own, so the HTTP suite's
 * sign-ups just before never count against it (e2e/learners.ts).
 */
export default async function globalSetup(config: FullConfig) {
  prepareLocalDatabase("the browser tests");
  // The prompts go into the database the server uses; without it the tests have nothing to open.
  if (!process.env.DATABASE_URL) {
    throw new Error("The browser tests need DATABASE_URL: the database the server uses.");
  }
  const { baseURL, storageState } = config.projects[0]!.use;
  if (!baseURL || typeof storageState !== "string") {
    throw new Error("playwright.config.ts must set baseURL and a storageState path.");
  }
  try {
    await fetch(baseURL);
  } catch {
    throw new Error(`No server at ${baseURL}: run \`pnpm build && pnpm start\` first.`);
  }

  // Left over from a run that was killed: a published one would make `content:import` refuse.
  await withDatabase(removeTestPrompts);
  const learner = await signUp(baseURL, "E2E Browser Learner", { clientAddress: someIp() });
  const statePath = path.resolve(storageState);
  const cleanUp = async () => {
    await withDatabase(async (sql) => {
      await deleteLearners(sql, [learner]);
      await removeTestPrompts(sql);
    });
    await rm(statePath, { force: true });
  };

  try {
    await withDatabase(addTestPrompts);
    const url = new URL(baseURL);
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
    await mkdir(path.dirname(statePath), { recursive: true });
    await writeFile(statePath, JSON.stringify({ cookies, origins: [] }));
  } catch (error) {
    // A failed setup leaves no learner and, above all, no published test prompt behind.
    await cleanUp();
    throw error;
  }

  return cleanUp;
}
