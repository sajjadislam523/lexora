import { randomUUID } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { connect, type Database } from "@/server/db/connect";

interface Journal {
  entries: { tag: string }[];
}

/**
 * A throwaway PostgreSQL database with every migration applied, for tests that import content
 * (which works on the whole content set and so can't share the development database).
 * Created next to DATABASE_URL's database and dropped afterwards.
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

  const folder = options.upTo ? await partialMigrations(options.upTo) : undefined;

  const name = `lexora_it_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const admin = postgres(base, { max: 1, onnotice: () => {} });
  const url = new URL(base);
  url.pathname = `/${name}`;
  let db: Database;
  try {
    await admin.unsafe(`create database "${name}"`);
    db = connect(url.toString(), { max: 2 });
    await migrate(db, { migrationsFolder: folder ?? "drizzle" });
  } catch (error) {
    // The copied migrations folder would otherwise be left behind.
    if (folder) await rm(folder, { recursive: true, force: true });
    throw error;
  }

  return {
    db,
    drop: async () => {
      await db.$client.end();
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
