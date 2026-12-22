import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * /api/speaking/attempts against PostgreSQL (P11.7a): each request must authenticate itself and come
 * from the app, it reaches only the learner's own attempts, ratings are all four or none, and what
 * the schema refuses changes nothing. Throwaway rows, removed afterwards. Skipped when no database
 * is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Speaking attempts over the API", () => {
  let mod: {
    collection: typeof import("@/app/api/speaking/attempts/route");
    single: typeof import("@/app/api/speaking/attempts/[id]/route");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const questionId = `it-speak-${run}`;
  const draftId = `it-speak-draft-${run}`;
  const emails = ["a", "b"].map((name) => `it-speak-${name}-${run}@lexora.test`);
  const alice = { id: "", cookie: "" };
  const bob = { id: "", cookie: "" };
  const ratings = {
    fluencyRating: 6,
    vocabularyRating: 7,
    grammarRating: 6,
    pronunciationRating: 5,
  };
  const audio = { audioStorageType: "indexeddb", audioStorageKey: randomUUID() };
  const plain = { questionId, durationSeconds: 0 };

  beforeAll(async () => {
    mod = {
      collection: await import("@/app/api/speaking/attempts/route"),
      single: await import("@/app/api/speaking/attempts/[id]/route"),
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
        body: { name: "Speaker", email, password },
      });
      const response = await mod.auth.api.signInEmail({
        body: { email, password },
        asResponse: true,
      });
      learner.id = user.id;
      learner.cookie = (response.headers.get("set-cookie") ?? "").split(";")[0]!;
    }
    const { db, schema } = mod;
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    await db.insert(schema.speakingQuestions).values(
      [questionId, draftId].map((id) => ({
        id,
        part: "part_1" as const,
        topic: "work" as const,
        question: "What do you do on a normal working day?",
        followUpQuestions: [],
        preparationSeconds: 0,
        difficulty: "beginner" as const,
        speakingSeconds: 30,
        status: id === draftId ? ("draft" as const) : ("published" as const),
        sourceId,
        authoredBy: "test",
      })),
    );
  }, 30_000);

  afterEach(async () => {
    vi.useRealTimers();
    const { db, schema } = mod;
    const learners = [alice.id, bob.id];
    await db
      .delete(schema.speakingAttempts)
      .where(inArray(schema.speakingAttempts.userId, learners));
    await db.delete(schema.requestLimits).where(inArray(schema.requestLimits.userId, learners));
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.users).where(inArray(schema.users.email, emails));
    await db
      .delete(schema.speakingQuestions)
      .where(inArray(schema.speakingQuestions.id, [questionId, draftId]));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  type Sender = { cookie?: string | null; origin?: string | null };
  function request(method: string, body: unknown, { cookie, origin }: Sender) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (cookie !== null) headers.cookie = cookie ?? alice.cookie;
    if (origin !== null) headers.origin = origin ?? APP_ORIGIN;
    return new Request(`${APP_ORIGIN}/api/speaking/attempts`, {
      method,
      headers,
      body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
    });
  }
  const context = (id: string) => ({ params: Promise.resolve({ id }) });
  const save = (body: unknown, sender: Sender = {}) =>
    mod.collection.POST(request("POST", body, sender));
  const change = (id: string, body: unknown, sender: Sender = {}) =>
    mod.single.PATCH(request("PATCH", body, sender), context(id));
  const remove = (id: string, sender: Sender = {}) =>
    mod.single.DELETE(request("DELETE", undefined, sender), context(id));

  const stored = () =>
    mod.db
      .select()
      .from(mod.schema.speakingAttempts)
      .where(inArray(mod.schema.speakingAttempts.userId, [alice.id, bob.id]));
  const savedId = async (body: object = plain, sender?: Sender) => {
    const response = await save(body, sender);
    expect(response.status).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };

  it("saves an answer with its recording's key, ratings and notes, without the user ID", async () => {
    const response = await save({
      questionId,
      durationSeconds: 48,
      audio,
      ratings,
      transcript: "I usually start at nine.",
      notes: "  Too many pauses.  ",
    });
    expect(response.status).toBe(201);
    const body = await response.json();
    const fields = {
      questionId,
      durationSeconds: 48,
      ...audio,
      ...ratings,
      transcript: "I usually start at nine.",
      notes: "Too many pauses.",
    };
    expect(body).toMatchObject(fields);
    expect(JSON.stringify(body)).not.toContain(alice.id);
    expect(await stored()).toMatchObject([{ ...fields, userId: alice.id }]);
  });

  it("saves one attempt when the same recording is sent again, with the latest fields", async () => {
    const recorded = { ...plain, durationSeconds: 48, audio };
    const first = await savedId({ ...recorded, ratings, notes: "First." });
    expect(await savedId({ ...recorded, notes: "Second." })).toBe(first);
    expect(await stored()).toMatchObject([{ notes: "Second.", fluencyRating: null }]);
    // Another learner's attempt is never touched, whatever key they send.
    expect(await savedId(recorded, { cookie: bob.cookie })).not.toBe(first);
    expect(await stored()).toHaveLength(2);
  });

  it("repairs text PostgreSQL can't hold", async () => {
    await savedId({ ...plain, transcript: "One\0 two \ud800" });
    expect(await stored()).toMatchObject([{ transcript: "One two \ufffd" }]);
  });

  it("saves an answer without a recording or ratings", async () => {
    await savedId();
    expect(await stored()).toMatchObject([
      { durationSeconds: 0, audioStorageKey: null, fluencyRating: null, notes: null },
    ]);
  });

  it("changes only the fields sent, and null clears them", async () => {
    const id = await savedId({ ...plain, ratings, notes: "First." });
    const changed = await change(id, { ratings: { ...ratings, fluencyRating: 7 } });
    expect(changed.status).toBe(200);
    const body = await changed.json();
    expect(body).toMatchObject({ fluencyRating: 7, notes: "First." });
    expect(JSON.stringify(body)).not.toContain(alice.id);
    expect((await change(id, { ratings: null, notes: " " })).status).toBe(200);
    expect(await stored()).toMatchObject([
      { fluencyRating: null, pronunciationRating: null, notes: null },
    ]);
  });

  it("deletes the learner's attempt, and then doesn't find it", async () => {
    const id = await savedId();
    const response = await remove(id);
    expect([response.status, await response.json()]).toEqual([200, { deleted: true }]);
    expect(await stored()).toEqual([]);
    expect((await remove(id)).status).toBe(404);
  });

  it("gives another learner's attempt, an unknown ID and a malformed one the same 404", async () => {
    const bobs = await savedId({ ...plain, notes: "Bob's" }, { cookie: bob.cookie });
    for (const id of [bobs, randomUUID(), "not-an-id"]) {
      for (const response of [await change(id, { notes: "Mine" }), await remove(id)]) {
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: "not_found" });
      }
    }
    expect(await stored()).toMatchObject([{ userId: bob.id, notes: "Bob's" }]);
  });

  it("doesn't find an unknown question or an unpublished one", async () => {
    vi.stubEnv("LEXORA_SHOW_DRAFTS", "");
    for (const id of [draftId, "part-1-nothing-here"]) {
      expect((await save({ ...plain, questionId: id })).status).toBe(404);
    }
    vi.unstubAllEnvs();
    expect(await stored()).toEqual([]);
  });

  const { grammarRating: _missing, ...partial } = ratings;
  const editable = [
    ["a partial set of ratings", { ratings: partial }],
    ["a half band", { ratings: { ...ratings, fluencyRating: 6.5 } }],
    ["a rating of 0", { ratings: { ...ratings, fluencyRating: 0 } }],
    ["a rating of 10", { ratings: { ...ratings, fluencyRating: 10 } }],
    ["a transcript that is too long", { transcript: "x".repeat(5_001) }],
    ["notes that are too long", { notes: "x".repeat(2_001) }],
    ["a user ID", { userId: "someone-else" }],
  ] as const;
  it.each([
    ...editable,
    ["audio data", { audioData: "AAAA" }],
    ["a duration without a recording", { durationSeconds: 5 }],
    ["a recording without a duration", { audio }],
    ["a recording that is too long", { audio, durationSeconds: 601 }],
    [
      "a key that isn't a random ID",
      { durationSeconds: 5, audio: { ...audio, audioStorageKey: "alice" } },
    ],
    ["a malformed question ID", { questionId: "../etc" }],
  ] as const)("refuses %s with 400 and saves nothing", async (_, fields) => {
    expect((await save({ ...plain, ...fields })).status).toBe(400);
    expect(await stored()).toEqual([]);
  });

  it.each([
    ...editable,
    ["a new duration", { durationSeconds: 9 }],
    ["another recording", { audio }],
  ] as const)("refuses to change an attempt to %s", async (_, fields) => {
    const id = await savedId({ ...plain, ratings, notes: "Kept." });
    expect((await change(id, fields)).status).toBe(400);
    expect(await stored()).toMatchObject([{ ...ratings, notes: "Kept.", durationSeconds: 0 }]);
  });

  it("refuses a body that isn't JSON", async () => {
    expect((await save("{")).status).toBe(400);
  });

  it("refuses signed-out requests with 401 and other sites with 403", async () => {
    const id = await savedId();
    for (const [sender, status] of [
      [{ cookie: null }, 401],
      [{ origin: "https://evil.example" }, 403],
      [{ origin: null }, 403],
    ] as const) {
      expect((await save(plain, sender)).status).toBe(status);
      expect((await change(id, { notes: "x" }, sender)).status).toBe(status);
      expect((await remove(id, sender)).status).toBe(status);
    }
    expect(await stored()).toMatchObject([{ id, notes: null }]);
  });

  it("allows 30 writes a minute for each learner, then answers 429", async () => {
    // The middle of a minute, so the burst never straddles two windows. Timers stay real.
    const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 30_000);
    vi.useFakeTimers({ toFake: ["Date"], now });
    const id = await savedId();
    for (let i = 2; i <= 30; i++) {
      expect((await change(id, { notes: `${i}` })).status, `request ${i}`).toBe(200);
    }
    for (const refused of [await save(plain), await change(id, { notes: "x" }), await remove(id)]) {
      expect(refused.status).toBe(429);
      expect(refused.headers.get("retry-after")).toBe("30");
    }
    expect(await stored()).toMatchObject([{ notes: "30" }]);
    await savedId(plain, { cookie: bob.cookie });
  });
});
