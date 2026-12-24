import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadQuestionLibrary } from "@/features/speaking/load-question-library";
import {
  durationText,
  groupByCard,
  libraryHref,
  questionFacts,
  questionLength,
  readLibraryUrl,
} from "@/features/speaking/question-library";
import { QuestionLibraryView } from "@/features/speaking/question-library-view";
import {
  listSpeakingQuestions,
  type SpeakingQuestion,
} from "@/server/repositories/speaking-questions";

vi.mock("@/server/repositories/speaking-questions", () => ({ listSpeakingQuestions: vi.fn() }));

/** The Speaking libraries (P11.2). The topic rules they share with Writing are tested there. */
const question = (overrides: Partial<SpeakingQuestion> = {}): SpeakingQuestion => ({
  id: "part-1-sleep",
  part: "part_1",
  topic: "health",
  difficulty: "beginner",
  question: "How much do you sleep?",
  cueCardPoints: null,
  followUpQuestions: [],
  preparationSeconds: 0,
  speakingSeconds: 30,
  status: "published",
  relatedCard: null,
  ...overrides,
});
const card = question({
  id: "part-2-trip",
  part: "part_2",
  topic: "transport",
  question: "Describe a trip.",
  cueCardPoints: ["where you went", "who went with you", "why you remember it"],
  preparationSeconds: 60,
  speakingSeconds: 120,
});

afterEach(() => vi.restoreAllMocks());

describe("a Speaking library's address and words", () => {
  it("is the part's page, with at most a topic", () => {
    expect(libraryHref("part_1")).toBe("/speaking/part-1");
    expect(libraryHref("part_3", "health")).toBe("/speaking/part-3?topic=health");
    expect(readLibraryUrl("part_2", { topic: "health", page: "2" })).toEqual({
      topic: "health",
      canonical: "/speaking/part-2?topic=health",
      isCanonical: false,
    });
    // Writing Task 2's essay type isn't a filter here.
    expect(readLibraryUrl("part_2", { type: "opinion", topic: "health" })).toEqual({
      topic: "health",
      canonical: "/speaking/part-2?topic=health",
      isCanonical: false,
    });
  });

  it.each([
    [30, "30 seconds"],
    [60, "1 minute"],
    [90, "1 minute 30 seconds"],
    [120, "2 minutes"],
    [1, "1 second"],
    [0, "0 seconds"],
  ])("writes %i seconds as %s", (seconds, text) => {
    expect(durationText(seconds)).toBe(text);
  });

  it("takes a question's times from the question", () => {
    expect(questionFacts(card)).toBe("Transport · Beginner");
    expect(questionLength(card)).toBe("1 minute to prepare · speak for up to 2 minutes");
    expect(questionLength(question())).toBe("About 30 seconds");
  });
});

describe("Part 3 groups", () => {
  it("keep each card's questions together, with unlinked ones last", () => {
    const a = { id: "a", question: "Describe A." };
    const b = { id: "b", question: "Describe B." };
    const rows = [
      question({ id: "1" }),
      question({ id: "2", relatedCard: b }),
      question({ id: "3", relatedCard: a }),
      question({ id: "4", relatedCard: b }),
    ];
    expect(
      groupByCard(rows).map((group) => [group.card, group.questions.map((q) => q.id)]),
    ).toEqual([
      [b, ["2", "4"]],
      [a, ["3"]],
      [null, ["1"]],
    ]);
  });
});

describe("loading a Speaking library", () => {
  it("returns the part's questions and the topic, without drafts", async () => {
    vi.mocked(listSpeakingQuestions).mockResolvedValue([question()]);
    expect(await loadQuestionLibrary("part_1", Promise.resolve({ topic: "health" }))).toEqual({
      part: "part_1",
      topic: "health",
      questions: [question()],
    });
    expect(listSpeakingQuestions).toHaveBeenLastCalledWith("part_1", { includeDrafts: false });
  });

  it("reports a failed read as null and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listSpeakingQuestions).mockRejectedValue(new TypeError("secret detail"));
    expect((await loadQuestionLibrary("part_1", Promise.resolve({}))).questions).toBeNull();
    expect(log).toHaveBeenCalledWith("Speaking questions failed to load", "TypeError");
  });

  it("redirects to the view's one address before reading anything", async () => {
    vi.mocked(listSpeakingQuestions).mockClear();
    await expect(
      loadQuestionLibrary("part_2", Promise.resolve({ topic: "cooking" })),
    ).rejects.toMatchObject({ digest: expect.stringContaining("/speaking/part-2;") });
    expect(listSpeakingQuestions).not.toHaveBeenCalled();
  });
});

describe("what a Speaking library shows", () => {
  const render = (props: Parameters<typeof QuestionLibraryView>[0]) =>
    renderToStaticMarkup(createElement(QuestionLibraryView, props));

  it("shows a cue card with every point", () => {
    const html = render({ part: "part_2", topic: null, questions: [card] });
    expect(html).toMatch(/<h1[^>]*>Speaking Part 2<\/h1>/);
    expect(html).toMatch(
      /<h2[^>]*><a [^>]*href="\/speaking\/questions\/part-2-trip"[^>]*>Describe a trip\.<\/a><\/h2>/,
    );
    for (const point of card.cueCardPoints!) expect(html).toContain(`>${point}</li>`);
  });

  it("puts Part 3 questions under the card they follow", () => {
    const relatedCard = { id: card.id, question: card.question };
    const follower = question({ part: "part_3", question: "Why travel?", relatedCard });
    const html = render({ part: "part_3", topic: null, questions: [follower] });
    expect(html).toMatch(
      /<h2[^>]*>Describe a trip\.<\/h2>[\s\S]*<h3[^>]*><a [^>]*>Why travel\?<\/a><\/h3>/,
    );
    expect(html).toContain("After the Part 2 card");
  });

  it("filters by topic, and says when a topic has none", () => {
    const questions = [question(), question({ id: "x", topic: "work", question: "Your job?" })];
    const work = render({ part: "part_1", topic: "work", questions });
    expect(work).toContain("Your job?");
    expect(work).not.toContain("How much do you sleep?");
    const none = render({ part: "part_1", topic: "cities", questions });
    expect(none).toContain("No Part 1 questions about “Cities and housing” yet.");
    expect(none).toMatch(/href="\/speaking\/part-1"[^>]*>Show all</);
  });

  it("labels a draft, and only a draft", () => {
    const base = { part: "part_1", topic: null } as const;
    expect(render({ ...base, questions: [question({ status: "draft" })] })).toContain(
      "draft-badge",
    );
    expect(render({ ...base, questions: [question()] })).not.toContain("draft-badge");
  });

  it("explains an empty library and points to language for the part", () => {
    const html = render({ part: "part_2", topic: null, questions: [] });
    expect(html).toContain("No Part 2 cue cards yet");
    expect(html).toContain('href="/finder?use=speaking-2"');
    expect(html).not.toContain("Filter by topic");
  });

  it("says when the questions can't be read, and keeps the topic to try again", () => {
    const html = render({ part: "part_1", topic: "health", questions: null });
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/speaking/part-1?topic=health"');
  });
});
