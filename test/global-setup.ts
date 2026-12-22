import { existsSync } from "node:fs";

import { guardLocalOnly } from "../scripts/database-target";

import { sweepTempDatabases } from "./temp-database";

/**
 * Once per test run, before any test file (P14.2): drops the temporary databases earlier runs
 * left behind, on the local database only. A run without a database (unit tests only) skips it,
 * and so does one whose database is down: the integration tests report that themselves.
 */
export default async function setup() {
  if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.DATABASE_URL;
  if (!url) return;
  // Before connecting, as test/setup.ts does in each worker.
  guardLocalOnly(url, "the test suite");
  try {
    const { dropped, skipped } = await sweepTempDatabases(url);
    if (dropped.length > 0) {
      console.info(`Removed ${dropped.length} test database(s) left by earlier runs.`);
    }
    if (skipped.length > 0) {
      console.info(
        `Kept ${skipped.length} old test database(s) still in use; the next run retries.`,
      );
    }
  } catch (error) {
    console.warn(
      "Couldn't check for leftover test databases:",
      error instanceof Error ? error.name : "error",
    );
  }
}
