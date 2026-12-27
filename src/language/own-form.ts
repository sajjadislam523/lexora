import { normaliseTerm } from "./normalise";
import type { FormMatch } from "./search/repository";

/**
 * Whether a form is the item's own word. Items also list related words so that search finds them
 * ("unlikely" under "likely"), and those can mean the opposite: they are never counted or answered
 * as the same word.
 */
export const isOwnForm = ({
  form,
  formType,
  headword,
}: Pick<FormMatch, "form" | "formType" | "headword">) =>
  formType !== "lemma" || form === normaliseTerm(headword);
