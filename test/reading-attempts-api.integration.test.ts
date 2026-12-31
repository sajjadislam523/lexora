import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  EXPRESSIONS,
  KEY_FIELDS,
  KEY_ONLY,
  passageRows,
  QUESTION_COUNT,
  RIGHT_ANSWERS,
} from "./reading-lab-fixture";

/**
 * /api/reading/attempts and its repository against PostgreSQL (P31.3–P31.5): each request authenticates
 * itself and comes from the app, it reaches only the learner's own attempts, a save never replaces
 * a newer one, and nothing before the check says a word of the answer key.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Reading attempts over the API", () => {
  let mod: {
    collection: typeof import("@/app/api/reading/attempts/route");
    check: typeof import("@/app/api/reading/attempts/[id]/check/route");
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
      check: await import("@/app/api/reading/attempts/[id]/check/route"),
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
  const check = (id: string, revision: unknown, sender: Sender = {}, elapsedSeconds?: number) =>
    mod.check.POST(request("POST", { revision, elapsedSeconds }, sender), context(id));
  const remove = (id: string, sender: Sender = {}) =>
    mod.single.DELETE(request("DELETE", undefined, sender), context(id));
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
      (sender: Sender) => check(id, 0, sender),
      (sender: Sender) => remove(id, sender),
    ]) {
      expect((await send({ cookie: null })).status).toBe(401);
      expect((await send({ origin: "https://evil.example" })).status).toBe(403);
      expect((await send({ origin: null })).status).toBe(403);
    }
    expect(await stored(id)).toMatchObject({ answers: {}, revision: 0, checkedAt: null });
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

  it("keeps the longest time the timer ran, up to the check", async () => {
    const id = await startedId();
    const time = async () => (await stored(id)).elapsedSeconds;
    expect(await time()).toBe(0);
    await save(id, { answers: {}, revision: 0, elapsedSeconds: 90 });
    expect(await time()).toBe(90);
    // Another tab that ran for less, and a page from before the timer.
    await save(id, { answers: { spring: "true" }, revision: 1, elapsedSeconds: 30 });
    await save(id, { answers: {}, revision: 2 });
    expect(await time()).toBe(90);
    // A refused save takes its time with it.
    expect((await save(id, { answers: {}, revision: 0, elapsedSeconds: 500 })).status).toBe(409);
    expect((await check(id, 0, {}, 500)).status).toBe(409);
    expect(await time()).toBe(90);

    expect((await check(id, 3, {}, 1234)).status).toBe(200);
    expect(await time()).toBe(1234);
    // A checked attempt's time can't change.
    await check(id, 3, {}, 5000);
    await save(id, { answers: {}, revision: 3, elapsedSeconds: 5000 });
    expect(await time()).toBe(1234);
    const found = await mod.attempts.getReadingAttemptWithPassage(alice.id, id);
    expect(found!.attempt.elapsedSeconds).toBe(1234);
    expect(await mod.attempts.listReadingAttempts(alice.id, { limit: 1 })).toMatchObject([
      { elapsedSeconds: 1234 },
    ]);
  });

  it("refuses to change a checked attempt", async () => {
    const id = await startedId();
    expect((await check(id, 0)).status).toBe(200);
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
      { answers: {}, revision: 0, elapsedSeconds: -1 },
      { answers: {}, revision: 0, elapsedSeconds: 1.5 },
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
      const checked = await check(target, 0, sender);
      expect(checked.status).toBe(404);
      expect(await checked.json()).toEqual({ error: "not_found" });
      const removed = await remove(target, sender);
      expect(removed.status).toBe(404);
      expect(await removed.json()).toEqual({ error: "not_found" });
    }
    expect(await mod.attempts.getReadingAttemptWithPassage(bob.id, id)).toBeNull();
    expect(await mod.attempts.getReadingAttemptWithPassage(alice.id, "not-a-uuid")).toBeNull();
    expect(await mod.attempts.listReadingAttempts(bob.id, { limit: 5 })).toEqual([]);
    expect(await mod.attempts.getOpenReadingAttempt(bob.id, rows.ids.published)).toBeNull();
    expect(await stored(id)).toMatchObject({ answers: {}, checkedAt: null });
  });

  it("marks the saved answers once, and only then shows the answer key", async () => {
    const id = await startedId();
    const answers = { ...RIGHT_ANSWERS, spring: "false", stone: " Gray  Stone. ", lamp: "colur" };
    delete (answers as Record<string, string>).museum;
    await save(id, { answers, revision: 0 });
    const right = QUESTION_COUNT - 3;

    const response = await check(id, 1);
    expect(response.status).toBe(200);
    const score = { correctCount: right, questionCount: QUESTION_COUNT };
    expect(await response.json()).toEqual(score);
    const row = await stored(id);
    expect(row).toMatchObject({ ...score, revision: 1 });
    expect(row.marks).toHaveLength(QUESTION_COUNT);

    const found = await mod.attempts.getReadingAttemptWithPassage(alice.id, id);
    expect(found!.result).toMatchObject({ ...score, checkedAt: row.checkedAt });
    expect(found!.result!.questions).toMatchObject({
      spring: { answer: "false", correct: false, right: ["true"] },
      stone: { correct: true, right: ["grey stone", "gray stone"] },
      lamp: { correct: false },
      museum: { answer: "", correct: false },
    });
    expect(found!.result!.questions.spring!.reason).toBe(KEY_ONLY[0]);
    expect(found!.result!.expressions).toEqual(EXPRESSIONS);

    // A retry, or a second tab, gets the first result and changes nothing.
    const again = await check(id, 1);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(score);
    expect((await stored(id)).checkedAt).toEqual(row.checkedAt);
    expect(await mod.attempts.getOpenReadingAttempt(alice.id, rows.ids.published)).toBeNull();
    expect(await mod.attempts.listReadingAttempts(alice.id, { limit: 5 })).toMatchObject([score]);
  });

  it("never marks answers the learner isn't looking at", async () => {
    const id = await startedId();
    await save(id, { answers: { spring: "true" }, revision: 0 });
    const stale = await check(id, 0);
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({ error: "stale_revision", revision: 1 });
    for (const revision of [undefined, -1, "1"]) {
      expect((await check(id, revision)).status).toBe(400);
    }
    expect((await stored(id)).checkedAt).toBeNull();
  });

  it("ends one way when a save and a check arrive together", async () => {
    const id = await startedId();
    const [saved, checked] = await Promise.all([
      save(id, { answers: { spring: "true" }, revision: 0 }),
      check(id, 0),
    ]);
    // Either the check came first and the save is refused, or the save did and the check is stale.
    expect([saved.status, checked.status].sort()).toEqual([200, 409]);
    const row = await stored(id);
    expect(row.checkedAt === null).toBe(checked.status === 409);
    expect(row.answers).toEqual(saved.status === 200 ? { spring: "true" } : {});
  });

  it("keeps an old score when a question is corrected later", async () => {
    const id = await startedId();
    await save(id, { answers: { spring: "true" }, revision: 0 });
    await check(id, 1);
    const passage = eq(mod.schema.readingPassages.id, rows.ids.published);
    const [before] = await mod.db.select().from(mod.schema.readingPassages).where(passage);
    const corrected = structuredClone(before!.questionGroups);
    const [first] = corrected;
    if (first?.type === "true_false_not_given") first.questions[0]!.answer = "false";
    await mod.db
      .update(mod.schema.readingPassages)
      .set({ questionGroups: corrected })
      .where(passage);
    try {
      const found = await mod.attempts.getReadingAttemptWithPassage(alice.id, id);
      expect(found!.result).toMatchObject({ correctCount: 1 });
      expect(found!.result!.questions.spring).toMatchObject({ correct: true, right: ["false"] });
    } finally {
      await mod.db
        .update(mod.schema.readingPassages)
        .set({ questionGroups: before!.questionGroups })
        .where(passage);
    }
  });

  it("deletes an attempt, checked or not, and counts and pages the rest", async () => {
    const ids = [await startedId(), await startedId(), await startedId()];
    await check(ids[0]!, 0);
    expect(await mod.attempts.countReadingAttempts(alice.id)).toBe(3);
    expect(await mod.attempts.countReadingAttempts(bob.id)).toBe(0);
    const paged = async (offset: number) =>
      (await mod.attempts.listReadingAttempts(alice.id, { limit: 2, offset })).map((a) => a.id);
    expect([...(await paged(0)), ...(await paged(2))].sort()).toEqual([...ids].sort());
    for (const id of ids.slice(0, 2)) {
      const response = await remove(id);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ deleted: true });
      expect((await remove(id)).status).toBe(404);
    }
    expect(await paged(0)).toEqual([ids[2]]);
  });

  it("opens and lists an unchecked attempt without a word of the answer key", async () => {
    const id = await startedId();
    await save(id, { answers: { spring: "true", cost: "false" }, revision: 0 });
    const found = await mod.attempts.getReadingAttemptWithPassage(alice.id, id);
    expect(found).toMatchObject({
      attempt: { id, answers: { spring: "true", cost: "false" }, revision: 1 },
      passage: { id: rows.ids.published, questionCount: QUESTION_COUNT },
    });
    expect(found!.result).toBeNull();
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
