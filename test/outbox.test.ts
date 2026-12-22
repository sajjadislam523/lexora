import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { pruneTestEmails } from "./outbox";

/**
 * Pruning old test mail from the outbox before a run (P14.3). Works in a folder of its own, never
 * the real outbox.
 */
const NOW = Date.UTC(2026, 11, 23, 12);
const HOUR = 60 * 60 * 1000;

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "lexora-outbox-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function write(msAgo: number, to: string, id: string) {
  const name = `${NOW - msAgo}-${id}.json`;
  await writeFile(path.join(dir, name), JSON.stringify({ to, subject: "Verify" }));
  return name;
}

describe("pruning old test mail", () => {
  it("removes mail to test learners over an hour old, and keeps the rest", async () => {
    const oldTest = [
      await write(HOUR + 1, "it-mail-0f8fad5b@lexora.test", "a"),
      await write(2 * HOUR, "e2e-0f8fad5b@lexora.test", "b"),
      await write(3 * HOUR, "shot-0f8fad5b@lexora.test", "c"),
    ];
    const kept = [
      await write(HOUR - 1000, "it-mail-recent@lexora.test", "d"),
      await write(5 * HOUR, "someone@example.com", "e"),
      await write(5 * HOUR, "it-mail@lexora.test.example.com", "f"),
      await write(5 * HOUR, "dev@lexora.test", "g"),
    ];
    await writeFile(path.join(dir, "notes.txt"), "not a message");
    await writeFile(path.join(dir, `${NOW - 5 * HOUR}-broken.json`), "{");

    expect(await pruneTestEmails(dir, NOW)).toBe(oldTest.length);

    expect((await readdir(dir)).sort()).toEqual(
      [...kept, "notes.txt", `${NOW - 5 * HOUR}-broken.json`].sort(),
    );
  });

  it("does nothing when there is no outbox", async () => {
    expect(await pruneTestEmails(path.join(dir, "missing"), NOW)).toBe(0);
  });
});
