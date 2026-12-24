/**
 * Valid Writing prompts for validator tests: one per Task 1 visual kind and one Task 2 prompt.
 * Each call returns fresh objects, so a test can break exactly one rule and expect one issue.
 * Test data only: invented places and figures, not real statistics. Real prompts live in
 * content/writing/prompts/.
 */
import { stringify } from "yaml";

import type { ContentFile } from "@/server/content/files";
import type { WritingPrompt } from "@/server/repositories/writing-prompts";
import { writingPromptSchema } from "@/writing/schema/content";
import { ESSAY_TYPE_INSTRUCTIONS } from "@/writing/schema/vocabulary";

import { fixtureContent, toFiles, type FixtureContent } from "./content-fixture";

type Data = Record<string, unknown>;

const draftReview = { author: "claude" };
const publishedReview = { author: "claude", reviewer: "owner", on: "2026-12-14" };

const taskOneInstructions =
  "Describe the most important trends and differences in the data, with figures to support them.";

export function writingPromptFixtures(): Record<string, Data> {
  return {
    "task-1-commuting-linton": {
      id: "task-1-commuting-linton",
      task_type: "task_1",
      title: "How people commute in Linton",
      topic: "transport",
      difficulty: "intermediate",
      status: "published",
      source: "lexora-editorial",
      review: { ...publishedReview },
      prompt:
        "The line graph shows the share of commuters in the town of Linton who used three modes of transport between 2000 and 2020.",
      instructions: taskOneInstructions,
      visual: {
        kind: "line",
        title: "Commuters in Linton by mode, 2000–2020",
        text_alternative:
          "Car use fell from 52% to 35%. Cycling rose steadily from 8% to 24%. Bus use stayed close to 30% throughout.",
        category_axis: { label: "Year", categories: [2000, 2005, 2010, 2015, 2020] },
        value_axis: { label: "Share of commuters", unit: "%", min: 0, max: 60 },
        series: [
          { id: "car", label: "Car", values: [52, 50, 46, 41, 35] },
          { id: "bus", label: "Bus", values: [30, 31, 29, 30, 31] },
          { id: "bicycle", label: "Bicycle", values: [8, 11, 15, 19, 24] },
        ],
      },
    },
    "task-1-library-visits": {
      id: "task-1-library-visits",
      task_type: "task_1",
      title: "Library visits in four districts",
      topic: "education",
      difficulty: "beginner",
      status: "draft",
      source: "lexora-editorial",
      review: { ...draftReview },
      prompt:
        "The bar chart compares the number of library visits per resident in four districts of a city in 2010 and 2020.",
      instructions: taskOneInstructions,
      visual: {
        kind: "bar",
        title: "Library visits per resident, 2010 and 2020",
        text_alternative:
          "Visits fell in every district except Harbourside, where they rose from 4 to 6 a year.",
        orientation: "horizontal",
        category_axis: {
          label: "District",
          categories: ["Northgate", "Harbourside", "Old Town", "Riverside"],
        },
        value_axis: { label: "Visits per resident", unit: "visits a year" },
        series: [
          { id: "y2010", label: 2010, values: [7, 4, 9, 5] },
          { id: "y2020", label: 2020, values: [5, 6, 6, 3.5] },
        ],
      },
    },
    "task-1-household-energy": {
      id: "task-1-household-energy",
      task_type: "task_1",
      title: "Household energy sources",
      topic: "environment",
      difficulty: "intermediate",
      status: "draft",
      source: "lexora-editorial",
      review: { ...draftReview },
      prompt:
        "The pie charts show the sources of energy used by households in one country in 2000 and 2020.",
      instructions: taskOneInstructions,
      visual: {
        kind: "pie",
        title: "Household energy by source",
        text_alternative:
          "Coal fell from 45% to 15% of household energy, while solar grew from 5% to 30%. Gas stayed the largest source.",
        segments: [
          { id: "coal", label: "Coal" },
          { id: "gas", label: "Gas" },
          { id: "solar", label: "Solar" },
        ],
        charts: [
          { label: 2000, values: [45, 50, 5] },
          { label: 2020, values: [15, 55, 30] },
        ],
      },
    },
    "task-1-museum-visitors": {
      id: "task-1-museum-visitors",
      task_type: "task_1",
      title: "Visitors to three museums",
      topic: "society",
      difficulty: "advanced",
      status: "draft",
      source: "lexora-editorial",
      review: { ...draftReview },
      prompt:
        "The table gives the number of visitors to three museums in a city in 2010, 2015 and 2020.",
      instructions: taskOneInstructions,
      minimum_words: 150,
      suggested_minutes: 20,
      visual: {
        kind: "table",
        title: "Museum visitors, 2010–2020",
        text_alternative:
          "The City Museum had the most visitors in every year. The Rail Museum closed before 2020.",
        unit: "thousands of visitors",
        row_header: "Museum",
        columns: [2010, 2015, 2020],
        rows: [
          { label: "City Museum", values: [120, 135.5, 150] },
          { label: "Rail Museum", values: [40, 32, "closed"] },
          { label: "Science Hall", values: [65, 80, 92] },
        ],
      },
    },
    "task-1-glass-recycling": {
      id: "task-1-glass-recycling",
      task_type: "task_1",
      title: "How glass bottles are recycled",
      topic: "environment",
      difficulty: "intermediate",
      status: "draft",
      source: "lexora-editorial",
      review: { ...draftReview },
      prompt: "The diagram shows how used glass bottles are recycled into new ones.",
      instructions: "Explain each stage of the process in order, from the first step to the last.",
      visual: {
        kind: "process",
        title: "Glass recycling",
        text_alternative:
          "Bottles are collected, sorted by colour, crushed, melted and moulded into new bottles, which return to shops.",
        cycle: true,
        stages: [
          { id: "collect", label: "Collection", description: "Used bottles are collected." },
          { id: "sort", label: "Sorting by colour" },
          { id: "crush", label: "Crushing" },
          { id: "melt", label: "Melting", description: "The glass is melted in a furnace." },
          { id: "mould", label: "Moulding into bottles" },
        ],
      },
    },
    "task-2-remote-work": {
      id: "task-2-remote-work",
      task_type: "task_2",
      essay_type: "benefits_drawbacks",
      title: "Working from home",
      topic: "work",
      difficulty: "intermediate",
      status: "published",
      source: "lexora-editorial",
      review: { ...publishedReview, level: "editorial" },
      prompt:
        "More employees now work from home for part of the week. Do the advantages of this trend outweigh the disadvantages?",
      instructions: ESSAY_TYPE_INSTRUCTIONS.benefits_drawbacks,
    },
  };
}

