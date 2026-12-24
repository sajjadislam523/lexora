import { describe, expect, it } from "vitest";

import { fixtureContent, sense, toFiles, type FixtureContent } from "../../../test/content-fixture";
import { questionFiles, speakingQuestionFixtures } from "../../../test/speaking-question-fixture";
import { answerFiles, modelAnswerFixtures } from "../../../test/writing-model-answer-fixture";
import { promptFiles, writingPromptFixtures } from "../../../test/writing-prompt-fixture";

import { buildRows, contentChecksum, frameDisplay, frameHead, highlightSpans } from "./build";
import { validateContent, type ValidatedContent } from "./validate";

function validated(mutate?: (content: FixtureContent) => void) {
  const content = fixtureContent();
  mutate?.(content);
  const result = validateContent(toFiles(content));
  if (!result.ok) throw new Error(result.issues.map((issue) => issue.message).join("\n"));
  return result.content;
}

describe("buildRows", () => {
  const rows = buildRows(validated());

  it("uses the authored keys as IDs", () => {
    expect(rows.senses.map((row) => row.id)).toContain("important.main");
    expect(rows.examples.map((row) => row.id)).toContain("important.main:ex1");
    expect(rows.prepositionPatterns[0]).toMatchObject({
      id: "important.main:to",
      mistakeId: "important.main:for-me",
      baseNormalized: "important",
    });
    expect(rows.examples.find((row) => row.id === "important.main:ex2")).toMatchObject({
      prepositionPatternId: "important.main:to",
      sourceId: "lexora-editorial",
    });
  });

  it("writes the inverse of every authored relation", () => {
    expect(rows.relations).toEqual([
      expect.objectContaining({
        fromSenseId: "important.main",
        toSenseId: "crucial.essential",
        type: "stronger",
        isInverse: false,
        weight: 3,
      }),
      expect.objectContaining({
        fromSenseId: "crucial.essential",
        toSenseId: "important.main",
        type: "weaker",
        isInverse: true,
        weight: 3,
      }),
    ]);
  });

  it("writes each sense's own topics, and none for general language", () => {
    const tagged = buildRows(
      validated((c) => {
        sense(c, "crucial").topics = ["health", "education"];
        sense(c, "important").topics = ["work"];
      }),
    );
    const topicsOf = (id: string) => tagged.senses.find((row) => row.id === id)?.topics;
    expect(topicsOf("crucial.essential")).toEqual(["health", "education"]);
    expect(topicsOf("important.main")).toEqual(["work"]);
    expect(topicsOf("however.contrast")).toEqual([]);
    expect(rows.senses.every((row) => row.topics?.length === 0)).toBe(true);
  });

  it("marks one default form per item", () => {
    const analyse = rows.forms.filter((form) => form.itemId === "analyse");
    expect(analyse.map((form) => [form.normalized, form.isDefault, form.region])).toEqual([
      ["analyse", true, "gb"],
      ["analyze", false, "us"],
    ]);
  });

  it("orders intent entries across groups", () => {
    expect(rows.intentEntries).toEqual([
      {
        intentId: "express-contrast",
        senseId: "however.contrast",
        groupLabel: "Between sentences",
        position: 0,
        fitNote: "general contrast",
      },
    ]);
  });
});

describe("highlightSpans", () => {
  it("finds each highlight case-insensitively, in text order", () => {
    const text = "However, prices rose; however, demand fell.";
    expect(highlightSpans(text, ["demand", "however"])).toEqual([
      { start: 0, end: 7 },
      { start: 31, end: 37 },
    ]);
  });
});

describe("frames", () => {
  const parts = [
    { text: "invest", head: true },
    { slot: "object" as const, fillers: ["money"] },
    { text: "in", also: ["into"] },
    { slot: "noun" as const },
  ];

  it("displays literal parts, alternatives and slots", () => {
    expect(frameDisplay(parts)).toBe("invest something in / into + noun");
  });

  it("is found by its head word, or else its first literal part", () => {
    expect(frameHead(parts)).toBe("invest");
    expect(frameHead([{ text: "There is growing concern about" }, { slot: "noun" }])).toBe(
      "there is growing concern about",
    );
  });
});

