/**
 * A learner's self-assessment of a Writing attempt (P10.7b): checking the form, reading the server's
 * answer, and the list the attempt page shows. Each rating is the learner's own estimate on one
 * criterion; nothing here averages them or calls them an official score. Pure and client-safe.
 */
import { CRITERIA, type Criterion } from "./criteria";
import { ASSESSMENT_SCORE_RANGE, WRITING_ATTEMPT_LIMITS } from "./schema/vocabulary";

export type Ratings = Record<Criterion, number>;

/** One saved self-assessment as the page shows it: no user or attempt ID. */
export type SavedAssessment = {
  id: string;
  ratings: Ratings;
  notes: string | null;
  /** ISO 8601, so it crosses from the server to the browser unchanged. */
  createdAt: string;
};

/** What the form holds: each select's value, "" until one is chosen, and the notes as typed. */
export type AssessmentChoices = { ratings: Record<Criterion, string>; notes: string };

export const NO_CHOICES: AssessmentChoices = {
  ratings: {
    taskAchievementResponse: "",
    coherenceCohesion: "",
    lexicalResource: "",
    grammarAccuracy: "",
  },
  notes: "",
};

/** The bands a learner can choose, highest first: 9 to 1. */
export const BAND_CHOICES: readonly number[] = Array.from(
  { length: ASSESSMENT_SCORE_RANGE[1] - ASSESSMENT_SCORE_RANGE[0] + 1 },
  (_, index) => ASSESSMENT_SCORE_RANGE[1] - index,
);

export const NOTES_MAX_CHARS = WRITING_ATTEMPT_LIMITS.notesChars;

const isBand = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= ASSESSMENT_SCORE_RANGE[0] &&
  value <= ASSESSMENT_SCORE_RANGE[1];

/**
 * The request body, or the criteria still without a rating, in form order. Notes are sent as typed:
 * the server trims them and stores blank notes as null.
 */
export function checkChoices(
  choices: AssessmentChoices,
):
  | { ok: true; body: Ratings & { notes: string } }
  | { ok: false; missing: Criterion[]; notesTooLong: boolean } {
  const missing = CRITERIA.filter(
    (criterion) => !isBand(Number(choices.ratings[criterion] || NaN)),
  );
  const notesTooLong = choices.notes.length > NOTES_MAX_CHARS;
  if (missing.length > 0 || notesTooLong) return { ok: false, missing, notesTooLong };
  const ratings = Object.fromEntries(
    CRITERIA.map((criterion) => [criterion, Number(choices.ratings[criterion])]),
  ) as Ratings;
  return { ok: true, body: { ...ratings, notes: choices.notes } };
}

/**
 * The saved assessment in the server's 201 answer, or null when the body isn't one: then it isn't
 * our answer (a Wi-Fi sign-in page, for example).
 */
export function readSavedAssessment(body: unknown): SavedAssessment | null {
  if (typeof body !== "object" || body === null) return null;
  const fields = body as Record<string, unknown>;
  if (typeof fields.id !== "string" || fields.id === "") return null;
  if (!CRITERIA.every((criterion) => isBand(fields[criterion]))) return null;
  if (fields.notes !== null && typeof fields.notes !== "string") return null;
  if (typeof fields.createdAt !== "string" || Number.isNaN(Date.parse(fields.createdAt))) {
    return null;
  }
  return {
    id: fields.id,
    ratings: Object.fromEntries(
      CRITERIA.map((criterion) => [criterion, fields[criterion]]),
    ) as Ratings,
    notes: fields.notes,
    createdAt: new Date(fields.createdAt).toISOString(),
  };
}

/**
 * The list to show, newest first: the page's, with any saved since it was read. A refreshed page
 * brings the same ones back, so each shows once.
 */
export function mergeAssessments(
  fromPage: readonly SavedAssessment[],
  added: readonly SavedAssessment[],
): SavedAssessment[] {
  const byId = new Map<string, SavedAssessment>();
  for (const assessment of [...added, ...fromPage]) {
    if (!byId.has(assessment.id)) byId.set(assessment.id, assessment);
  }
  return [...byId.values()].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || (a.id < b.id ? 1 : -1),
  );
}
