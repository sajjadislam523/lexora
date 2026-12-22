/**
 * A learner's self-assessment of a Speaking answer (P11.7b, SPEC S5): the criteria in Lexora's own
 * words, and checking the form. Each rating is the learner's own estimate; nothing here averages
 * them or calls them an official score. Pure and client-safe.
 */
import { SPEAKING_ATTEMPT_LIMITS, SPEAKING_RATING_RANGE } from "./schema/vocabulary";

export const SPEAKING_CRITERIA = [
  "fluencyRating",
  "vocabularyRating",
  "grammarRating",
  "pronunciationRating",
] as const;
export type SpeakingCriterion = (typeof SPEAKING_CRITERIA)[number];
export type SpeakingRatings = Record<SpeakingCriterion, number>;

export const SPEAKING_CRITERION_GUIDE: Record<
  SpeakingCriterion,
  { name: string; looksAt: string }
> = {
  fluencyRating: {
    name: "Fluency",
    looksAt: "Did you keep going without long pauses, and were your ideas easy to follow?",
  },
  vocabularyRating: {
    name: "Vocabulary",
    looksAt: "Did you find precise words, and get round the ones you didn’t know?",
  },
  grammarRating: {
    name: "Grammar",
    looksAt: "Did you use different kinds of sentences, mostly without mistakes?",
  },
  pronunciationRating: {
    name: "Pronunciation",
    looksAt: "Was every word clear, with natural stress and rhythm?",
  },
};

/** The bands a learner can choose, highest first: 9 to 1. */
export const SPEAKING_BANDS: readonly number[] = Array.from(
  { length: SPEAKING_RATING_RANGE[1] - SPEAKING_RATING_RANGE[0] + 1 },
  (_, index) => SPEAKING_RATING_RANGE[1] - index,
);

/** What the form holds: each select's value, "" for not rated, and the texts as typed. */
export type SpeakingChoices = {
  ratings: Record<SpeakingCriterion, string>;
  notes: string;
  transcript: string;
};

export const NO_SPEAKING_CHOICES: SpeakingChoices = {
  ratings: { fluencyRating: "", vocabularyRating: "", grammarRating: "", pronunciationRating: "" },
  notes: "",
  transcript: "",
};

/** The form filled with what an attempt holds. */
export function choicesOf(attempt: {
  ratings: SpeakingRatings | null;
  notes: string | null;
  transcript: string | null;
}): SpeakingChoices {
  const { ratings } = attempt;
  return {
    ratings: ratings
      ? {
          fluencyRating: String(ratings.fluencyRating),
          vocabularyRating: String(ratings.vocabularyRating),
          grammarRating: String(ratings.grammarRating),
          pronunciationRating: String(ratings.pronunciationRating),
        }
      : NO_SPEAKING_CHOICES.ratings,
    notes: attempt.notes ?? "",
    transcript: attempt.transcript ?? "",
  };
}

/**
 * What to send, or the criteria still without a rating, in form order. All four ratings or none:
 * once one is chosen, the rest are needed. The server trims the texts.
 */
export function checkSpeakingChoices(
  choices: SpeakingChoices,
):
  | { ok: true; body: { ratings: SpeakingRatings | null; notes: string; transcript: string } }
  | { ok: false; missing: SpeakingCriterion[]; notesTooLong: boolean; transcriptTooLong: boolean } {
  const missing = SPEAKING_CRITERIA.filter((criterion) => choices.ratings[criterion] === "");
  const none = missing.length === SPEAKING_CRITERIA.length;
  const notesTooLong = choices.notes.length > SPEAKING_ATTEMPT_LIMITS.notesChars;
  const transcriptTooLong = choices.transcript.length > SPEAKING_ATTEMPT_LIMITS.transcriptChars;
  if ((missing.length > 0 && !none) || notesTooLong || transcriptTooLong) {
    return { ok: false, missing: none ? [] : missing, notesTooLong, transcriptTooLong };
  }
  const rating = (criterion: SpeakingCriterion) => Number(choices.ratings[criterion]);
  return {
    ok: true,
    body: {
      ratings: none
        ? null
        : {
            fluencyRating: rating("fluencyRating"),
            vocabularyRating: rating("vocabularyRating"),
            grammarRating: rating("grammarRating"),
            pronunciationRating: rating("pronunciationRating"),
          },
      notes: choices.notes,
      transcript: choices.transcript,
    },
  };
}

/** The transcript with a phrase added at its end, or null when there is no room for it. */
export function addToTranscript(transcript: string, phrase: string) {
  const next = transcript.trimEnd() === "" ? phrase : `${transcript.trimEnd()} ${phrase}`;
  return next.length > SPEAKING_ATTEMPT_LIMITS.transcriptChars ? null : next;
}
