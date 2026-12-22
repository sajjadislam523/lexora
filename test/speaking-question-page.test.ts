import { existsSync } from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SpeakingError from "@/app/(app)/speaking/error";
import SpeakingNotFound from "@/app/(app)/speaking/not-found";
import SpeakingQuestionPage, { generateMetadata } from "@/app/(app)/speaking/questions/[id]/page";
import { SavedLanguageProvider } from "@/components/language/saved-language";
import { Groups } from "@/features/speaking/expressions-panel";
import type { SpeakingQuestionView } from "@/features/speaking/question-view";
import type { SenseSummary } from "@/language/model";
import { requireSession } from "@/server/auth/session";
import {
  getSpeakingQuestion,
  type SpeakingQuestion,
} from "@/server/repositories/speaking-questions";
import { type ExpressionsLanguage, usefulExpressions } from "@/server/speaking/useful-expressions";
import { createElement, type ReactElement, type ReactNode } from "react";

const language = vi.hoisted(() => ({ browseSenses: vi.fn(), getSenseSummaries: vi.fn() }));
vi.mock("@/language", () => ({ languageContent: language }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => "/speaking/questions/x",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/speaking-questions", () => ({ getSpeakingQuestion: vi.fn() }));

/** A question's page and its useful expressions (P11.3). */
const card: SpeakingQuestion = {
  id: "part-2-trip",
  part: "part_2",
  topic: "transport",
  difficulty: "beginner",
  question: "Describe a trip.",
  cueCardPoints: ["where you went", "who went with you", "why you remember it"],
  followUpQuestions: ["Would you go again?"],
  preparationSeconds: 60,
  speakingSeconds: 120,
  status: "published",
  relatedCard: null,
};
const summary = (senseId: string): SenseSummary => ({
  senseId,
  slug: senseId.split(".")[0]!,
  headword: senseId.split(".")[0]!,
  kind: "word",
  definition: `Meaning of ${senseId}`,
  bestWhen: "Always.",
  registers: [],
  skills: ["speaking"],
  ieltsRelevance: "high" as SenseSummary["ieltsRelevance"],
  collocations: [],
});

/** Published language that answers each filter from a table keyed "topic use" or "function use". */
function fakeLanguage(table: Record<string, string[]>) {
  language.browseSenses.mockImplementation(
    async ({ topic, function: fn, use }: Record<string, string>, { limit }: { limit: number }) => {
      const senseIds = table[`${topic ?? fn} ${use}`] ?? [];
      return { senseIds: senseIds.slice(0, limit), total: senseIds.length };
    },
  );
  language.getSenseSummaries.mockImplementation(async (ids: string[]) => ids.map(summary));
  return language as unknown as ExpressionsLanguage;
}

const draw = (node: ReactNode) =>
  renderToStaticMarkup(createElement(SavedLanguageProvider, null, node));

/** The page as first sent, then the expressions that stream after it. */
const render = async (id = card.id) => {
  const page = (await SpeakingQuestionPage({ params: Promise.resolve({ id }) } as never)) as {
    props: Partial<Parameters<typeof SpeakingQuestionView>[0]>;
  } & ReactElement;
  const { question, expressions } = page.props;
  const first = draw(page);
  if (!question || !expressions) return first;
  return first + draw(await Groups({ topic: question.topic, expressions }));
};

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(getSpeakingQuestion).mockReset().mockResolvedValue(card);
  fakeLanguage({
    "transport speaking": ["commute.journey"],
    "cause speaking-2": ["because.cause"],
  });
});
afterEach(() => vi.restoreAllMocks());

describe("a question's useful expressions", () => {
  it("put the topic's words first, those marked for the part before the rest", async () => {
    const found = await usefulExpressions(
      card,
      fakeLanguage({
        "transport speaking-2": ["b.x"],
        "transport speaking": ["a.x", "b.x", "c.x"],
      }),
    );
    expect(found.topic.map(({ senseId }) => senseId)).toEqual(["b.x", "a.x", "c.x"]);
    expect(found.functions).toEqual([]);
  });

  it("show nothing twice, at most eight for the topic and four for a function", async () => {
    const many = Array.from({ length: 12 }, (_, i) => `w${i}.x`);
    const found = await usefulExpressions(
      card,
      fakeLanguage({
        "transport speaking": many,
        "addition speaking-2": [...many.slice(0, 3), "p.x", "q.x", "r.x", "s.x", "t.x"],
        "cause speaking-2": ["p.x", "t.x"],
      }),
    );
    expect(found.topic).toHaveLength(8);
    expect(
      found.functions.map(({ function: fn, expressions }) => [
        fn,
        expressions.map(({ senseId }) => senseId),
      ]),
    ).toEqual([
      ["addition", ["p.x", "q.x", "r.x", "s.x"]],
      ["cause", ["t.x"]],
    ]);
  });
});

