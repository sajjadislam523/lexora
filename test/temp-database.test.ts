import { afterEach, describe, expect, it, vi } from "vitest";

import { RemoteDatabaseError } from "../scripts/database-target";

import {
  createTempDatabase,
  STALE_AFTER_MS,
  staleTempDatabases,
  sweepTempDatabases,
  tempDatabaseName,
} from "./temp-database";

/**
 * Temporary test databases (P14.2): their names, which ones a run may drop, and that neither the
 * helper nor the sweep goes near a remote server. Nothing here connects to a database: the remote
 * host is on the reserved `.invalid` domain (RFC 6761).
 */
const NOW = Date.UTC(2026, 11, 23, 12);
const REMOTE = "postgres://owner:s3cret-pw@remote-db.invalid:5432/neondb";

afterEach(() => vi.unstubAllEnvs());

describe("a temporary database's name", () => {
  it("records when it was made, and is a plain identifier", () => {
    const name = tempDatabaseName(NOW);
    expect(name).toMatch(/^lexora_it_[0-9a-z]+_[0-9a-f]{8}$/);
    expect(Number.parseInt(name.split("_")[2]!, 36)).toBe(NOW);
    expect(tempDatabaseName(NOW)).not.toBe(name);
  });
});

describe("the databases a run may drop", () => {
  const made = (msAgo: number) => tempDatabaseName(NOW - msAgo);

  it("drops every one named before P14.2, and those over an hour old", () => {
    const legacy = "lexora_it_0f8fad5bd9cb";
    const old = made(STALE_AFTER_MS + 1);
    expect(staleTempDatabases([legacy, old], NOW)).toEqual([legacy, old]);
  });

  it("keeps one made within the hour, which another run may still be using", () => {
    expect(staleTempDatabases([made(0), made(STALE_AFTER_MS)], NOW)).toEqual([]);
  });

  it("never touches any other database", () => {
    expect(
      staleTempDatabases(
        [
          "lexora",
          "neondb",
          "postgres",
          "lexora_it_",
          "lexora_it_short",
          "lexora_it_0f8fad5bd9cbX",
          "my_lexora_it_0f8fad5bd9cb",
        ],
        NOW,
      ),
    ).toEqual([]);
  });
});

describe("a remote server (P14.2)", () => {
  it("is refused by the helper before it connects", async () => {
    vi.stubEnv("DATABASE_URL", REMOTE);
    await expect(createTempDatabase()).rejects.toBeInstanceOf(RemoteDatabaseError);
  });

  it("is refused by the sweep before it connects", async () => {
    await expect(sweepTempDatabases(REMOTE)).rejects.toBeInstanceOf(RemoteDatabaseError);
  });

  it("is refused for a URL without a host when PGHOST names a remote one", async () => {
    vi.stubEnv("PGHOST", "remote-db.invalid");
    await expect(sweepTempDatabases("postgres:///lexora")).rejects.toBeInstanceOf(
      RemoteDatabaseError,
    );
  });
});
