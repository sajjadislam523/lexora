import "server-only";

import type { IeltsUse, SearchFilters } from "@/language/filters";
import { languageHref } from "@/language/links";
import type { SenseSummary } from "@/language/model";
import type { DiscourseFunction, Topic } from "@/language/schema/vocabulary";
import type { LanguageSearchRepository } from "@/language/search/repository";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";

/** The reads useful expressions make of published language. */
export type ExpressionsLanguage = Pick<
  LanguageSearchRepository,
  "browseSenses" | "getSenseSummaries"
>;

export type UsefulExpression = {
  senseId: string;
  term: string;
  /** Marks one meaning of an item that has several. */
  senseLabel?: string;
  meaning: string;
  href: string;
};

export type UsefulExpressions = {
  /** Vocabulary for the question's topic. */
  topic: UsefulExpression[];
  /** Language for a function, whatever the topic; only functions that have some. */
  functions: { function: DiscourseFunction; expressions: UsefulExpression[] }[];
};

const TOPIC_LIMIT = 8;
const FUNCTION_LIMIT = 4;

/** What an answer in each part usually does, in the order shown. */
const FUNCTIONS: Record<SpeakingPart, readonly DiscourseFunction[]> = {
  part_1: ["opinion", "cause", "example", "addition"],
  part_2: ["addition", "cause", "problem", "concession"],
  part_3: ["opinion", "cause", "comparison", "example", "concession", "hedging"],
};

const PART_USE = {
  part_1: "speaking-1",
  part_2: "speaking-2",
  part_3: "speaking-3",
} as const satisfies Record<SpeakingPart, IeltsUse>;

/**
 * Published language that helps with a question (P11.3, SPEC S4). Lexora's items carry either a
 * topic ("diet") or a function ("because of"), almost never both, so the answer has two halves:
 * vocabulary for the topic, then what the part's answers do. Topic vocabulary marked for the part
 * comes first, then the rest that suits speaking; functions use only language marked for the part.
 * Deterministic, in browse order (most relevant to IELTS first), and nothing is shown twice.
 */
export async function usefulExpressions(
  question: { part: SpeakingPart; topic: Topic },
  language: ExpressionsLanguage,
): Promise<UsefulExpressions> {
  const use = PART_USE[question.part];
  const functions = FUNCTIONS[question.part];
  const browse = async (filters: SearchFilters, limit: number) =>
    (await language.browseSenses(filters, { limit, offset: 0 })).senseIds;
  // Everything a group could need even when all of its first choices are already shown.
  const spare = TOPIC_LIMIT + functions.length * FUNCTION_LIMIT;
  const [forPart, forSpeaking, ...forFunctions] = await Promise.all([
    browse({ topic: question.topic, use }, TOPIC_LIMIT),
    browse({ topic: question.topic, use: "speaking" }, TOPIC_LIMIT * 2),
    ...functions.map((fn) => browse({ function: fn, use }, spare)),
  ]);

  const shown = new Set<string>();
  const take = (ids: readonly string[], limit: number) => {
    const taken = [...new Set(ids)].filter((id) => !shown.has(id)).slice(0, limit);
    for (const id of taken) shown.add(id);
    return taken;
  };
  const topicIds = take([...forPart, ...forSpeaking], TOPIC_LIMIT);
  const functionIds = functions.map((fn, i) => ({
    function: fn,
    ids: take(forFunctions[i] ?? [], FUNCTION_LIMIT),
  }));

  const summaries = new Map(
    (await language.getSenseSummaries([...shown])).map((summary) => [summary.senseId, summary]),
  );
  const present = (ids: readonly string[]) =>
    ids.flatMap((id) => {
      const summary = summaries.get(id);
      return summary ? [toExpression(summary)] : [];
    });
  return {
    topic: present(topicIds),
    functions: functionIds
      .map(({ function: fn, ids }) => ({ function: fn, expressions: present(ids) }))
      .filter(({ expressions }) => expressions.length > 0),
  };
}

function toExpression(summary: SenseSummary): UsefulExpression {
  return {
    senseId: summary.senseId,
    term: summary.headword,
    ...(summary.senseLabel && { senseLabel: summary.senseLabel }),
    meaning: summary.definition,
    href: languageHref(summary.slug, { id: summary.senseId, label: summary.senseLabel }),
  };
}
