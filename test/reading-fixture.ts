/**
 * Two short Reading passages for tests: one published, one draft. Each call returns fresh objects,
 * so a test can break exactly one rule. Test data only: real passages live in content/reading/.
 */
import { stringify } from "yaml";

import type { ContentFile } from "@/server/content/files";

import { fixtureContent, toFiles } from "./content-fixture";

/* eslint-disable @typescript-eslint/no-explicit-any -- tests break these on purpose */
export type PassageData = Record<string, any>;

const filler = (seed: string) =>
  Array.from({ length: 150 }, (_, i) => `${seed}${i % 7 === 0 ? "s" : ""}`).join(" ") + ".";

function passage(id: string, title: string): PassageData {
  return {
    id,
    title,
    summary: "A short passage used only in tests.",
    topic: "transport",
    difficulty: "intermediate",
    status: "published",
    source: "lexora-editorial",
    review: { author: "claude", reviewer: "owner", on: "2026-12-29" },
    references: [{ title: "A page", url: "https://example.org/", checked_on: "2026-12-29" }],
    paragraphs: [
      `The harbour opened in spring. The first boats carried grey stone. ${filler("water")}`,
      `Nobody recorded the cost. Children were not allowed on the pier. ${filler("harbour")}`,
      `The lamp was painted a bright colour. Storms closed the road twice. ${filler("lamp")}`,
      `Today the pier is a museum. Visitors arrive by train. ${filler("museum")}`,
    ],
    groups: [
      {
        type: "true_false_not_given",
        questions: [
          tfng("spring", "The harbour opened in spring.", "true", "The harbour opened in spring."),
          tfng("children", "Children could use the pier.", "false", "Children were not allowed"),
          tfng("cost", "The harbour was expensive.", "not_given", "Nobody recorded the cost."),
          tfng("road", "The road was never closed.", "false", "Storms closed the road twice."),
        ],
      },
      {
        type: "multiple_choice",
        questions: [
          choice("today", "What is the pier now?", "c", "Today the pier is a museum."),
          choice("travel", "What do visitors use?", "a", "Visitors arrive by train."),
          choice("opened", "What opened in spring?", "b", "The harbour opened"),
        ],
      },
      {
        type: "sentence_completion",
        max_words: 2,
        questions: [
          gap(
            "stone",
            "The first boats carried ___.",
            ["grey stone", "gray stone"],
            "carried grey stone",
          ),
          gap("lamp", "The lamp was a bright ___.", ["colour", "color"], "painted a bright colour"),
          gap("museum", "The pier is now a ___.", ["museum"], "is a museum"),
        ],
      },
    ],
  };
}

const reason = "The passage says so.";

function tfng(id: string, statement: string, answer: string, evidence: string) {
  return { id, statement, answer, evidence, reason };
}

function choice(id: string, question: string, answer: string, evidence: string) {
  const options = { a: "the first", b: "the second", c: "the third", d: "the fourth" };
  return { id, question, options, answer, evidence, reason };
}

function gap(id: string, sentence: string, accept: string[], evidence: string) {
  return { id, sentence, accept, evidence, reason };
}

/** The types of Phase 34 for a fixture's text, in place of its groups: 10 questions. */
export function newerGroups(): PassageData[] {
  return [
    {
      type: "yes_no_not_given",
      questions: [
        tfng("view-spring", "Spring was a good time.", "yes", "The harbour opened in spring."),
        tfng("view-children", "Children belonged there.", "no", "Children were not allowed"),
        tfng("view-cost", "It cost too much.", "not_given", "Nobody recorded the cost."),
        tfng("view-road", "Storms were harmless.", "no", "Storms closed the road twice."),
        tfng("view-train", "Trains are useful.", "yes", "Visitors arrive by train."),
      ],
    },
    {
      type: "summary_completion",
      max_words: 2,
      title: "The harbour's story",
      text: "Boats first carried ___. The lamp, a bright ___, was near a ___. Visitors use the ___ and like the ___ today.",
      questions: [
        summaryGap("sum-stone", ["grey stone", "gray stone"], "carried grey stone"),
        summaryGap("sum-lamp", ["colour", "color"], "painted a bright colour"),
        summaryGap("sum-road", ["road"], "Storms closed the road twice."),
        summaryGap("sum-train", ["train"], "Visitors arrive by train."),
        summaryGap("sum-museum", ["museum"], "is a museum"),
      ],
    },
  ];
}

