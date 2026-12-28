import { afterEach, describe, expect, it, vi } from "vitest";

import { modelAnswerParagraphs, modelAnswerViews } from "@/writing/model-answer-views";
import { loadModelAnswers } from "@/features/writing/load-model-answers";
import { languageContent } from "@/language";
import { showDrafts } from "@/server/content/draft-preview";
import {
  listWritingModelAnswers,
  type WritingModelAnswer,
} from "@/server/repositories/writing-model-answers";

vi.mock("@/server/repositories/writing-model-answers", () => ({
  listWritingModelAnswers: vi.fn(),
}));
vi.mock("@/server/content/draft-preview", () => ({ showDrafts: vi.fn(() => false) }));
vi.mock("@/language", () => ({ languageContent: { getSenseSummaries: vi.fn() } }));

/** Test data only, invented for these tests. */
const answer = (overrides: Partial<WritingModelAnswer> = {}): WritingModelAnswer => ({
  id: "task-2-test-answer",
  content: "Overall, prices rose.\n\nHowever, wages fell. However, rents rose.",
  intro: "A short answer.",
  annotations: [
    {
      id: "overall",
      phrase: "Overall,",
      kind: "linking",
      note: "Opens the overview.",
      sense: "overall.summary",
    },
    {
      id: "rose",
      phrase: "prices rose",
      kind: "vocabulary",
      note: "A plain verb.",
      sense: "rise.verb",
    },
    { id: "however", phrase: "However,", kind: "linking", note: "Used twice, so not placed." },
    { id: "gone", phrase: "not in the text", kind: "structure", note: "Never found." },
  ],
  estimatedBand: 7.5,
  status: "published",
  ...overrides,
});

const published = new Map([
  [
    "overall.summary",
    { senseId: "overall.summary", slug: "overall", headword: "overall", senseLabel: "summing up" },
  ],
]);

afterEach(() => vi.clearAllMocks());

describe("a model answer's paragraphs", () => {
  it("splits on blank lines, as the importer joined them", () => {
    expect(modelAnswerParagraphs("One.\n\nTwo.\n  \nThree.")).toEqual(["One.", "Two.", "Three."]);
  });
});

describe("what the attempt page shows of a model answer (P10.8a)", () => {
  const [view] = modelAnswerViews([answer()], published);

  it("keeps the intro, the band estimate and the status", () => {
    expect(view).toMatchObject({
      id: "task-2-test-answer",
      intro: "A short answer.",
      estimatedBand: 7.5,
      status: "published",
    });
    expect(view!.paragraphs).toHaveLength(2);
  });

  it("places a note only when its phrase is found exactly once", () => {
    const spans = Object.fromEntries(view!.notes.map((note) => [note.id, note.span]));
    expect(spans.overall).toEqual({ paragraph: 0, start: 0, end: 8 });
    expect(spans.rose).toEqual({ paragraph: 0, start: 9, end: 20 });
    expect(spans.however).toBeNull();
    expect(spans.gone).toBeNull();
  });

  it("links a sense only while it is published", () => {
    const links = Object.fromEntries(view!.notes.map((note) => [note.id, note.link]));
    expect(links.overall).toEqual({ href: "/language/overall#sense-summary", label: "overall" });
    expect(links.rose).toBeNull(); // rise.verb is no longer published
    expect(links.however).toBeNull(); // no sense
  });
});

describe("loading a prompt's model answers", () => {
  it("reads published answers, and drafts only in local draft preview", async () => {
    vi.mocked(listWritingModelAnswers).mockResolvedValue([answer()]);
    vi.mocked(languageContent.getSenseSummaries).mockResolvedValue([]);
    await loadModelAnswers("task-2-test");
    expect(listWritingModelAnswers).toHaveBeenLastCalledWith("task-2-test", {
      includeDrafts: false,
    });
    vi.mocked(showDrafts).mockReturnValueOnce(true);
    await loadModelAnswers("task-2-test");
    expect(listWritingModelAnswers).toHaveBeenLastCalledWith("task-2-test", {
      includeDrafts: true,
    });
  });

  it("asks for each linked sense once", async () => {
    vi.mocked(listWritingModelAnswers).mockResolvedValue([
      answer(),
      answer({ id: "task-2-test-other" }),
    ]);
    vi.mocked(languageContent.getSenseSummaries).mockResolvedValue([]);
    await loadModelAnswers("task-2-test");
    expect(languageContent.getSenseSummaries).toHaveBeenCalledWith([
      "overall.summary",
      "rise.verb",
    ]);
  });

  it("gives null when a read fails, so the attempt still opens", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listWritingModelAnswers).mockRejectedValueOnce(new Error("down"));
    expect(await loadModelAnswers("task-2-test")).toBeNull();
    vi.mocked(listWritingModelAnswers).mockResolvedValue([answer()]);
    vi.mocked(languageContent.getSenseSummaries).mockRejectedValueOnce(new Error("down"));
    expect(await loadModelAnswers("task-2-test")).toBeNull();
    expect(error).toHaveBeenCalledWith("Model answers failed to load", "Error");
  });
});