/** A fixture prompt as the repository returns it. */
export function promptRow(id: string, overrides: Partial<WritingPrompt> = {}): WritingPrompt {
  const prompt = writingPromptSchema.parse(writingPromptFixtures()[id]);
  return {
    id: prompt.id,
    taskType: prompt.task_type,
    essayType: prompt.task_type === "task_2" ? prompt.essay_type : null,
    title: prompt.title,
    topic: prompt.topic,
    difficulty: prompt.difficulty,
    minimumWords: prompt.minimum_words,
    suggestedMinutes: prompt.suggested_minutes,
    status: prompt.status,
    prompt: prompt.prompt,
    instructions: prompt.instructions,
    visual: prompt.task_type === "task_1" ? prompt.visual : null,
    ...overrides,
  };
}

export function promptFiles(prompts: Record<string, Data>): ContentFile[] {
  return Object.entries(prompts).map(([id, prompt]) => ({
    path: `writing/prompts/${id}.yaml`,
    source: stringify(prompt),
  }));
}

/** The language fixture plus every prompt fixture, after `mutate` breaks one rule. */
export function filesWith(
  mutate?: (prompts: Record<string, Data>, content: FixtureContent) => void,
): ContentFile[] {
  const content = fixtureContent();
  const prompts = writingPromptFixtures();
  mutate?.(prompts, content);
  return [...toFiles(content), ...promptFiles(prompts)];
}
