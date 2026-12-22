import { randomUUID } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { connect, type Database } from "@/server/db/connect";

import { guardLocalOnly } from "../scripts/database-target";

interface Journal {
  entries: { tag: string }[];
}

export const TEMP_DATABASE_PREFIX = "lexora_it_";

/** How old a temporary database must be before a later run may drop it (P14.2). */
export const STALE_AFTER_MS = 60 * 60 * 1000;

/** Names made before P14.2: no creation time, so always left over from an older run. */
const LEGACY_NAME = /^lexora_it_[0-9a-f]{12}$/;
/** `lexora_it_<creation time in ms, base 36>_<8 random hex digits>`. */
const TIMED_NAME = /^lexora_it_([0-9a-z]{1,12})_[0-9a-f]{8}$/;

/** A temporary database's name, which records when it was made (P14.2). */
export function tempDatabaseName(now = Date.now()): string {
  return `${TEMP_DATABASE_PREFIX}${now.toString(36)}_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

/**
 * The temporary databases a run may drop: every one named before P14.2, and those made more than
 * `maxAgeMs` ago. A newer one may belong to a run still going in another terminal, so it stays.
 * Other names, including the development database's, are never returned.
 */
export function staleTempDatabases(
  names: readonly string[],
  now = Date.now(),
  maxAgeMs = STALE_AFTER_MS,
): string[] {
  return names.filter((name) => {
    if (LEGACY_NAME.test(name)) return true;
    const made = TIMED_NAME.exec(name)?.[1];
    return made !== undefined && now - Number.parseInt(made, 36) > maxAgeMs;
  });
}

/**
 * Drops the temporary databases earlier runs left behind on DATABASE_URL's server, which happens
 * when a run is stopped or its cleanup times out (P14.2). Local servers only, with no override. A
 * database with an open connection is skipped, and is tried again by the next run. Returns the
 * names dropped.
 */
export async function sweepTempDatabases(
  url: string,
  now = Date.now(),
): Promise<{ dropped: string[]; skipped: string[] }> {
  guardLocalOnly(url, "the test-database sweep");
  const admin = postgres(url, { max: 1, onnotice: () => {} });
  const dropped: string[] = [];
  const skipped: string[] = [];
  try {
    const rows = await admin<{ datname: string }[]>`
      select datname from pg_database where datname like ${`${TEMP_DATABASE_PREFIX}%`}`;
    for (const name of staleTempDatabases(
      rows.map((row) => row.datname),
      now,
    )) {
      const [activity] = await admin<{ connections: number }[]>`
        select count(*)::int as connections from pg_stat_activity where datname = ${name}`;
      if ((activity?.connections ?? 0) > 0) {
        skipped.push(name);
        continue;
      }
      try {
        // No `with (force)`: a database someone connected to since the check above stays.
        await admin.unsafe(`drop database if exists "${name}"`);
        dropped.push(name);
      } catch {
        skipped.push(name);
      }
    }
  } finally {
    await admin.end();
  }
  return { dropped, skipped };
}

/**
 * A throwaway PostgreSQL database with every migration applied, for tests that import content
 * (which works on the whole content set and so can't share the development database).
 * Created next to DATABASE_URL's database and dropped afterwards. A local server only, with no
 * override (P14.2): it creates and drops databases.
 *
 * With `upTo`, only the migrations up to and including that journal tag are applied, so a test
 * can add data in an older shape and then apply the rest with
 * `migrate(db, { migrationsFolder: "drizzle" })`, as a deployment would.
 */
export async function createTempDatabase(
  options: { upTo?: string } = {},
): Promise<{ db: Database; drop: () => Promise<void> }> {
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("DATABASE_URL is not set");
  guardLocalOnly(base, "a temporary test database");

  const folder = options.upTo ? await partialMigrations(options.upTo) : undefined;

  const name = tempDatabaseName();
  const admin = postgres(base, { max: 1, onnotice: () => {} });
  const url = new URL(base);
  url.pathname = `/${name}`;
  let db: Database | undefined;
  let created = false;
  try {
    await admin.unsafe(`create database "${name}"`);
    created = true;
    db = connect(url.toString(), { max: 2 });
    await migrate(db, { migrationsFolder: folder ?? "drizzle" });
  } catch (error) {
    // Nothing else would drop the database or remove the copied migrations folder (P14.3).
    await db?.$client.end().catch(() => {});
    if (created)
      await admin.unsafe(`drop database if exists "${name}" with (force)`).catch(() => {});
    await admin.end().catch(() => {});
    if (folder) await rm(folder, { recursive: true, force: true });
    throw error;
  }
  // Assigned in the try block; a closure can't see that, so it gets its own constant.
  const ready = db;

  return {
    db: ready,
    drop: async () => {
      await ready.$client.end();
      await admin.unsafe(`drop database if exists "${name}" with (force)`);
      await admin.end();
      if (folder) await rm(folder, { recursive: true, force: true });
    },
  };
}

/** A copy of drizzle/ whose journal stops at `tag`. */
async function partialMigrations(tag: string): Promise<string> {
  const journal = JSON.parse(await readFile("drizzle/meta/_journal.json", "utf8")) as Journal;
  const last = journal.entries.findIndex((entry) => entry.tag === tag);
  if (last < 0) throw new Error(`unknown migration tag: ${tag}`);
  const entries = journal.entries.slice(0, last + 1);

  const folder = await mkdtemp(path.join(tmpdir(), "lexora-migrations-"));
  await mkdir(path.join(folder, "meta"));
  for (const entry of entries) {
    await copyFile(path.join("drizzle", `${entry.tag}.sql`), path.join(folder, `${entry.tag}.sql`));
  }
  await writeFile(
    path.join(folder, "meta", "_journal.json"),
    JSON.stringify({ ...journal, entries }, null, 2),
  );
  return folder;
}
