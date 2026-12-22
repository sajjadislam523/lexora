import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * POST /api/writing/attempts/[id]/complete against PostgreSQL (P10.9a): the request must
 * authenticate itself and come from the app; it completes only the learner's own attempt, once,
 * keeping its text and assessments; no save is accepted afterwards; a refused request changes
 * nothing. Throwaway rows, removed afterwards. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Completing a Writing attempt over the API", () => {
  let mod: {
    route: typeof import("@/app/api/writing/attempts/[id]/complete/route");
    attempt: typeof import("@/app/api/writing/attempts/[id]/route");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const promptId = `it-complete-${run}`;
  const emails = ["a", "b"].map((name) => `it-complete-${name}-${run}@lexora.test`);
  const alice = { id: "", cookie: "" };
  const bob = { id: "", cookie: "" };

  beforeAll(async () => {
    mod = {
      route: await import("@/app/api/writing/attempts/[id]/complete/route"),
      attempt: await import("@/app/api/writing/attempts/[id]/route"),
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
      title: `Completion prompt ${run}`,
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

  function complete(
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
      new Request(`${APP_ORIGIN}/api/writing/attempts/${id}/complete`, {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      { params: Promise.resolve({ id }) },
    );
  }

  /** An attempt with a saved draft and ten minutes on it. */
  async function attemptOf(learner: { id: string }, status: "draft" | "archived" = "draft") {
    const { db, schema } = mod;
    const [attempt] = await db
      .insert(schema.writingAttempts)
      .values({
        userId: learner.id,
        promptId,
        status,
        draft: "My saved essay.",
        revision: 1,
        wordCount: 3,
        elapsedSeconds: 600,
      })
      .returning();
    return attempt!;
  }

  async function row(id: string) {
    const { db, schema } = mod;
    const [found] = await db
      .select()
      .from(schema.writingAttempts)
      .where(eq(schema.writingAttempts.id, id));
    return found!;
  }

  function save(id: string) {
    return mod.attempt.PATCH(
      new Request(`${APP_ORIGIN}/api/writing/attempts/${id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: alice.cookie,
          origin: APP_ORIGIN,
        },
        body: JSON.stringify({ draft: "Too late", revision: 1 }),
      }),
      { params: Promise.resolve({ id }) },
    );
  }

  it("completes the attempt, keeps its text and assessments, and answers without either", async () => {
    const { db, schema } = mod;
    const attempt = await attemptOf(alice);
    await db.insert(schema.writingAssessments).values({
      attemptId: attempt.id,
      userId: alice.id,
      taskAchievementResponse: 6,
      coherenceCohesion: 7,
      lexicalResource: 6,
      grammarAccuracy: 5,
    });
    const response = await complete(attempt.id, { elapsedSeconds: 900 });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      id: attempt.id,
      status: "completed",
      elapsedSeconds: 900,
      revision: 1,
      wordCount: 3,
    });
    expect(body).not.toHaveProperty("userId");
    expect(body).not.toHaveProperty("draft");
    expect(JSON.stringify(body)).not.toContain(alice.id);

    const stored = await row(attempt.id);
    expect(stored).toMatchObject({ status: "completed", draft: "My saved essay.", revision: 1 });
    expect(stored.completedAt?.toISOString()).toBe(body.completedAt);
    const assessments = await db
      .select()
      .from(schema.writingAssessments)
      .where(eq(schema.writingAssessments.attemptId, attempt.id));
    expect(assessments).toHaveLength(1);
  });

  it("answers a retry with the first completion time", async () => {
    const attempt = await attemptOf(alice);
    const first = await (await complete(attempt.id, { elapsedSeconds: 900 })).json();
    const again = await complete(attempt.id, { elapsedSeconds: 5_000 });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(first);
  });

  it("never replaces a higher writing time with a lower one", async () => {
    const attempt = await attemptOf(alice);
    const response = await complete(attempt.id, { elapsedSeconds: 5 });
    expect(await response.json()).toMatchObject({ status: "completed", elapsedSeconds: 600 });
  });

  it("refuses a later save of the draft with 409", async () => {
    const attempt = await attemptOf(alice);
    await complete(attempt.id, { elapsedSeconds: 900 });
    const refused = await save(attempt.id);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "attempt_finished" });
    expect((await row(attempt.id)).draft).toBe("My saved essay.");
  });

  it("refuses an archived attempt with 409 and changes nothing", async () => {
    const attempt = await attemptOf(alice, "archived");
    const response = await complete(attempt.id, { elapsedSeconds: 900 });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "attempt_finished" });
    expect(await row(attempt.id)).toEqual(attempt);
  });

  it("gives another learner's attempt, an unknown ID and a malformed one the same 404", async () => {
    const bobs = await attemptOf(bob);
    for (const id of [bobs.id, randomUUID(), "not-an-id"]) {
      const response = await complete(id, { elapsedSeconds: 900 });
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
    expect(await row(bobs.id)).toEqual(bobs);
  });

  it.each([
    ["no time", {}],
    ["a negative time", { elapsedSeconds: -1 }],
    ["a fraction", { elapsedSeconds: 1.5 }],
    ["a time as text", { elapsedSeconds: "900" }],
    ["a user ID", { elapsedSeconds: 900, userId: "someone-else" }],
    ["a draft", { elapsedSeconds: 900, draft: "Newer text" }],
    ["more than 1 KB", `{"elapsedSeconds":900${" ".repeat(1_100)}}`],
    ["no JSON", "{"],
  ])("refuses %s with 400 and changes nothing", async (_, body) => {
    const attempt = await attemptOf(alice);
    expect((await complete(attempt.id, body)).status).toBe(400);
    expect(await row(attempt.id)).toEqual(attempt);
  });

  it("refuses a signed-out request with 401 and another site with 403", async () => {
    const attempt = await attemptOf(alice);
    const body = { elapsedSeconds: 900 };
    expect((await complete(attempt.id, body, { cookie: null })).status).toBe(401);
    for (const origin of ["https://evil.example", null]) {
      expect((await complete(attempt.id, body, { origin })).status).toBe(403);
    }
    expect(await row(attempt.id)).toEqual(attempt);
  });

  it("shares the limit of 20 writes a minute, then answers 429", async () => {
    const attempt = await attemptOf(alice);
    // The middle of a minute, so the burst never straddles two windows. Timers stay real.
    const now = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 30_000);
    vi.useFakeTimers({ toFake: ["Date"], now });
    for (let i = 1; i <= 20; i++) {
      expect((await complete(attempt.id, { elapsedSeconds: 900 })).status).toBe(200);
    }
    const refused = await complete(attempt.id, { elapsedSeconds: 900 });
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe("30");
  });
});
