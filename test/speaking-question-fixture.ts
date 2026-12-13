/**
 * Valid Speaking questions for validator tests: two per part, each Part 3 question linked to a
 * Part 2 card. Each call returns fresh objects, so a test can break exactly one rule.
 * Test data only, written by Lexora: real questions live in content/speaking/.
 */
import { stringify } from "yaml";

import type { ContentFile } from "@/server/content/files";

import { fixtureContent, toFiles, type FixtureContent } from "./content-fixture";

type Data = Record<string, unknown>;

const draftReview = { author: "claude" };
const publishedReview = { author: "claude", reviewer: "owner", on: "2026-12-14" };
const common = { source: "lexora-editorial", difficulty: "intermediate" };

export function speakingQuestionFixtures(): Record<string, Data> {
  return {
    "part-1-morning-routines": {
      id: "part-1-morning-routines",
      part: "part_1",
      topic: "health",
      status: "published",
      review: { ...publishedReview },
      ...common,
      question: "What is the first thing you usually do after you wake up?",
      follow_ups: ["Has your morning routine changed since you were a child?"],
    },
    "part-1-bus-and-train": {
      id: "part-1-bus-and-train",
      part: "part_1",
      topic: "transport",
      status: "draft",
      review: { ...draftReview },
      ...common,
      difficulty: "beginner",
      question: "How often do you take a bus or a train in your town?",
      speaking_seconds: 45,
    },
    "part-2-useful-skill": {
      id: "part-2-useful-skill",
      part: "part_2",
      topic: "education",
      status: "published",
      review: { ...publishedReview },
      ...common,
      question: "Describe a practical skill you picked up outside a classroom.",
      cue_card_points: [
        "what the skill is",
        "who taught you, or how you taught yourself",
        "how long it took before you felt confident",
        "why it still matters to you",
      ],
    },
    "part-2-busy-place": {
      id: "part-2-busy-place",
      part: "part_2",
      topic: "cities",
      status: "draft",
      review: { ...draftReview },
      ...common,
      question: "Describe a busy place in your area that you enjoy visiting.",
      cue_card_points: [
        "where it is and how you get there",
        "what people do there",
        "when it is at its busiest",
        "why you like going there despite the crowds",
      ],
      preparation_seconds: 60,
      speaking_seconds: 120,
    },
    "part-3-practical-learning": {
      id: "part-3-practical-learning",
      part: "part_3",
      topic: "education",
      status: "published",
      review: { ...publishedReview },
      ...common,
      difficulty: "advanced",
      related_question: "part-2-useful-skill",
      question:
        "Should schools spend more time teaching practical skills such as cooking or basic repairs? Why?",
      follow_ups: ["Who is better placed to teach these skills, parents or teachers?"],
    },
    "part-3-crowds": {
      id: "part-3-crowds",
      part: "part_3",
      topic: "cities",
      status: "draft",
      review: { ...draftReview },
      ...common,
      related_question: "part-2-busy-place",
      question: "Why do some people enjoy crowded places while others try to avoid them?",
    },
  };
}

/** `speaking/part-<n>/<id>.yaml`, the folder taken from the ID's part prefix. */
export function questionPath(id: string) {
  const part = /^part-(\d)-/.exec(id)?.[1] ?? "1";
  return `speaking/part-${part}/${id}.yaml`;
}

export function questionFiles(questions: Record<string, Data>): ContentFile[] {
  return Object.entries(questions).map(([id, question]) => ({
    path: questionPath(id),
    source: stringify(question),
  }));
}

/** The language fixture plus every question fixture, after `mutate` breaks one rule. */
export function speakingFilesWith(
  mutate?: (questions: Record<string, Data>, content: FixtureContent) => void,
): ContentFile[] {
  const content = fixtureContent();
  const questions = speakingQuestionFixtures();
  mutate?.(questions, content);
  return [...toFiles(content), ...questionFiles(questions)];
}
