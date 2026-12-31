import "server-only";

import { languageContent } from "@/language";
import { passageLanguage, type PassageLanguage } from "@/reading/passage-language";
import type { PassageExpression } from "@/reading/schema/content";

/**
 * A checked attempt's useful expressions, or null when the language couldn't be read, so the result
 * still shows without them. Callers have the expressions only from a checked attempt's result.
 */
export async function readPassageLanguage(
  paragraphs: readonly string[],
  expressions: readonly PassageExpression[],
): Promise<PassageLanguage[] | null> {
  if (expressions.length === 0) return [];
  try {
    const senses = await languageContent.getSenseSummaries(expressions.map(({ sense }) => sense));
    return passageLanguage(paragraphs, expressions, senses);
  } catch (error) {
    console.error("Passage language failed to load", error instanceof Error ? error.name : "error");
    return null;
  }
}