describe("contentChecksum", () => {
  it("is stable for the same content and changes with it", () => {
    const a: ValidatedContent = validated();
    expect(contentChecksum(a)).toBe(contentChecksum(validated()));
    const b = validated((c) => {
      sense(c, "crucial").best_when = "When an outcome depends on it.";
    });
    expect(contentChecksum(b)).not.toBe(contentChecksum(a));
    const tagged = validated((c) => {
      sense(c, "crucial").topics = ["health"];
    });
    expect(contentChecksum(tagged)).not.toBe(contentChecksum(a));
  });
});

describe("buildRows: Writing", () => {
  type Data = Record<string, unknown>;

  function validatedWriting(mutate?: (prompts: Record<string, Data>) => void) {
    const prompts = writingPromptFixtures();
    mutate?.(prompts);
    const result = validateContent([
      ...toFiles(fixtureContent()),
      ...promptFiles(prompts),
      ...answerFiles(modelAnswerFixtures()),
    ]);
    if (!result.ok) throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    return result.content;
  }

  const content = validatedWriting();
  const rows = buildRows(content);
  const prompt = (id: string) => rows.writingPrompts.find((row) => row.id === id)!;
  const answer = (id: string) => rows.writingModelAnswers.find((row) => row.id === id)!;

  it("maps a Task 2 prompt with its defaults and provenance", () => {
    expect(prompt("task-2-remote-work")).toEqual({
      id: "task-2-remote-work",
      taskType: "task_2",
      essayType: "benefits_drawbacks",
      title: "Working from home",
      prompt: expect.stringContaining("More employees now work from home"),
      instructions: expect.stringContaining("Cover both the benefits"),
      topic: "work",
      difficulty: "intermediate",
      minimumWords: 250,
      suggestedMinutes: 40,
      visual: null,
      status: "published",
      replacedBy: null,
      sourceId: "lexora-editorial",
      authoredBy: "claude",
      reviewedBy: "owner",
      reviewedOn: "2026-12-14",
      reviewLevel: "editorial",
    });
  });

  it("stores a Task 1 visual as validated, with defaults filled in", () => {
    const bar = prompt("task-1-library-visits");
    expect(bar).toMatchObject({ essayType: null, minimumWords: 150, suggestedMinutes: 20 });
    expect(bar.visual).toMatchObject({
      kind: "bar",
      orientation: "horizontal",
      series: [{ label: "2010" }, { label: "2020" }],
    });
    const line = prompt("task-1-commuting-linton").visual as {
      category_axis: { categories: unknown[] };
    };
    expect(line.category_axis.categories).toEqual(["2000", "2005", "2010", "2015", "2020"]);
    const draft = content.writingPrompts.find((p) => p.id === "task-1-library-visits")!;
    expect(bar.visual).toEqual(draft.task_type === "task_1" ? draft.visual : undefined);
  });

  it("leaves the review columns of a draft empty", () => {
    expect(prompt("task-1-household-energy")).toMatchObject({
      status: "draft",
      authoredBy: "claude",
      reviewedBy: null,
      reviewedOn: null,
      reviewLevel: null,
    });
  });

  it("joins an answer's paragraphs and keeps its annotations as authored", () => {
    const authored = modelAnswerFixtures()["task-2-remote-work-balanced-view"]!;
    const row = answer("task-2-remote-work-balanced-view");
    expect(row).toMatchObject({
      promptId: "task-2-remote-work",
      content: (authored.paragraphs as string[]).join("\n\n"),
      intro: authored.intro,
      editorialBandLabel: "8.0",
      status: "published",
      reviewedBy: "owner",
    });
    expect(row.annotations).toEqual(authored.annotations);
  });

  it("leaves the band and intro of an answer without them empty", () => {
    expect(answer("task-1-commuting-linton-overview")).toMatchObject({
      promptId: "task-1-commuting-linton",
      editorialBandLabel: null,
      intro: null,
      status: "draft",
    });
  });

  it("writes every key on every row, in ID order", () => {
    for (const table of [rows.writingPrompts, rows.writingModelAnswers]) {
      const keys = Object.keys(table[0]!).sort();
      for (const row of table) expect(Object.keys(row).sort()).toEqual(keys);
      const ids = table.map((row) => row.id);
      expect(ids).toEqual([...ids].sort());
    }
    expect(rows.writingPrompts).toHaveLength(6);
    expect(rows.writingModelAnswers).toHaveLength(2);
  });

  it("changes the checksum when a prompt changes", () => {
    const edited = validatedWriting((prompts) => {
      prompts["task-2-remote-work"]!.title = "Working from home, revisited";
    });
    expect(contentChecksum(edited)).not.toBe(contentChecksum(content));
  });
});

