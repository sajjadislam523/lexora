import { afterAll, describe, expect, it } from "vitest";

import { TOPICS } from "@/language/schema/vocabulary";
import { SPEAKING_PARTS } from "@/speaking/schema/vocabulary";

/**
 * Useful expressions from the published content in PostgreSQL (P11.3): every part and topic has
 * vocabulary for the topic and language for at least two functions, and nothing appears twice.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("useful expressions in the published content", () => {
  afterAll(async () => {
    await (await import("@/server/db/client")).db.$client.end();
  });

  it.each(SPEAKING_PARTS.flatMap((part) => TOPICS.map((topic) => ({ part, topic }))))(
    "help with $part questions about $topic",
    async (question) => {
      const { languageContent } = await import("@/language");
      const { usefulExpressions } = await import("@/server/speaking/useful-expressions");
      const { topic, functions } = await usefulExpressions(question, languageContent);
      expect(topic.length).toBeGreaterThanOrEqual(3);
      expect(functions.length).toBeGreaterThanOrEqual(2);
      const all = [...topic, ...functions.flatMap((group) => group.expressions)];
      expect(new Set(all.map((expression) => expression.senseId)).size).toBe(all.length);
      for (const { href, meaning } of all) {
        expect(href).toMatch(/^\/language\//);
        expect(meaning).not.toBe("");
      }
    },
  );

  it("are found in a transcript (Phase 26)", async () => {
    const { languageContent } = await import("@/language");
    const { usedExpressions } = await import("@/server/speaking/used-expressions");
    const found = await usedExpressions(
      "I commuted by public transport",
      { part: "part_3", topic: "transport" },
      languageContent,
    );
    expect(found.used.map(({ term }) => term)).toEqual(["commute", "public transport"]);
  });
});
