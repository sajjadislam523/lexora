import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * POST /api/writing/attempts against PostgreSQL: each request must authenticate itself, refuse
 * cross-site requests, take the learner only from the session and start attempts only on published
 * prompts; a refusal leaves nothing behind. Uses throwaway rows and removes them. Skipped when no
 * database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("starting a Writing attempt over the API", () => {
  let mod: {
    route: typeof import("@/app/api/writing/attempts/route");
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
});
