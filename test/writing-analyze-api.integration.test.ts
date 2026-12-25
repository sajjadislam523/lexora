import { randomBytes, randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { WritingAnalysis } from "@/writing/analysis/results";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";

/**
 * POST /api/writing/analyze against PostgreSQL (P10.4b): the request must authenticate itself and
 * come from the app; the offsets fit the text sent; nothing is stored or logged. It doesn't depend
 * on which language is published (test/writing-analyze.integration.test.ts does). Throwaway rows,
 * removed afterwards. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const APP_ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Analysing a Writing draft over the API", () => {
  let mod: {
    route: typeof import("@/app/api/writing/analyze/route");
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const promptId = `it-analyze-${run}`;
  const emails = ["a", "b"].map((name) => `it-analyze-${name}-${run}@lexora.test`);
  const alice = { id: "", cookie: "" };
  const bob = { id: "", cookie: "" };

  beforeAll(async () => {
    mod = {
      route: await import("@/app/api/writing/analyze/route"),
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
      title: `Analysis prompt ${run}`,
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

  function analyze(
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
      new Request(`${APP_ORIGIN}/api/writing/analyze`, {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  }

  /** Every place found gives the text it names, in the text as the learner has it. */
  async function placesIn(text: string) {
    const response = await analyze({ text });
    expect(response.status).toBe(200);
    const { linkers, repeated } = (await response.json()) as WritingAnalysis;
    const places = [...linkers, ...repeated].flatMap((finding) => finding.occurrences);
    for (const { start, end, text: found } of places) expect(text.slice(start, end)).toBe(found);
    return { repeated, places };
  }

  it("finds repeated words at offsets that fit the text sent", async () => {
    const { repeated } = await placesIn("🎉 Traffic grows.\r\nTraffic, traffic… “Traffic”!");
    expect(repeated).toMatchObject([{ label: "traffic" }]);
    expect(repeated[0]!.occurrences).toHaveLength(4);
  });

  it("keeps the offsets when a character has to be replaced", async () => {
    const { places } = await placesIn("\0 \uD83C Traffic. \0Traffic. Traffic\0. Traffic.");
    expect(places).toHaveLength(4);
  });

  it("accepts the longest draft, in any script, and an empty one", async () => {
    const word = "নগর ";
    const longest = word.repeat(WRITING_ATTEMPT_LIMITS.draftChars / word.length);
    expect(longest).toHaveLength(WRITING_ATTEMPT_LIMITS.draftChars);
    await placesIn(longest);
    const escaped = `{"text":"${"\\u0001".repeat(WRITING_ATTEMPT_LIMITS.draftChars)}"}`;
    expect((await analyze(escaped)).status).toBe(200);
    expect(await (await analyze({ text: "" })).json()).toEqual({
      mistakes: [],
      linkers: [],
      repeated: [],
    });
  });

  it.each([
    ["no text", {}],
    ["text that isn't a string", { text: 5 }],
    ["too much text", { text: "a".repeat(WRITING_ATTEMPT_LIMITS.draftChars + 1) }],
    ["another field", { text: "a", userId: "someone" }],
    ["broken JSON", "{"],
    ["a body over the limit", " ".repeat(6 * WRITING_ATTEMPT_LIMITS.draftChars + 1025)],
  ])("refuses %s with 400", async (_, body) => {
    const response = await analyze(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
  });

  it("refuses a request without a session, or from another site", async () => {
    expect((await analyze({ text: "a" }, { cookie: null })).status).toBe(401);
    expect((await analyze({ text: "a" }, { origin: null })).status).toBe(403);
    expect((await analyze({ text: "a" }, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("allows 20 a minute for each learner, then answers 429", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T00:00:10Z") });
    const { db, schema } = mod;
    // The sessions made in beforeAll must still count at this time.
    await db
      .update(schema.sessions)
      .set({ expiresAt: new Date("2027-02-01T00:00:00Z") })
      .where(inArray(schema.sessions.userId, [alice.id, bob.id]));
    for (let sent = 0; sent < 20; sent++) {
      expect((await analyze({ text: "" })).status).toBe(200);
    }
    const refused = await analyze({ text: "" });
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await analyze({ text: "" }, { cookie: bob.cookie })).status).toBe(200);
  });

  it("changes no attempt and logs none of the text, even when it fails", async () => {
    const { db, schema } = mod;
    await db.insert(schema.writingAttempts).values({
      userId: alice.id,
      promptId,
      draft: "My saved essay.",
      revision: 1,
      wordCount: 3,
      elapsedSeconds: 600,
    });
    const attempts = () =>
      db.select().from(schema.writingAttempts).where(eq(schema.writingAttempts.userId, alice.id));
    const before = await attempts();
    const logged = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    );
    try {
      expect((await analyze({ text: "Zyzzyva ".repeat(5) })).status).toBe(200);
      const { languageContent } = await import("@/language");
      const failing = vi
        .spyOn(languageContent, "findFormsIn")
        .mockRejectedValue(new Error("Failed query, params: zyzzyva"));
      expect((await analyze({ text: "Zyzzyva ".repeat(5) })).status).toBe(503);
      failing.mockRestore();
      const output = JSON.stringify(logged.flatMap((spy) => spy.mock.calls));
      expect(output).toContain("Analyse Writing draft failed");
      expect(output.toLowerCase()).not.toContain("zyzzyva");
    } finally {
      for (const spy of logged) spy.mockRestore();
    }
    expect(await attempts()).toEqual(before);
  });
});