/** The matching types of P34.3 for a fixture's text, in place of its groups: 10 questions. */
export function matchingGroups(): PassageData[] {
  const heading = (id: string, paragraph: string, answer: string, evidence: string) => ({
    id,
    paragraph,
    answer,
    evidence,
    reason,
  });
  return [
    {
      type: "matching_headings",
      headings: ["Rules and money", "A busy opening", "Bad weather", "A new use", "War", "Fish"],
      questions: [
        heading("head-a", "a", "ii", "The harbour opened in spring."),
        heading("head-b", "b", "i", "Nobody recorded the cost."),
        heading("head-c", "c", "iii", "Storms closed the road twice."),
        heading("head-d", "d", "iv", "Today the pier is a museum."),
      ],
    },
    {
      type: "matching_information",
      questions: [
        tfng("info-colour", "a colour that was chosen", "c", "painted a bright colour"),
        tfng("info-boats", "what the boats carried", "a", "carried grey stone"),
        tfng("info-rule", "a rule for children", "b", "Children were not allowed"),
        tfng("info-train", "how people travel there", "d", "Visitors arrive by train."),
        tfng("info-cost", "something nobody knows", "b", "Nobody recorded the cost."),
        tfng("info-season", "a season of the year", "a", "The harbour opened in spring."),
      ],
    },
  ];
}

function summaryGap(id: string, accept: string[], evidence: string) {
  return { id, accept, evidence, reason };
}

export const PUBLISHED_PASSAGE = "reading-harbour";
export const DRAFT_PASSAGE = "reading-lighthouse";

export function readingFixtures(): Record<string, PassageData> {
  return {
    [PUBLISHED_PASSAGE]: passage(PUBLISHED_PASSAGE, "The harbour"),
    [DRAFT_PASSAGE]: {
      ...passage(DRAFT_PASSAGE, "The lighthouse"),
      status: "draft",
      review: { author: "claude" },
    },
  };
}

/** Four expressions the language fixture has, added to the first paragraph; `first` changes one. */
export function linked(passage: PassageData, first: object = {}, more = "") {
  passage.paragraphs[0] += ` It was important and crucial. However, they analyse how wide it was.${more}`;
  return [
    { phrase: "important", sense: "important.main", ...first },
    { phrase: "crucial", sense: "crucial.essential" },
    { phrase: "However", sense: "however.contrast" },
    { phrase: "analyse", sense: "analyse.examine" },
  ];
}

/** The language fixture plus both passages, after `mutate` breaks one rule. */
export function readingFilesWith(
  mutate?: (passages: Record<string, PassageData>) => void,
): ContentFile[] {
  const passages = readingFixtures();
  mutate?.(passages);
  return [
    ...toFiles(fixtureContent()),
    ...Object.entries(passages).map(([id, data]) => ({
      path: `reading/${id}.yaml`,
      source: stringify(data),
    })),
  ];
}

export const TEST_ID = "reading-test-harbours";
export const TEST_PASSAGE_IDS = ["reading-port", "reading-dock", "reading-quay"];

type TestFiles = { test: PassageData; passages: Record<string, PassageData> };

/** A full practice (Phase 35): the fixture's passage three times, longer, with 13, 13 and 14 questions. */
export function readingTestFixture(): TestFiles {
  const passages = Object.fromEntries(
    TEST_PASSAGE_IDS.map((id, i) => {
      const data = passage(id, `A test about harbours, part ${i + 1}`);
      data.paragraphs = data.paragraphs.map((p: string) => `${p} ${"more ".repeat(35).trim()}.`);
      for (let n = 0; n < (i === 2 ? 4 : 3); n++) {
        const id = `extra-${n + 1}`;
        data.groups[0].questions.push(tfng(id, `Statement ${n}.`, "true", "Visitors arrive by"));
      }
      return [id, data];
    }),
  );
  const test = {
    id: TEST_ID,
    title: "Full practice about harbours",
    status: "published",
    passages: [...TEST_PASSAGE_IDS],
  };
  return { test, passages };
}

/** `readingFilesWith`, plus the full practice, after `mutate` breaks one rule. */
export function testFilesWith(mutate?: (files: TestFiles) => void): ContentFile[] {
  const files = readingTestFixture();
  mutate?.(files);
  return [
    ...readingFilesWith((all) => void Object.assign(all, files.passages)),
    ...(files.test.id
      ? [{ path: `reading/tests/${TEST_ID}.yaml`, source: stringify(files.test) }]
      : []),
  ];
}
