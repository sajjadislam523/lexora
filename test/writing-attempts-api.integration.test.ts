import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * POST /api/writing/attempts, and PATCH and DELETE /api/writing/attempts/[id], against PostgreSQL:
 * each request must authenticate itself, refuse cross-site requests and take the learner only from
 * the session. Attempts start only on published prompts, a save changes only the learner's own
 * unfinished attempt with a body the schema accepts, and a delete removes only the learner's own; a
 * refusal changes nothing.
 * Uses throwaway rows and removes them. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Writing attempts over the API", () => {
  let mod: {
    route: typeof import("@/app/api/writing/attempts/route");
    attemptRoute: typeof import("@/app/api/writing/attempts/[id]/route");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const prompts = {
    published: `it-api-${run}-published`,
    draft: `it-api-${run}-draft`,
    retired: `it-api-${run}-retired`,
  };
  const emails = ["a", "b", "c"].map((name) => `it-start-${name}-${run}@lexora.test`);
  const alice = { id: "", cookie: "" };
  const bob = { id: "", cookie: "" };
  const revoked = { id: "", cookie: "" };

  beforeAll(async () => {
    mod = {
      route: await import("@/app/api/writing/attempts/route"),
      attemptRoute: await import("@/app/api/writing/attempts/[id]/route"),
      auth: (await import("@/server/auth/auth")).auth,
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
    };
    for (const [learner, email] of [
      [alice, emails[0]!],
      [bob, emails[1]!],
      [revoked, emails[2]!],
    ] as const) {
      const password = randomBytes(12).toString("hex");
      const { user } = await mod.auth.api.signUpEmail({
        body: { name: "Writer", email, password },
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
    await db.insert(schema.writingPrompts).values(
      (["published", "draft", "retired"] as const).map((status) => ({
        id: prompts[status],
        taskType: "task_2" as const,
        title: `Prompt ${status}`,
        prompt: "Prompt",
        instructions: "Instructions",
        topic: "work" as const,
        difficulty: "intermediate" as const,
        minimumWords: 250,
        suggestedMinutes: 40,
        status,
        sourceId,
        authoredBy: "test",
      })),
    );
    // Importing the auth module and two password hashes can pass the default 10 s on a busy machine.
  }, 30_000);

  afterEach(async () => {
    vi.useRealTimers();
    const { db, schema } = mod;
    const learners = [alice.id, bob.id];
    await db.delete(schema.writingAttempts).where(inArray(schema.writingAttempts.userId, learners));
    await db.delete(schema.requestLimits).where(inArray(schema.requestLimits.userId, learners));
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.users).where(inArray(schema.users.email, emails));
    await db
      .delete(schema.writingPrompts)
      .where(inArray(schema.writingPrompts.id, Object.values(prompts)));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  function post({
    cookie = alice.cookie,
    origin = APP_ORIGIN,
    body = { promptId: prompts.published },
  }: { cookie?: string | null; origin?: string | null; body?: unknown } = {}) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    return mod.route.POST(
      new Request(`${APP_ORIGIN}/api/writing/attempts`, {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  }

  function patch(
    id: string,
    body: unknown,
    {
      cookie = alice.cookie,
      origin = APP_ORIGIN,
    }: { cookie?: string | null; origin?: string | null } = {},
  ) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    return mod.attemptRoute.PATCH(
      new Request(`${APP_ORIGIN}/api/writing/attempts/${id}`, {
        method: "PATCH",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      { params: Promise.resolve({ id }) },
    );
  }

  function del(
    id: string,
    {
      cookie = alice.cookie,
      origin = APP_ORIGIN,
    }: { cookie?: string | null; origin?: string | null } = {},
  ) {
    const headers: Record<string, string> = {};
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    return mod.attemptRoute.DELETE(
      new Request(`${APP_ORIGIN}/api/writing/attempts/${id}`, { method: "DELETE", headers }),
      { params: Promise.resolve({ id }) },
    );
  }

  /** An attempt of the learner's, as stored. */
  async function attemptOf(
    learner: { id: string },
    values: { status?: "completed"; completedAt?: Date; draft?: string; revision?: number } = {},
  ) {
    const { db, schema } = mod;
    const [attempt] = await db
      .insert(schema.writingAttempts)
      .values({ userId: learner.id, promptId: prompts.published, ...values })
      .returning();
    return attempt!;
  }

  /** Every attempt on this run's prompts, whoever owns it. */
  function stored() {
    const { db, schema } = mod;
    return db
      .select()
      .from(schema.writingAttempts)
      .where(inArray(schema.writingAttempts.promptId, Object.values(prompts)));
  }

  it("starts the session's learner an empty attempt", async () => {
    const response = await post({ body: { promptId: prompts.published, title: " My essay " } });
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const rows = await stored();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId: alice.id,
      promptId: prompts.published,
      title: "My essay",
      draft: "",
      status: "draft",
      revision: 0,
    });
    // Exactly these fields: never the owner's ID.
    expect(await response.json()).toEqual({
      id: rows[0]!.id,
      promptId: prompts.published,
      title: "My essay",
      status: "draft",
      revision: 0,
      startedAt: rows[0]!.startedAt.toISOString(),
    });
  });

  it("starts a separate attempt each time", async () => {
    const ids = [await post(), await post()].map(
      async (response) => ((await response.json()) as { id: string }).id,
    );
    expect(new Set(await Promise.all(ids)).size).toBe(2);
    expect(await stored()).toHaveLength(2);
  });

  it("refuses a session that has been revoked", async () => {
    const { db, schema } = mod;
    const sessions = await db
      .delete(schema.sessions)
      .where(eq(schema.sessions.userId, revoked.id))
      .returning({ id: schema.sessions.id });
    expect(sessions.length).toBeGreaterThan(0);
    const response = await post({ cookie: revoked.cookie });
    expect(response.status).toBe(401);
    expect(await stored()).toEqual([]);
  });

  it.each([
    ["a request from another site", { origin: "https://evil.example" }, 403, "forbidden"],
    ["a request without an origin", { origin: null }, 403, "forbidden"],
    ["a visitor", { cookie: null }, 401, "unauthenticated"],
    ["a made-up session", { cookie: "lexora.session_token=made-up.value" }, 401, "unauthenticated"],
    ["a body that isn't JSON", { body: "promptId=x" }, 400, "invalid_request"],
    [
      "a body over 2 KB",
      { body: JSON.stringify({ promptId: prompts.published }) + " ".repeat(2048) },
      400,
      "invalid_request",
    ],
    ["a malformed prompt ID", { body: { promptId: "Not an ID" } }, 400, "invalid_request"],
    [
      "a NUL byte in the title",
      { body: { promptId: prompts.published, title: "My\0essay" } },
      400,
      "invalid_request",
    ],
    [
      "a user ID in the body",
      { body: { promptId: prompts.published, userId: "someone-else" } },
      400,
      "invalid_request",
    ],
    ["an unknown prompt", { body: { promptId: `it-api-${run}-none` } }, 404, "not_found"],
    ["a draft prompt", { body: { promptId: prompts.draft } }, 404, "not_found"],
    ["a retired prompt", { body: { promptId: prompts.retired } }, 404, "not_found"],
  ] as const)("refuses %s and stores nothing", async (_, request, status, error) => {
    const response = await post(request);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(await stored()).toEqual([]);
  });

  it("allows 20 a minute for each learner, then answers 429", async () => {
    // The middle of a minute, so the burst never straddles two windows. Timers stay real.
    const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 30_000);
    vi.useFakeTimers({ toFake: ["Date"], now });
    for (let i = 1; i <= 20; i++) expect((await post()).status, `request ${i}`).toBe(201);
    const refused = await post();
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe("30");
    expect(await stored()).toHaveLength(20);
    expect((await post({ cookie: bob.cookie })).status).toBe(201);
  });

  describe("saving a draft", () => {
    it("saves the text with its word count and the time spent", async () => {
      const { id } = await attemptOf(alice);
      const draft = " First paragraph.\n\nA second one – with more. ";
      const response = await patch(id, { draft, revision: 0, elapsedSeconds: 95 });
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const [saved] = await stored();
      expect(saved).toMatchObject({ draft, wordCount: 7, elapsedSeconds: 95, revision: 1 });
      expect(await response.json()).toEqual({
        revision: 1,
        updatedAt: saved!.updatedAt.toISOString(),
      });
    });

    it("refuses a save based on an older revision, or on a finished attempt", async () => {
      const ahead = await attemptOf(alice, { draft: "Newer text", revision: 2 });
      const finished = await attemptOf(alice, {
        status: "completed",
        completedAt: new Date(),
        draft: "Finished text",
        revision: 1,
      });
      const before = await stored();

      const stale = await patch(ahead.id, { draft: "Older text", revision: 1 });
      expect(stale.status).toBe(409);
      expect(await stale.json()).toEqual({ error: "stale_revision", revision: 2 });
      const late = await patch(finished.id, { draft: "Changed", revision: 1 });
      expect(late.status).toBe(409);
      expect(await late.json()).toEqual({ error: "attempt_finished" });

      expect(await stored()).toEqual(before);
    });

    it("gives one answer for anyone else's attempt, an unknown ID and a malformed one", async () => {
      const theirs = await attemptOf(bob, { draft: "Bob's text" });
      for (const id of [theirs.id, randomUUID(), "not-a-uuid"]) {
        const response = await patch(id, { draft: "Not mine", revision: 0 });
        expect(response.status, id).toBe(404);
        expect(await response.json(), id).toEqual({ error: "not_found" });
      }
      expect(await stored()).toEqual([theirs]);
    });

    it.each([
      ["a request from another site", { origin: "https://evil.example" }, 403, "forbidden"],
      ["a request without an origin", { origin: null }, 403, "forbidden"],
      ["a visitor", { cookie: null }, 401, "unauthenticated"],
      [
        "a made-up session",
        { cookie: "lexora.session_token=made-up.value" },
        401,
        "unauthenticated",
      ],
    ] as const)("refuses %s and changes nothing", async (_, from, status, error) => {
      const attempt = await attemptOf(alice);
      const response = await patch(attempt.id, { draft: "Text", revision: 0 }, from);
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error });
      expect(await stored()).toEqual([attempt]);
    });

    it.each([
      ["a body that isn't JSON", "draft=x"],
      // Valid apart from its size, so only the size check can refuse it.
      [
        "a body over the limit",
        JSON.stringify({ draft: "Text", revision: 0 }) + " ".repeat(121_024),
      ],
      ["a draft over 20,000 characters", { draft: "a".repeat(20_001), revision: 0 }],
      ["a save without a revision", { draft: "Text" }],
      ["a revision below zero", { draft: "Text", revision: -1 }],
      ["a word count in the body", { draft: "Text", revision: 0, wordCount: 1 }],
      ["a user ID in the body", { draft: "Text", revision: 0, userId: "someone-else" }],
    ])("refuses %s and changes nothing", async (_, body) => {
      const attempt = await attemptOf(alice);
      const response = await patch(attempt.id, body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid_request" });
      expect(await stored()).toEqual([attempt]);
    });

    it.each([
      ["Bengali letters", "ক"],
      ["emoji", "\u{1F600}"],
    ])("stores 20,000 %s exactly", async (_, character) => {
      const { id } = await attemptOf(alice);
      const draft = character.repeat(20_000);
      expect((await patch(id, { draft, revision: 0 })).status).toBe(200);
      expect((await stored())[0]!.draft === draft).toBe(true);
    });

    it("stores text with characters PostgreSQL can't hold, and takes it twice", async () => {
      const { id } = await attemptOf(alice);
      const body = { draft: "My\0 answer \uD83D", revision: 0 };
      for (const time of ["first", "again"]) {
        const response = await patch(id, body);
        expect(response.status, time).toBe(200);
        expect(await response.json(), time).toMatchObject({ revision: 1 });
      }
      expect((await stored())[0]!.draft).toBe("My answer \uFFFD");
    });

    it("allows 60 a minute for each learner, apart from starting attempts", async () => {
      // The middle of a minute, so the burst never straddles two windows. Timers stay real.
      const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 30_000);
      vi.useFakeTimers({ toFake: ["Date"], now });
      const [mine, theirs] = [await attemptOf(alice), await attemptOf(bob)];
      for (let revision = 0; revision < 60; revision++) {
        const response = await patch(mine.id, { draft: `Save ${revision}`, revision });
        expect(response.status, `save ${revision + 1}`).toBe(200);
      }
      const refused = await patch(mine.id, { draft: "One too many", revision: 60 });
      expect(refused.status).toBe(429);
      expect(refused.headers.get("retry-after")).toBe("30");
      expect((await post()).status).toBe(201);
      const other = await patch(theirs.id, { draft: "Text", revision: 0 }, { cookie: bob.cookie });
      expect(other.status).toBe(200);
    });
  });

  describe("deleting an attempt (P9.9b)", () => {
    /** Every assessment of the learners', read directly. */
    async function assessments() {
      const { db, schema } = mod;
      return db
        .select({
          id: schema.writingAssessments.id,
          attemptId: schema.writingAssessments.attemptId,
        })
        .from(schema.writingAssessments)
        .where(inArray(schema.writingAssessments.userId, [alice.id, bob.id]));
    }

    async function assess(attempt: { id: string; userId: string }) {
      const { db, schema } = mod;
      await db.insert(schema.writingAssessments).values({
        attemptId: attempt.id,
        userId: attempt.userId,
        taskAchievementResponse: 6,
        coherenceCohesion: 6,
        lexicalResource: 6,
        grammarAccuracy: 6,
      });
    }

    it("deletes the learner's own attempt with its assessments, once", async () => {
      const attempt = await attemptOf(alice, { draft: "Text to delete" });
      await assess(attempt);
      const response = await del(attempt.id);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual({ deleted: true });
      expect(await stored()).toEqual([]);
      expect(await assessments()).toEqual([]);

      const again = await del(attempt.id);
      expect(again.status).toBe(404);
      expect(await again.json()).toEqual({ error: "not_found" });
    });

    it("deletes a completed attempt, which a save refuses", async () => {
      const finished = await attemptOf(alice, { status: "completed", completedAt: new Date() });
      expect((await del(finished.id)).status).toBe(200);
      expect(await stored()).toEqual([]);
    });

    it("gives one answer for anyone else's attempt, an unknown ID and a malformed one", async () => {
      const theirs = await attemptOf(bob, { draft: "Bob's text" });
      await assess(theirs);
      for (const id of [theirs.id, randomUUID(), "not-a-uuid"]) {
        const response = await del(id);
        expect(response.status, id).toBe(404);
        expect(await response.json(), id).toEqual({ error: "not_found" });
      }
      expect(await stored()).toEqual([theirs]);
      expect(await assessments()).toHaveLength(1);
    });

    it.each([
      ["a request from another site", { origin: "https://evil.example" }, 403, "forbidden"],
      ["a request without an origin", { origin: null }, 403, "forbidden"],
      ["a visitor", { cookie: null }, 401, "unauthenticated"],
      [
        "a made-up session",
        { cookie: "lexora.session_token=made-up.value" },
        401,
        "unauthenticated",
      ],
    ] as const)("refuses %s and deletes nothing", async (_, from, status, error) => {
      const attempt = await attemptOf(alice);
      const response = await del(attempt.id, from);
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error });
      expect(await stored()).toEqual([attempt]);
    });

    it("shares the learner's 20 a minute with starting attempts, apart from saves", async () => {
      // The middle of a minute, so the burst never straddles two windows. Timers stay real.
      const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 30_000);
      vi.useFakeTimers({ toFake: ["Date"], now });
      const ids: string[] = [];
      for (let i = 1; i <= 19; i++) {
        const response = await post();
        expect(response.status, `start ${i}`).toBe(201);
        ids.push(((await response.json()) as { id: string }).id);
      }
      expect((await del(ids[0]!)).status, "the 20th request").toBe(200);
      const refused = await del(ids[1]!);
      expect(refused.status).toBe(429);
      expect(refused.headers.get("retry-after")).toBe("30");
      expect((await stored()).map(({ id }) => id)).toContain(ids[1]);
      expect((await post()).status).toBe(429);
      expect((await patch(ids[1]!, { draft: "Still saving", revision: 0 })).status).toBe(200);
      const theirs = await attemptOf(bob);
      expect((await del(theirs.id, { cookie: bob.cookie })).status).toBe(200);
    });
  });
});