describe("a question's page", () => {
  it("shows the card, its times, its follow-up and the expressions", async () => {
    const html = await render();
    expect(html).toMatch(/<h1[^>]*>Describe a trip\.<\/h1>/);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    for (const point of card.cueCardPoints!) expect(html).toContain(`>${point}</li>`);
    expect(html).toContain("1 minute to prepare · speak for up to 2 minutes");
    expect(html).toContain("Would you go again?");
    expect(html).toMatch(/<details open="">?[\s\S]*Transport/);
    expect(html).toMatch(/<a href="\/language\/commute" target="_blank" rel="noopener"/);
    expect(html).toContain("Save “because” to your language bank");
    expect(html).toContain("Loading useful expressions…");
    expect(html).toContain("Your own estimates from 1 to 9, not an official score");
    expect(html).toContain("Lexora never uploads it");
    expect(html).not.toContain('data-slot="draft-badge"');
    vi.mocked(getSpeakingQuestion).mockResolvedValue({ ...card, id: "d", status: "draft" });
    expect(await render("d")).toContain('data-slot="draft-badge"');
  });

  it("links a Part 3 question to the card it follows", async () => {
    vi.mocked(getSpeakingQuestion).mockResolvedValue({
      ...card,
      id: "part-3-travel",
      part: "part_3",
      cueCardPoints: null,
      relatedCard: { id: card.id, question: card.question },
    });
    expect(await render()).toMatch(
      /<a [^>]*href="\/speaking\/questions\/part-2-trip"[^>]*>Describe a trip\.<\/a>/,
    );
  });

  it("still works when the expressions can't be read", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    language.browseSenses.mockRejectedValue(new TypeError("secret detail"));
    const html = await render();
    expect(html).toContain("The expressions aren’t available right now");
    expect(html).toContain("where you went");
    expect(log).toHaveBeenCalledWith("Useful expressions failed to load", "TypeError");
  });

  it("is a 404 for a question the learner may not see, and an outage otherwise", async () => {
    vi.mocked(getSpeakingQuestion).mockResolvedValue(null);
    await expect(render("unknown")).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getSpeakingQuestion).mockRejectedValue(new Error("down"));
    expect(await render("other")).toContain("This question isn’t available right now");
  });

  it("checks the session before reading, for the title too", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValue(new Error("to sign-in"));
    const props = { params: Promise.resolve({ id: card.id }) } as never;
    await expect(SpeakingQuestionPage(props)).rejects.toThrow("to sign-in");
    await expect(generateMetadata(props)).rejects.toThrow("to sign-in");
    expect(getSpeakingQuestion).not.toHaveBeenCalled();
  });
});

describe("the Speaking route states", () => {
  it("has one 404 that leads back to the Speaking Lab", () => {
    const html = renderToStaticMarkup(SpeakingNotFound());
    expect(html).toMatch(/<h1[^>]*>This page isn’t in your Speaking Lab<\/h1>/);
    expect(html).toMatch(/href="\/speaking"[^>]*>Go to the Speaking Lab</);
  });

  it("says something went wrong without the error's details", () => {
    const error = Object.assign(new Error("secret detail"), { digest: "d1g3st" });
    const html = renderToStaticMarkup(SpeakingError({ error, reset: vi.fn(), retry: vi.fn() }));
    expect(html).toContain("This page couldn’t be shown");
    expect(html).not.toMatch(/secret detail|d1g3st|Writing/);
  });

  // A loading file streams the page, so its status is sent as 200 before notFound() or redirect().
  it.each([".", "part-1", "part-2", "part-3", "questions", "questions/[id]"])(
    "has no loading file in %s",
    (dir) => {
      const speaking = path.join(process.cwd(), "src/app/(app)/speaking", dir);
      expect(existsSync(speaking)).toBe(true);
      expect(existsSync(path.join(speaking, "loading.tsx"))).toBe(false);
    },
  );
});
