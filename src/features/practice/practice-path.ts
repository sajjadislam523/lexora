import { z } from "zod";

import { PRACTICE_FOCI, type PracticeFocus } from "@/learning/exercises";

/**
 * Practice's URLs (Phase 15 §3): the default session at `/practice`, and a drill at
 * `/practice?focus=prepositions` or `?focus=collocations`.
 */

/** "All due · Prepositions · Collocations", in that order. */
export const PRACTICE_LINKS: readonly { focus: PracticeFocus | undefined; label: string }[] = [
  { focus: undefined, label: "All due" },
  { focus: "prepositions", label: "Prepositions" },
  { focus: "collocations", label: "Collocations" },
];

/** What a drill practises, for "No preposition practice is due right now". */
export const DRILL_NOUN: Record<PracticeFocus, string> = {
  prepositions: "preposition",
  collocations: "collocation",
};

export function practicePath(focus?: PracticeFocus) {
  return focus ? `/practice?focus=${focus}` : "/practice";
}

const focusSchema = z.enum(PRACTICE_FOCI);

/** `?focus=` as a drill; absent, repeated past the first, or anything else is the default session. */
export function practiceFocusOf(value: string | string[] | undefined): PracticeFocus | undefined {
  const parsed = focusSchema.safeParse(Array.isArray(value) ? value[0] : value);
  return parsed.success ? parsed.data : undefined;
}
