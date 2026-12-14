/**
 * Valid Writing model answers for validator tests: a published Task 2 answer that links three
 * published senses, and a draft Task 1 answer to the line-chart prompt fixture (its figures match
 * that chart). Each call returns fresh objects, so a test can break exactly one rule.
 * Test data only, written by Lexora and invented: not taken from IELTS materials or published
 * model answers. Real answers live in content/writing/model-answers/.
 */
import { stringify } from "yaml";

import type { ContentFile } from "@/server/content/files";

import { fixtureContent, toFiles, type FixtureContent } from "./content-fixture";
import { promptFiles, writingPromptFixtures } from "./writing-prompt-fixture";

type Data = Record<string, unknown>;

export function modelAnswerFixtures(): Record<string, Data> {
  return {
    "task-2-remote-work-balanced-view": {
      id: "task-2-remote-work-balanced-view",
      prompt: "task-2-remote-work",
      status: "published",
      source: "lexora-editorial",
      review: { author: "claude", reviewer: "owner", on: "2026-12-14" },
      estimated_band: 8,
      intro:
        "This answer states a clear opinion at the start and keeps to it, weighing one paragraph of advantages against one of disadvantages.",
      paragraphs: [
        "Over the past decade, many employers have allowed staff to work from home for at least part of the week. In my view, this arrangement brings clear benefits for both workers and companies, although it also creates problems that should not be ignored.",
        "The most obvious advantage is time. Employees who no longer travel to an office every day can spend those hours resting, exercising or with their families, which often leaves them more focused when they start work. Fewer cars on the roads at rush hour is a further benefit for the wider community. Companies also gain, because a smaller office costs less to rent, heat and clean. For many firms, these savings are crucial to staying competitive in a difficult market.",
        "However, working from home does not suit everyone. Young employees in particular may miss the informal advice they would receive by sitting near experienced colleagues, and some people find it hard to separate their job from their private life when both happen in the same room. Managers, too, may struggle to notice when someone is overloaded. Teams can also lose the sense of shared purpose that comes from meeting in person, which slows down cooperation on complex projects.",
        "On balance, I believe the benefits outweigh the drawbacks, provided that companies manage the change carefully. An important step is to keep one or two office days each week, so that colleagues still meet, learn from one another and build trust. With this kind of balance, remote work can make staff both happier and more productive.",
      ],
      annotations: [
        {
          id: "position",
          phrase: "In my view, this arrangement brings clear benefits",
          kind: "structure",
          note: "The writer's position appears in the introduction, so the reader knows from the start what the essay will argue.",
        },
        {
          id: "crucial",
          phrase: "crucial to staying competitive",
          kind: "vocabulary",
          note: "Stronger than important: without the savings, the firm could fall behind.",
          sense: "crucial.essential",
        },
        {
          id: "however",
          phrase: "However,",
          kind: "linking",
          note: "Opens the paragraph of disadvantages and signals the turn in the argument.",
          sense: "however.contrast",
        },
        {
          id: "condition",
          phrase: "provided that companies manage the change carefully",
          kind: "grammar",
          note: "A condition attached to the opinion makes it more precise than a plain yes.",
        },
        {
          id: "important-step",
          phrase: "An important step",
          kind: "vocabulary",
          note: "Introduces the practical recommendation that supports the conclusion.",
          sense: "important.main",
        },
      ],
    },
    "task-1-commuting-linton-overview": {
      id: "task-1-commuting-linton-overview",
      prompt: "task-1-commuting-linton",
      status: "draft",
      source: "lexora-editorial",
      review: { author: "claude" },
      paragraphs: [
        "The line graph compares how commuters in the town of Linton travelled to work by car, bus and bicycle between 2000 and 2020.",
        "Overall, car use declined steadily over the period, while cycling became far more popular and the share of bus users hardly changed.",
        "In 2000, just over half of all commuters (52%) drove to work. This figure fell in every five-year interval, reaching 35% by 2020, and the steepest drop came in the final five years, when it lost six points. Cycling followed the opposite pattern: only 8% of commuters cycled at the start of the period, but the proportion rose by three to five percentage points every five years to end at 24%.",
        "Bus use, by contrast, remained remarkably stable, moving only between 29% and 31% across the two decades. As a result, the gap between car and bicycle use narrowed from 44 to 11 percentage points, and in the final year the bus was within four points of the car.",
      ],
      annotations: [
        {
          id: "overview",
          phrase: "Overall, car use declined steadily over the period",
          kind: "structure",
          note: "A separate overview gives the main trends before any figures.",
        },
        {
          id: "participle",
          phrase: "reaching 35% by 2020",
          kind: "grammar",
          note: "A participle clause adds the end point without starting a new sentence.",
        },
        {
          id: "stable",
          phrase: "remained remarkably stable",
          kind: "vocabulary",
          note: "Describes a line that barely moves, without listing every figure.",
        },
        {
          id: "contrast",
          phrase: "by contrast",
          kind: "linking",
          note: "Sets the steady bus figures against the two changing lines.",
        },
      ],
    },
  };
}

export function answerFiles(answers: Record<string, Data>): ContentFile[] {
  return Object.entries(answers).map(([id, answer]) => ({
    path: `writing/model-answers/${id}.yaml`,
    source: stringify(answer),
  }));
}

/** The language fixture, every prompt fixture and every answer fixture, after `mutate`. */
export function answerFilesWith(
  mutate?: (
    answers: Record<string, Data>,
    prompts: Record<string, Data>,
    content: FixtureContent,
  ) => void,
): ContentFile[] {
  const content = fixtureContent();
  const prompts = writingPromptFixtures();
  const answers = modelAnswerFixtures();
  mutate?.(answers, prompts, content);
  return [...toFiles(content), ...promptFiles(prompts), ...answerFiles(answers)];
}
