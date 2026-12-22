import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * POST /api/writing/attempts/[id]/assessments against PostgreSQL (P10.7a): the request must
 * authenticate itself and come from the app; it assesses only the learner's own attempt, in
 * progress or completed; a reassessment adds a row and keeps the earlier ones; a body the schema
 * refuses stores nothing. Throwaway rows, removed afterwards. Skipped when no database is
 * configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Writing self-assessments over the API", () => {
  let mod: {
    route: typeof import("@/app/api/writing/attempts/[id]/assessments/route");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const promptId = `it-assess-${run}`;
  const emails = ["a", "b"].map((name) => `it-assess-${name}-${run}@lexora.test`);
  const alice = { id: "", cookie: "" };
  const bob = { id: "", cookie: "" };
  const ratings = {
    taskAchievementResponse: 6,
    coherenceCohesion: 7,
    lexicalResource: 6,
    grammarAccuracy: 5,
  };

  beforeAll(async () => {
    mod = {
      route: await import("@/app/api/writing/attempts/[id]/assessments/route"),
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
    await db.insert(schema.writingPrompts).values({
      id: promptId,
      taskType: "task_2",
      title: `Assessment prompt ${run}`,
      prompt: "Prompt",
      instructions: "Instructions",
      topic: "work",
      difficulty: "intermediate",
      minimumWords: 250,
      suggestedMinutes: 40,
      status: "published",
      sourceId,
      authoredBy: "test",
    });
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
    await db.delete(schema.writingPrompts).where(eq(schema.writingPrompts.id, promptId));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  function assess(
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
    return mod.route.POST(
      new Request(`${APP_ORIGIN}/api/writing/attempts/${id}/assessments`, {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      { params: Promise.resolve({ id }) },
    );
  }

  async function attemptOf(learner: { id: string }, status: "draft" | "completed" = "draft") {
    const { db, schema } = mod;
    const [attempt] = await db
      .insert(schema.writingAttempts)
      .values({
        userId: learner.id,
        promptId,
        status,
        completedAt: status === "completed" ? new Date() : null,
      })
      .returning();
    return attempt!;
  }

  function assessmentsOf(attemptId: string) {
    const { db, schema } = mod;
    return db
      .select()
      .from(schema.writingAssessments)
      .where(eq(schema.writingAssessments.attemptId, attemptId));
  }

  it("adds the learner's assessment, and answers without the user ID", async () => {
    const attempt = await attemptOf(alice);
    const response = await assess(attempt.id, { ...ratings, notes: "  Paragraph two wandered.  " });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({
      ...ratings,
      attemptId: attempt.id,
      notes: "Paragraph two wandered.",
    });
    expect(body).not.toHaveProperty("userId");
    expect(JSON.stringify(body)).not.toContain(alice.id);
    const [stored] = await assessmentsOf(attempt.id);
    expect(stored).toMatchObject({
      ...ratings,
      userId: alice.id,
      notes: "Paragraph two wandered.",
    });
  });

  it("keeps earlier assessments when the learner assesses again", async () => {
    const attempt = await attemptOf(alice);
    expect((await assess(attempt.id, ratings)).status).toBe(201);
    expect((await assess(attempt.id, { ...ratings, grammarAccuracy: 6 })).status).toBe(201);
    const stored = await assessmentsOf(attempt.id);
    expect(stored.map((row) => row.grammarAccuracy).sort()).toEqual([5, 6]);
  });

  it("assesses a completed attempt as well as one in progress", async () => {
    const completed = await attemptOf(alice, "completed");
    expect((await assess(completed.id, ratings)).status).toBe(201);
    expect(await assessmentsOf(completed.id)).toHaveLength(1);
  });

  it("stores empty or blank notes as null", async () => {
    const attempt = await attemptOf(alice);
    for (const notes of ["", "   ", null, undefined]) {
      expect((await assess(attempt.id, { ...ratings, notes })).status).toBe(201);
    }
    expect((await assessmentsOf(attempt.id)).map((row) => row.notes)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("gives another learner's attempt, an unknown ID and a malformed one the same 404", async () => {
    const bobs = await attemptOf(bob);
    for (const id of [bobs.id, randomUUID(), "not-an-id"]) {
      const response = await assess(id, ratings);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
    expect(await assessmentsOf(bobs.id)).toEqual([]);
  });

  it.each([
    ["a missing rating", { ...ratings, grammarAccuracy: undefined }],
    ["a half band", { ...ratings, lexicalResource: 6.5 }],
    ["0", { ...ratings, coherenceCohesion: 0 }],
    ["10", { ...ratings, taskAchievementResponse: 10 }],
    ["a rating as text", { ...ratings, grammarAccuracy: "6" }],
    ["a user ID", { ...ratings, userId: "someone-else" }],
    ["an attempt ID", { ...ratings, attemptId: randomUUID() }],
    ["notes that are too long", { ...ratings, notes: "x".repeat(2_001) }],
    ["no JSON", "{"],
  ])("refuses %s with 400 and stores nothing", async (_, body) => {
    const attempt = await attemptOf(alice);
    expect((await assess(attempt.id, body)).status).toBe(400);
    expect(await assessmentsOf(attempt.id)).toEqual([]);
  });

  it("refuses a signed-out request with 401 and another site with 403", async () => {
    const attempt = await attemptOf(alice);
    expect((await assess(attempt.id, ratings, { cookie: null })).status).toBe(401);
    expect((await assess(attempt.id, ratings, { origin: "https://evil.example" })).status).toBe(
      403,
    );
    expect((await assess(attempt.id, ratings, { origin: null })).status).toBe(403);
    expect(await assessmentsOf(attempt.id)).toEqual([]);
  });

  it("allows 20 writes a minute for each learner, then answers 429", async () => {
    const attempt = await attemptOf(alice);
    // The middle of a minute, so the burst never straddles two windows. Timers stay real.
    const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 30_000);
    vi.useFakeTimers({ toFake: ["Date"], now });
    for (let i = 1; i <= 20; i++) {
      expect((await assess(attempt.id, ratings)).status, `request ${i}`).toBe(201);
    }
    const refused = await assess(attempt.id, ratings);
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe("30");
    expect(await assessmentsOf(attempt.id)).toHaveLength(20);
    // Bob's limit is his own.
    expect((await assess((await attemptOf(bob)).id, ratings, { cookie: bob.cookie })).status).toBe(
      201,
    );
  });
});
