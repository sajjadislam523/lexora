/**
 * The four criteria a learner rates their own Writing against (P10.6), explained in Lexora's own
 * words. The criterion names are IELTS terminology; every explanation and band description here is
 * original and is never the published band descriptors. A rating is the learner's own estimate,
 * never an official band. Pure and client-safe.
 */
import type { WritingTaskType } from "./schema/vocabulary";

/** The assessment fields, in the order a learner rates them (src/server/db/schema/writing.ts). */
export const CRITERIA = [
  "taskAchievementResponse",
  "coherenceCohesion",
  "lexicalResource",
  "grammarAccuracy",
] as const;
export type Criterion = (typeof CRITERIA)[number];

/** A group of whole bands, inclusive at both ends, and what writing in it tends to be like. */
export type BandGroup = { from: number; to: number; description: string };

export type CriterionGuide = {
  /** The criterion's name for this task. Only the first criterion differs between the tasks. */
  name: string;
  /** One or two sentences on what the criterion looks at. */
  looksAt: string;
  /** From the highest bands to the lowest, together covering 1–9 once each. */
  bands: readonly BandGroup[];
};

const GUIDES: Record<Criterion, CriterionGuide | Record<WritingTaskType, CriterionGuide>> = {
  taskAchievementResponse: {
    task_1: {
      name: "Task Achievement",
      looksAt:
        "Whether the report gives a clear overview of the main features and supports it with the right details from the visual, without adding causes or opinions.",
      bands: [
        {
          from: 8,
          to: 9,
          description:
            "The overview picks out exactly what matters, and every key feature is described accurately with well-chosen figures.",
        },
        {
          from: 6,
          to: 7,
          description:
            "There is a clear overview and the main features are covered, though some details are missing, too general or slightly off.",
        },
        {
          from: 4,
          to: 5,
          description:
            "The report describes the data piece by piece with no real overview, or misses or misreads some important features.",
        },
        {
          from: 1,
          to: 3,
          description:
            "Little of the report matches the visual: key features are missing or wrong, or the writing is about something else.",
        },
      ],
    },
    task_2: {
      name: "Task Response",
      looksAt:
        "Whether the essay answers every part of the question, takes a clear position and backs each main idea with reasons or examples.",
      bands: [
        {
          from: 8,
          to: 9,
          description:
            "Every part of the question is answered in depth, with a position that stays clear and ideas that are fully worked out.",
        },
        {
          from: 6,
          to: 7,
          description:
            "The question is answered and the position is clear, but some ideas need more support or wander from the point.",
        },
        {
          from: 4,
          to: 5,
          description:
            "Only part of the question is answered, or the position is hard to find, and ideas are listed more than explained.",
        },
        {
          from: 1,
          to: 3,
          description:
            "The essay barely answers the question: there is little relevant content and no position a reader can follow.",
        },
      ],
    },
  },
  coherenceCohesion: {
    name: "Coherence and Cohesion",
    looksAt:
      "How easy the writing is to follow: the order of ideas, one main point per paragraph, and how sentences and paragraphs are linked.",
    bands: [
      {
        from: 8,
        to: 9,
        description:
          "Ideas build in an order that makes sense, each paragraph leads clearly into the next, and the connections between sentences feel effortless.",
      },
      {
        from: 6,
        to: 7,
        description:
          "The writing is organised and easy to follow, though some linking words are overused, missing or not quite right.",
      },
      {
        from: 4,
        to: 5,
        description:
          "There is some order, but paragraphs are unclear or missing, and the linking is repetitive or confusing.",
      },
      {
        from: 1,
        to: 3,
        description:
          "It is hard to see how the ideas connect, and there is little or no paragraphing.",
      },
    ],
  },
  lexicalResource: {
    name: "Lexical Resource",
    looksAt:
      "The range and precision of the vocabulary: choosing words that say exactly what is meant, combining them naturally, and spelling them correctly.",
    bands: [
      {
        from: 8,
        to: 9,
        description:
          "Each idea gets exactly the word it needs, words sit together the way fluent writers combine them, and mistakes are hard to find.",
      },
      {
        from: 6,
        to: 7,
        description:
          "The meaning is always clear and some words are well chosen, though now and then a word is not quite right, sits oddly beside its neighbour or is misspelt.",
      },
      {
        from: 4,
        to: 5,
        description:
          "The same few words come back again and again, general words stand in where a specific one is needed, and mistakes sometimes blur the meaning.",
      },
      {
        from: 1,
        to: 3,
        description:
          "Very few words used, often wrongly, so the reader can understand only parts of the text.",
      },
    ],
  },
  grammarAccuracy: {
    name: "Grammatical Range and Accuracy",
    looksAt:
      "The variety of sentence structures and how accurately they are used, including punctuation.",
    bands: [
      {
        from: 8,
        to: 9,
        description:
          "Sentences take many different shapes, the reader rarely stops at a mistake, and commas and full stops fall where they should.",
      },
      {
        from: 6,
        to: 7,
        description:
          "Sentences vary in length and shape and most are correct; mistakes tend to cluster in the longer, more ambitious ones.",
      },
      {
        from: 4,
        to: 5,
        description:
          "Mostly simple sentences; longer ones often go wrong, and frequent errors sometimes affect the meaning.",
      },
      {
        from: 1,
        to: 3,
        description:
          "Very few correct sentences, and errors make most of the text hard to understand.",
      },
    ],
  },
};

function isPerTask(
  guide: CriterionGuide | Record<WritingTaskType, CriterionGuide>,
): guide is Record<WritingTaskType, CriterionGuide> {
  return "task_1" in guide;
}

/** What a criterion is called and looks at for one task. */
export function criterionGuide(criterion: Criterion, task: WritingTaskType): CriterionGuide {
  const entry = GUIDES[criterion];
  return isPerTask(entry) ? entry[task] : entry;
}

/** The band group a whole-band rating falls in, or undefined outside 1–9. */
export function bandGroupFor(guide: CriterionGuide, band: number): BandGroup | undefined {
  return guide.bands.find((group) => band >= group.from && band <= group.to);
}