describe("buildRows: Speaking", () => {
  type Data = Record<string, unknown>;

  function validatedSpeaking(mutate?: (questions: Record<string, Data>) => void) {
    const questions = speakingQuestionFixtures();
    mutate?.(questions);
    const result = validateContent([...toFiles(fixtureContent()), ...questionFiles(questions)]);
    if (!result.ok) throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    return result.content;
  }

  const content = validatedSpeaking();
  const rows = buildRows(content);
  const question = (id: string) => rows.speakingQuestions.find((row) => row.id === id)!;
  const fixtures = speakingQuestionFixtures();

  it("maps a Part 1 question with its defaults and provenance", () => {
    expect(question("part-1-morning-routines")).toEqual({
      id: "part-1-morning-routines",
      part: "part_1",
      topic: "health",
      difficulty: "intermediate",
      question: fixtures["part-1-morning-routines"]!.question,
      cueCardPoints: null,
      relatedQuestionId: null,
      followUpQuestions: fixtures["part-1-morning-routines"]!.follow_ups,
      preparationSeconds: 0,
      speakingSeconds: 30,
      status: "published",
      replacedBy: null,
      sourceId: "lexora-editorial",
      authoredBy: "claude",
      reviewedBy: "owner",
      reviewedOn: "2026-12-14",
      reviewLevel: null,
    });
  });

  it("stores an empty follow-up list and leaves a draft's review columns empty", () => {
    expect(question("part-1-bus-and-train")).toMatchObject({
      difficulty: "beginner",
      followUpQuestions: [],
      speakingSeconds: 45,
      reviewedBy: null,
      reviewedOn: null,
    });
  });

  it("keeps cue-card points and preparation time to Part 2", () => {
    expect(question("part-2-useful-skill")).toMatchObject({
      cueCardPoints: fixtures["part-2-useful-skill"]!.cue_card_points,
      preparationSeconds: 60,
      speakingSeconds: 120,
      relatedQuestionId: null,
    });
  });

  it("links a Part 3 question to its card", () => {
    expect(question("part-3-practical-learning")).toMatchObject({
      relatedQuestionId: "part-2-useful-skill",
      cueCardPoints: null,
      preparationSeconds: 0,
      speakingSeconds: 60,
    });
  });

  it("writes every key on every row, in ID order, cards before Part 3", () => {
    const keys = Object.keys(rows.speakingQuestions[0]!).sort();
    for (const row of rows.speakingQuestions) expect(Object.keys(row).sort()).toEqual(keys);
    const ids = rows.speakingQuestions.map((row) => row.id);
    expect(ids).toEqual([...ids].sort());
    const parts = rows.speakingQuestions.map((row) => row.part);
    expect(parts.lastIndexOf("part_2")).toBeLessThan(parts.indexOf("part_3"));
    expect(rows.speakingQuestions).toHaveLength(6);
  });

  it("changes the checksum when a question changes", () => {
    const edited = validatedSpeaking((questions) => {
      questions["part-1-morning-routines"]!.question = "What do you usually do first each morning?";
    });
    expect(contentChecksum(edited)).not.toBe(contentChecksum(content));
  });
});
