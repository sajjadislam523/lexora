import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { STALE_AFTER_MS, sweepTempDatabases, tempDatabaseName } from "./temp-database";

/**
 * The sweep against the local database (P14.2): it drops what earlier runs left, keeps what a
 * run may still be using, and never touches another database.
 */
const url = process.env.DATABASE_URL!;
const admin = postgres(url, { max: 1, onnotice: () => {} });
const hex = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);
const exists = async (name: string) =>
  (await admin`select 1 from pg_database where datname = ${name}`).length === 1;

const legacy = `lexora_it_${hex()}`;
const stale = tempDatabaseName(Date.now() - STALE_AFTER_MS - 60_000);
const fresh = tempDatabaseName();
const inUse = `lexora_it_${hex()}`;
let holding: postgres.Sql | undefined;

beforeAll(async () => {
  for (const name of [legacy, stale, fresh, inUse]) await admin.unsafe(`create database "${name}"`);
  const target = new URL(url);
  target.pathname = `/${inUse}`;
  holding = postgres(target.toString(), { max: 1 });
  await holding`select 1`;
});

afterAll(async () => {
  await holding?.end();
  for (const name of [legacy, stale, fresh, inUse]) {
    await admin.unsafe(`drop database if exists "${name}" with (force)`);
  }
  await admin.end();
});

describe("sweeping leftover test databases (P14.2)", () => {
  it("drops the old ones, keeps a fresh one and one in use, and nothing else", async () => {
    const { dropped, skipped } = await sweepTempDatabases(url);
    expect(dropped).toEqual(expect.arrayContaining([legacy, stale]));
    expect(dropped).not.toContain(fresh);
    expect(dropped).not.toContain(inUse);
    expect(skipped).toContain(inUse);
    expect(await exists(legacy)).toBe(false);
    expect(await exists(stale)).toBe(false);
    expect(await exists(fresh)).toBe(true);
    expect(await exists(inUse)).toBe(true);
    expect(await exists(new URL(url).pathname.slice(1))).toBe(true);
  });
});
