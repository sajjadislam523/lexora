import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { KEY_FIELDS, KEY_ONLY, passageRows, QUESTION_COUNT } from "./reading-lab-fixture";

/**
 * /api/reading/attempts and its repository against PostgreSQL (P31.3): each request authenticates
 * itself and comes from the app, it reaches only the learner's own attempts, a save never replaces
 * a newer one, and nothing before the check says a word of the answer key.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Reading attempts over the API", () => {
  let mod: {
    collection: typeof import("@/app/api/reading/attempts/route");
    single: typeof import("@/app/api/reading/attempts/[id]/route");
    attempts: typeof import("@/server/repositories/reading-attempts");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const rows = passageRows();
  const emails = ["a", "b"].map(
    (name) => `it-read-${name}-${randomUUID().slice(0, 8)}@lexora.test`,
  );
  const alice = { id: "", cookie: "" };
  const bob = { id: "", cookie: "" };

  beforeAll(async () => {
    mod = {
      collection: await import("@/app/api/reading/attempts/route"),
      single: await import("@/app/api/reading/attempts/[id]/route"),
      attempts: await import("@/server/repositories/reading-attempts"),
      auth: (await import("@/server/auth/auth")).auth,
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
    };
    for (const [learner, email] of [
      [alice, emails[0]!],
      [bob, emails[1]!],
    ] as const) {
      const password = randomBytes(12).toString("hex");
      const { user } = await mod.auth.api.signUpEmail({
        body: { name: "Reader", email, password },
      });
      const response = await mod.auth.api.signInEmail({
        body: { email, password },
        asResponse: true,
      });
      learner.id = user.id;
      learner.cookie = (response.headers.get("set-cookie") ?? "").split(";")[0]!;
    }
    await rows.add(mod.db, mod.schema);
  }, 30_000);

  afterEach(async () => {
    const { db, schema } = mod;
    const learners = [alice.id, bob.id];
    await db.delete(schema.readingAttempts).where(inArray(schema.readingAttempts.userId, learners));
    await db.delete(schema.requestLimits).where(inArray(schema.requestLimits.userId, learners));
  });

  afterAll(async () => {
    if (!mod) return;
    await rows.remove(mod.db, mod.schema);
    await mod.db.delete(mod.schema.users).where(inArray(mod.schema.users.email, emails));
    await mod.db.$client.end();
  });

  type Sender = { cookie?: string | null; origin?: string | null };
  function request(method: string, body: unknown, { cookie, origin }: Sender) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (cookie !== null) headers.cookie = cookie ?? alice.cookie;
    if (origin !== null) headers.origin = origin ?? APP_ORIGIN;
    return new Request(`${APP_ORIGIN}/api/reading/attempts`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  const context = (id: string) => ({ params: Promise.resolve({ id }) });
  const start = (body: unknown = { passageId: rows.ids.published }, sender: Sender = {}) =>
    mod.collection.POST(request("POST", body, sender));
  const save = (id: string, body: unknown, sender: Sender = {}) =>
    mod.single.PATCH(request("PATCH", body, sender), context(id));
  const startedId = async () => {
    const response = await start();
    expect(response.status).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };
  const stored = async (id: string) =>
    (
      await mod.db
        .select()
        .from(mod.schema.readingAttempts)
        .where(eq(mod.schema.readingAttempts.id, id))
    )[0]!;
  const noKey = (sent: string) => {
    for (const text of KEY_ONLY) expect(sent).not.toContain(text);
    for (const field of KEY_FIELDS) expect(sent).not.toContain(`"${field}"`);
  };

  it("starts an attempt on a published passage, and answers with its ID only", async () => {
    const response = await start();
    expect(response.status).toBe(201);
    const body = (await response.json()) as { id: string };
    expect(Object.keys(body)).toEqual(["id"]);
    expect(await stored(body.id)).toMatchObject({
      userId: alice.id,
      answers: {},
      revision: 0,
      checkedAt: null,
    });
  });

  it("starts nothing on a draft, retired or unknown passage, or with another field", async () => {
    for (const passageId of [rows.ids.draft, rows.ids.retired, "reading-none"]) {
      expect((await start({ passageId })).status, passageId).toBe(404);
    }
    const passageId = rows.ids.published;
    for (const body of [{}, { passageId: "bad\0id" }, { passageId, userId: bob.id }, "text"]) {
      expect((await start(body)).status).toBe(400);
    }
  });

  it("refuses someone signed out and another site", async () => {
    const id = await startedId();
    const body = { answers: { spring: "true" }, revision: 0 };
    for (const send of [
      (sender: Sender) => start(undefined, sender),
      (sender: Sender) => save(id, body, sender),
    ]) {
      expect((await send({ cookie: null })).status).toBe(401);
      expect((await send({ origin: "https://evil.example" })).status).toBe(403);
      expect((await send({ origin: null })).status).toBe(403);
    }
    expect(await stored(id)).toMatchObject({ answers: {}, revision: 0 });
  });

  it("saves the answers, without saying which are right", async () => {
    const id = await startedId();
    const response = await save(id, {
      answers: { spring: "true", stone: "grey  stone", lamp: "   " },
      revision: 0,
    });
    expect(response.status).toBe(200);
    expect(Object.keys((await response.json()) as object).sort()).toEqual([
      "revision",
      "updatedAt",
    ]);
    // Kept as typed; a blank answer is no answer.
    expect(await stored(id)).toMatchObject({
      answers: { spring: "true", stone: "grey  stone" },
      revision: 1,
    });
  });

  it("never lets an older save replace a newer one, and accepts a repeated one", async () => {
    const id = await startedId();
    const first = { answers: { spring: "true", cost: "false" }, revision: 0 };
    expect((await save(id, first)).status).toBe(200);
    // The same save again, because its answer was lost.
    const repeated = await save(id, first);
    expect(repeated.status).toBe(200);
    expect(await repeated.json()).toMatchObject({ revision: 1 });
    // Another tab, based on the empty attempt.
    const stale = await save(id, { answers: { spring: "false" }, revision: 0 });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({ error: "stale_revision", revision: 1 });
    expect((await stored(id)).answers).toEqual(first.answers);
  });

  it("refuses to change a checked attempt", async () => {
    const id = await startedId();
    await mod.db
      .update(mod.schema.readingAttempts)
      .set({
        marks: [{ question: "spring", answer: "", correct: false }],
        correctCount: 0,
        questionCount: 1,
        checkedAt: new Date(),
      })
      .where(eq(mod.schema.readingAttempts.id, id));
    const response = await save(id, { answers: { spring: "true" }, revision: 0 });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "attempt_finished" });
    expect((await stored(id)).answers).toEqual({});
  });

  it("refuses what isn't a set of answers", async () => {
    const id = await startedId();
    const many = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`q-${i}`, "true"]));
    for (const body of [
      { answers: { spring: "true" } },
      { answers: { spring: "a".repeat(101) }, revision: 0 },
      { answers: { "Not a key": "true" }, revision: 0 },
      { answers: many, revision: 0 },
      { answers: { spring: 1 }, revision: 0 },
      { answers: {}, revision: -1 },
      { answers: {}, revision: 0, checkedAt: "2026-12-29" },
    ]) {
      expect((await save(id, body)).status, JSON.stringify(body).slice(0, 80)).toBe(400);
    }
    expect((await stored(id)).revision).toBe(0);
  });

  it("is nobody else's to open or change, and says no more than for a missing one", async () => {
    const id = await startedId();
    const body = { answers: { spring: "false" }, revision: 0 };
    const theirs = { cookie: bob.cookie };
    for (const [target, sender] of [
      [id, theirs],
      [randomUUID(), {}],
      ["not-a-uuid", {}],
    ] as const) {
      const response = await save(target, body, sender);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
    expect(await mod.attempts.getReadingAttemptWithPassage(bob.id, id)).toBeNull();
    expect(await mod.attempts.getReadingAttemptWithPassage(alice.id, "not-a-uuid")).toBeNull();
    expect(await mod.attempts.listReadingAttempts(bob.id, { limit: 5 })).toEqual([]);
    expect(await mod.attempts.getOpenReadingAttempt(bob.id, rows.ids.published)).toBeNull();
    expect((await stored(id)).answers).toEqual({});
  });

  it("opens and lists an unchecked attempt without a word of the answer key", async () => {
    const id = await startedId();
    await save(id, { answers: { spring: "true", cost: "false" }, revision: 0 });
    const found = await mod.attempts.getReadingAttemptWithPassage(alice.id, id);
    expect(found).toMatchObject({
      attempt: { id, answers: { spring: "true", cost: "false" }, revision: 1 },
      passage: { id: rows.ids.published, questionCount: QUESTION_COUNT },
    });
    noKey(JSON.stringify(found));
    expect(JSON.stringify(found!.passage)).not.toContain('"answer"');

    const listed = await mod.attempts.listReadingAttempts(alice.id, { limit: 5 });
    expect(listed).toMatchObject([
      { id, answered: 2, questionCount: QUESTION_COUNT, correctCount: null, checkedAt: null },
    ]);
    noKey(JSON.stringify(listed));
    expect(await mod.attempts.getOpenReadingAttempt(alice.id, rows.ids.published)).toMatchObject({
      id,
      answered: 2,
    });
  });

  it("still opens an attempt whose passage was retired since", async () => {
    const id = await startedId();
    const setStatus = (status: "published" | "retired") =>
      mod.db
        .update(mod.schema.readingPassages)
        .set({ status })
        .where(eq(mod.schema.readingPassages.id, rows.ids.published));
    await setStatus("retired");
    try {
      expect(await mod.attempts.getReadingAttemptWithPassage(alice.id, id)).not.toBeNull();
      expect((await start()).status).toBe(404);
    } finally {
      await setStatus("published");
    }
  });

  it("limits how often a learner starts attempts", async () => {
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await start()).status);
    expect(statuses.slice(0, 20).every((status) => status === 201)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});
