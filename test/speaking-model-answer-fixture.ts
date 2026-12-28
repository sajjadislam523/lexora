/**
 * Valid Speaking model answers for validator and import tests: a published Part 1 answer that links
 * two published senses, and a draft Part 3 answer. Each call returns fresh objects, so a test can
 * break exactly one rule. Test data only, written by Lexora and invented.
 */
import { stringify } from "yaml";

import type { ContentFile } from "@/server/content/files";

import { fixtureContent, toFiles, type FixtureContent } from "./content-fixture";
import { questionFiles, speakingQuestionFixtures } from "./speaking-question-fixture";

type Data = Record<string, unknown>;

export function speakingAnswerFixtures(): Record<string, Data> {
  return {
    "part-1-morning-routines-tea-first": {
      id: "part-1-morning-routines-tea-first",
      question: "part-1-morning-routines",
      status: "published",
      source: "lexora-editorial",
      review: { author: "claude", reviewer: "owner", on: "2026-12-28" },
      intro: "This answer gives one habit and the reason for it.",
      paragraphs: [
        "I put the kettle on, always. A cup of tea is crucial for me, because I can't really think before it. However, if I'm running late, I just drink some water and go.",
        "At weekends I take it back to bed and read for a while, which feels like a small holiday.",
      ],
      annotations: [
        {
          id: "crucial",
          phrase: "crucial for me",
          kind: "vocabulary",
          note: "Stronger than important.",
          sense: "crucial.essential",
        },
        {
          id: "however",
          phrase: "However,",
          kind: "linking",
          note: "Adds the exception.",
          sense: "however.contrast",
        },
        {
          id: "which",
          phrase: "which feels like a small holiday",
          kind: "grammar",
          note: "Comments on the whole idea before it.",
        },
      ],
    },
    "part-3-crowds-two-kinds": {
      id: "part-3-crowds-two-kinds",
      question: "part-3-crowds",
      status: "draft",
      source: "lexora-editorial",
      review: { author: "claude" },
      paragraphs: [
        "I think it mostly depends on how much control people feel they have. If you've chosen to be at a concert, the crowd is part of the fun, and the noise gives you energy. If you're stuck on a packed train after work, the same number of people just feels like a problem.",
        "Personality matters too. Some of my friends get bored when a place is quiet, whereas I need a rest after an hour in a busy market. And it changes with age, I'd say. My parents used to love festivals, but these days they'd rather meet two or three people for a meal.",
      ],
      annotations: [
        {
          id: "if",
          phrase: "If you've chosen to be at a concert",
          kind: "structure",
          note: "Opens the first of two contrasting cases.",
        },
        {
          id: "whereas",
          phrase: "whereas I need a rest",
          kind: "grammar",
          note: "Compares two people in one sentence.",
        },
        {
          id: "used-to",
          phrase: "used to love festivals",
          kind: "grammar",
          note: "A past habit that has stopped.",
        },
      ],
    },
  };
}

export function speakingAnswerFiles(answers: Record<string, Data>): ContentFile[] {
  return Object.entries(answers).map(([id, answer]) => ({
    path: `speaking/model-answers/${id}.yaml`,
    source: stringify(answer),
  }));
}

/** The language fixture, every question fixture and every answer fixture, after `mutate`. */
export function speakingAnswerFilesWith(
  mutate?: (
    answers: Record<string, Data>,
    questions: Record<string, Data>,
    content: FixtureContent,
  ) => void,
): ContentFile[] {
  const content = fixtureContent();
  const questions = speakingQuestionFixtures();
  const answers = speakingAnswerFixtures();
  mutate?.(answers, questions, content);
  return [...toFiles(content), ...questionFiles(questions), ...speakingAnswerFiles(answers)];
}
