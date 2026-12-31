import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { TIME_UP_GRACE_SECONDS } from "@/reading/schema/vocabulary";

import { readingTestFixture } from "./reading-fixture";
import { EXPRESSIONS, KEY_FIELDS, KEY_ONLY, RIGHT_ANSWERS } from "./reading-lab-fixture";

/**
 * /api/reading/sittings and its repository against PostgreSQL (P35.2): the three passages are handed
 * in together or not at all, nothing about their answers shows before, both scores are right, and
 * each request reaches only the learner's own sittings.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Reading sittings over the API", () => {
  let mod: {
    collection: typeof import("@/app/api/reading/sittings/route");
    single: typeof import("@/app/api/reading/sittings/[id]/route");
    check: typeof import("@/app/api/reading/sittings/[id]/check/route");
    attempt: typeof import("@/app/api/reading/attempts/[id]/route");
    attemptCheck: typeof import("@/app/api/reading/attempts/[id]/check/route");
    attempts: typeof import("@/server/repositories/reading-attempts");
    sittings: typeof import("@/server/repositories/reading-sittings");
    progress: typeof import("@/server/repositories/progress");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    s: typeof import("@/server/db/schema");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const testId = `it-test-${run}`;
  const draftTestId = `it-test-draft-${run}`;
  const files = Object.values(readingTestFixture().passages);
  const passageIds = files.map((_, i) => `it-sitting-${3 - i}-${run}`);
  const alice = { id: "", cookie: "", email: `it-sit-a-${run}@lexora.test` };
  const bob = { id: "", cookie: "", email: `it-sit-b-${run}@lexora.test` };

  beforeAll(async () => {
    mod = {
      collection: await import("@/app/api/reading/sittings/route"),
      single: await import("@/app/api/reading/sittings/[id]/route"),
      check: await import("@/app/api/reading/sittings/[id]/check/route"),
      attempt: await import("@/app/api/reading/attempts/[id]/route"),
      attemptCheck: await import("@/app/api/reading/attempts/[id]/check/route"),
      attempts: await import("@/server/repositories/reading-attempts"),
      sittings: await import("@/server/repositories/reading-sittings"),
      progress: await import("@/server/repositories/progress"),
      auth: (await import("@/server/auth/auth")).auth,
      db: (await import("@/server/db/client")).db,
      s: await import("@/server/db/schema"),
    };
    for (const learner of [alice, bob]) {
      const { email } = learner;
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
    const { db, s } = mod;
    await db.insert(s.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    await db.insert(s.readingPassages).values(
      files.map((file, i) => ({
        id: passageIds[i]!,
        title: `${file.title} ${run}`,
        summary: file.summary,
        topic: file.topic,
        difficulty: file.difficulty,
        paragraphs: file.paragraphs,
        questionGroups: file.groups,
        expressions: EXPRESSIONS,
        suggestedMinutes: 20,
        status: "published" as const,
        sourceId,
        authoredBy: "test",
      })),
    );
    await db.insert(s.readingTests).values([
      { id: testId, title: "A test", status: "published", passageIds },
      { id: draftTestId, title: "A draft", status: "draft", passageIds },
    ]);
  }, 30_000);

  afterEach(async () => {
    const { db, s } = mod;
    const learners = [alice.id, bob.id];
    await db.delete(s.readingSittings).where(inArray(s.readingSittings.userId, learners));
    await db.delete(s.readingAttempts).where(inArray(s.readingAttempts.userId, learners));
    await db.delete(s.requestLimits).where(inArray(s.requestLimits.userId, learners));
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, s } = mod;
    await db.delete(s.users).where(inArray(s.users.email, [alice.email, bob.email]));
    await db.delete(s.readingTests).where(inArray(s.readingTests.id, [testId, draftTestId]));
    await db.delete(s.readingPassages).where(inArray(s.readingPassages.id, passageIds));
    await db.delete(s.contentSources).where(eq(s.contentSources.id, sourceId));
    await db.$client.end();
  });

  type Sender = { cookie?: string | null; origin?: string | null };
  function request(method: string, body?: unknown, { cookie, origin }: Sender = {}) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (cookie !== null) headers.cookie = cookie ?? alice.cookie;
    if (origin !== null) headers.origin = origin ?? APP_ORIGIN;
    return new Request(`${APP_ORIGIN}/api/reading/sittings`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  const context = (id: string) => ({ params: Promise.resolve({ id }) });
  const start = (body: unknown = { testId }, sender: Sender = {}) =>
    mod.collection.POST(request("POST", body, sender));
  const handIn = (id: string, revisions: unknown, sender: Sender = {}) =>
    mod.check.POST(request("POST", { revisions }, sender), context(id));
  const save = (id: string, answers: object, revision: number) =>
    mod.attempt.PATCH(request("PATCH", { answers, revision }), context(id));
  const read = async (id: string) => (await mod.sittings.getReadingSitting(alice.id, id))!;
  const sit = async () => {
    const response = await start();
    expect(response.status).toBe(201);
    return read(((await response.json()) as { id: string }).id);
  };
  const revisionsOf = ({ parts }: Awaited<ReturnType<typeof read>>) =>
    Object.fromEntries(parts.map(({ attempt }) => [attempt.id, attempt.revision]));
  /** Moves the end of the time, as if the sitting had started earlier. */
  const endedAgo = (id: string, seconds: number) =>
    mod.db
      .update(mod.s.readingSittings)
      .set({
        startedAt: sql`now() - make_interval(secs => ${3600 + seconds})`,
        endsAt: sql`now() - make_interval(secs => ${seconds})`,
      })
      .where(eq(mod.s.readingSittings.id, id));

  it("starts three attempts in the test's order with an hour, and nothing of the answer key", async () => {
    const sitting = await sit();
    expect(sitting.parts.map(({ passage }) => passage.id)).toEqual(passageIds);
    expect(sitting.parts.map(({ passage }) => passage.questionCount)).toEqual([13, 13, 14]);
    expect(sitting.parts.every((part) => part.sittingId === sitting.id && !part.result)).toBe(true);
    expect(sitting.remainingMs).toBeGreaterThan(59 * 60_000);
    expect(sitting.remainingMs).toBeLessThanOrEqual(60 * 60_000);
    const sent = JSON.stringify(sitting);
    for (const text of KEY_ONLY) expect(sent).not.toContain(text);
    for (const field of KEY_FIELDS) expect(sent).not.toContain(`"${field}"`);
  });

  it("gives a second start the open sitting, so the clock never turns back", async () => {
    const [first, second] = await Promise.all([start(), start()]);
    const ids = await Promise.all([first, second].map(async (r) => (await r!.json()) as object));
    expect(ids[0]).toEqual(ids[1]);
    const sitting = await read((ids[0] as { id: string }).id);
    await endedAgo(sitting.id, 5);
    expect((await sit()).id).toBe(sitting.id);
    await handIn(sitting.id, revisionsOf(sitting));
    expect((await sit()).id).not.toBe(sitting.id);
  });

  it("starts nothing on a draft or unknown test, or with another field", async () => {
    for (const id of [draftTestId, "reading-test-none"]) {
      expect((await start({ testId: id })).status, id).toBe(404);
    }
    for (const body of [{}, { testId: "bad\0id" }, { testId, userId: bob.id }]) {
      expect((await start(body)).status).toBe(400);
    }
  });

  it("refuses to check, delete or continue one of its attempts alone", async () => {
    const sitting = await sit();
    const { id } = sitting.parts[0]!.attempt;
    const checked = await mod.attemptCheck.POST(request("POST", { revision: 0 }), context(id));
    expect(checked.status).toBe(404);
    expect((await mod.attempt.DELETE(request("DELETE"), context(id))).status).toBe(404);
    expect(await mod.attempts.getOpenReadingAttempt(alice.id, passageIds[0]!)).toBeNull();
    expect((await read(sitting.id)).parts[0]!.result).toBeNull();
  });

  it("marks all three together, and only at the revisions the learner sees", async () => {
    const sitting = await sit();
    const [one, two, three] = sitting.parts.map(({ attempt }) => attempt.id);
    expect((await save(one!, RIGHT_ANSWERS, 0)).status).toBe(200);
    expect((await save(three!, { spring: "true" }, 0)).status).toBe(200);
    const stale = await handIn(sitting.id, { [one!]: 1, [two!]: 0, [three!]: 0 });
    expect([stale.status, await stale.json()]).toEqual([409, { error: "stale_revision" }]);
    expect((await read(sitting.id)).parts.every(({ result }) => result === null)).toBe(true);

    const revisions = revisionsOf(await read(sitting.id));
    const answers = await Promise.all([
      handIn(sitting.id, revisions),
      handIn(sitting.id, revisions),
    ]);
    for (const answer of answers) {
      expect([answer.status, await answer.json()]).toEqual([
        200,
        { correctCount: 11, questionCount: 40 },
      ]);
    }
    const after = await read(sitting.id);
    expect(after.parts.map(({ result }) => result!.correctCount)).toEqual([10, 0, 1]);
    expect(after.correctInTime).toBe(11);
    expect(after.checkedAt).not.toBeNull();
    expect((await save(one!, {}, 1)).status).toBe(409);
  });

  it("keeps the score within the time apart from the score at the end", async () => {
    const sitting = await sit();
    const [one, two] = sitting.parts.map(({ attempt }) => attempt.id);
    await save(one!, { spring: "true", children: "true" }, 0);
    await save(two!, { spring: "true" }, 0);
    // The save the page sends when the time ends still counts.
    await endedAgo(sitting.id, TIME_UP_GRACE_SECONDS - 5);
    await save(one!, { spring: "true", children: "true", cost: "not_given" }, 1);
    await endedAgo(sitting.id, TIME_UP_GRACE_SECONDS + 5);
    await save(one!, { spring: "false", children: "false", cost: "not_given", road: "false" }, 2);
    await save(one!, RIGHT_ANSWERS, 3);
    const result = await handIn(sitting.id, revisionsOf(await read(sitting.id)));
    expect(await result.json()).toEqual({ correctCount: 11, questionCount: 40 });
    expect((await read(sitting.id)).correctInTime).toBe(3);
  });

  it("is one attempt, not three, in every list and count", async () => {
    const { attempts, progress } = mod;
    const now = () => new Date(Date.now() + 1000);
    const sitting = await sit();
    const ids = sitting.parts.map(({ attempt }) => attempt.id);
    const [alone] = await mod.db
      .insert(mod.s.readingAttempts)
      .values({ userId: alice.id, passageId: passageIds[0]!, answers: { spring: "true" } })
      .returning({ id: mod.s.readingAttempts.id });
    await save(ids[0]!, { spring: "true", children: "true" }, 0);
    await save(ids[2]!, { spring: "true" }, 0);

    const list = await attempts.listReadingAttempts(alice.id, { limit: 10 });
    expect(list.map(({ id }) => id).sort()).toEqual([alone!.id, sitting.id].sort());
    expect(list[0]).toMatchObject({
      id: sitting.id,
      sitting: true,
      title: "A test",
      answered: 3,
      questionCount: 40,
      correctCount: null,
      correctInTime: null,
      checkedAt: null,
      startedAt: sitting.startedAt,
    });
    expect([...list[0]!.attemptIds].sort()).toEqual([...ids].sort());
    expect(list[1]).toMatchObject({ sitting: false, attemptIds: [alone!.id], answered: 1 });
    expect(await attempts.countReadingAttempts(alice.id)).toBe(2);
    expect(await attempts.listReadingAttempts(alice.id, { limit: 1, offset: 1 })).toHaveLength(1);
    expect(await attempts.countReadingAttempts(bob.id)).toBe(0);

    expect((await progress.recentPractice(alice.id, now())).reading).toBe(2);
    expect(await progress.readingCounts(alice.id)).toEqual({ attempts: 2, checked: 0 });
    expect(await progress.latestUnfinishedAttempt(alice.id, now())).toMatchObject({
      lab: "reading",
      attemptId: sitting.id,
      sitting: true,
      title: "A test",
      answered: 3,
      questions: 40,
    });

    await endedAgo(sitting.id, TIME_UP_GRACE_SECONDS + 5);
    await save(ids[0]!, RIGHT_ANSWERS, 1);
    await handIn(sitting.id, revisionsOf(await read(sitting.id)));
    expect(await progress.readingCounts(alice.id)).toEqual({ attempts: 2, checked: 1 });
    const results = await progress.readingResults(alice.id, 5);
    expect(results).toMatchObject([
      { attemptId: sitting.id, sitting: true, correctCount: 11, correctInTime: 2 },
    ]);
    expect(results[0]!.checkedAt).toBeInstanceOf(Date);
    const events = await progress.recentActivity(alice.id, 10);
    expect(events.map(({ kind }) => kind).sort()).toEqual([
      "reading_checked",
      "reading_started",
      "reading_started",
    ]);
    expect(events.find(({ kind }) => kind === "reading_checked")).toMatchObject({
      attemptId: sitting.id,
      sitting: true,
    });
    expect((await progress.latestUnfinishedAttempt(alice.id, now()))!.attemptId).toBe(alone!.id);
  });

  it("tells the time left, and never less than none", async () => {
    const sitting = await sit();
    const left = async () => (await mod.single.GET(request("GET"), context(sitting.id))).json();
    expect(((await left()) as { remainingMs: number }).remainingMs).toBeGreaterThan(59 * 60_000);
    await endedAgo(sitting.id, 100);
    expect(await left()).toEqual({ remainingMs: 0 });
  });

  it("needs the learner's own session and the app's origin", async () => {
    const sitting = await sit();
    const revisions = revisionsOf(sitting);
    const own = context(sitting.id);
    const status = async (response: Promise<Response>) => (await response).status;

    expect(await status(start({ testId }, { cookie: null }))).toBe(401);
    expect(await status(start({ testId }, { origin: "https://evil.example" }))).toBe(403);
    expect(await status(handIn(sitting.id, revisions, { cookie: null }))).toBe(401);
    expect(await status(handIn(sitting.id, revisions, { origin: null }))).toBe(403);
    expect(await status(mod.single.GET(request("GET", undefined, { cookie: null }), own))).toBe(
      401,
    );

    const { cookie } = bob;
    expect(await mod.sittings.getReadingSitting(bob.id, sitting.id)).toBeNull();
    expect(await status(handIn(sitting.id, revisions, { cookie }))).toBe(404);
    expect(await status(mod.single.GET(request("GET", undefined, { cookie }), own))).toBe(404);
    expect(await status(mod.single.DELETE(request("DELETE", undefined, { cookie }), own))).toBe(
      404,
    );
    for (const id of ["nope", randomUUID()]) {
      expect(await status(handIn(id, revisions))).toBe(404);
      expect(await status(mod.single.GET(request("GET"), context(id)))).toBe(404);
    }
    for (const wrong of [{}, { nope: 1 }, "text", undefined]) {
      expect(await status(handIn(sitting.id, wrong))).toBe(400);
    }
    expect((await read(sitting.id)).checkedAt).toBeNull();
  });

  it("deletes the sitting with its attempts", async () => {
    const sitting = await sit();
    const remove = () => mod.single.DELETE(request("DELETE"), context(sitting.id));
    expect((await remove()).status).toBe(200);
    expect((await remove()).status).toBe(404);
    const left = await mod.db
      .select()
      .from(mod.s.readingAttempts)
      .where(eq(mod.s.readingAttempts.userId, alice.id));
    expect(left).toEqual([]);
  });
});
