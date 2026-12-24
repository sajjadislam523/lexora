import "server-only";

import { z } from "zod";

import { evaluateAnswer } from "@/learning/answers";
import {
  ANSWER_MAX_CHARS,
  EXERCISE_TYPES,
  exerciseFor,
  generateExercises,
  PRACTICE_FOCI,
  type Exercise,
  type ExercisePrompt,
  type PracticeFocus,
  type PracticeMaterial,
} from "@/learning/exercises";
import { cardExercise, type FocusCard } from "@/learning/focus";
import { isDue, schedule, type Outcome } from "@/learning/scheduler";
import type { PracticeReason } from "@/learning/selection";
import { nextReview, type NextReview } from "@/learning/status";
import { languageHref } from "@/language/links";
import { db } from "@/server/db/client";
import { senseIdSchema } from "@/server/http/responses";
import { describeEvidence, sameResponse, type MistakeEvidence } from "@/server/learning/evidence";
import {
  PRACTICE_POOL_LIMIT,
  selectPracticeCandidates,
  type PracticeCandidate,
} from "@/server/learning/selection";
import {
  countWithExercises,
  loadPracticeMaterial,
  loadSenseNotes,
} from "@/server/repositories/language/practice";
import {
  EVIDENCE_THRESHOLD,
  EVIDENCE_WINDOW_MS,
  ensureCard,
  findAnswer,
  insertAnswer,
  lockCard,
  recurringMistakes,
  reviewQueue,
  updateCard,
  type AnswerRow,
  type QueueEntry,
  type RecurringMistake,
} from "@/server/repositories/review-cards";
import { countSavedSenses } from "@/server/repositories/saved-senses";

/**
 * Recording one review answer (specification §15, steps 4.2–4.7): the persistence primitive the
 * Step 5 review endpoint calls once it has authenticated the learner, rate-limited the request,
 * validated the input and evaluated the answer against the exercise. Everything here happens in
 * one transaction, with the learner's card locked:
 *
 * 1. the sense must be saved by this learner (else `not_saved`); a save without a card (made
 *    before Phase 5) gets its card now: box 0, due since it was saved;
 * 2. a retired sense or item can't be answered (`retired`);
 * 3. once-only: the answer must be for review number `expectedReviews + 1`. A retry of an answer
 *    already recorded with that number and exercise returns the stored answer (`duplicate`) and
 *    changes nothing; anything else for an already-used number is `stale`;
 * 4. the card must be due (`not_due`);
 * 5. a pending submission is evaluated now, with the locked card, against the exercise that card
 *    asks for `expectedReviews` (`exercise_changed` when that isn't the exercise answered,
 *    `invalid_answer` when the answer isn't one at all — nothing is recorded for either);
 * 6. the scheduler computes the next state at `now`; the card is updated and the answer logged.
 *
 * `unique (card_id, review_number)` backs the row lock: an answer can never be logged twice.
 */

export type AnswerSubmission = {
  /** The card's `reviews` when the exercise was shown: the answer becomes number + 1. */
  expectedReviews: number;
  exerciseId: string;
  exerciseType: AnswerRow["exerciseType"];
  outcome: Outcome;
  answerMatch: AnswerRow["answerMatch"];
  /** The learner's normalised typed answer; null for a choice. */
  answer: string | null;
  expected: string;
  mistakeId: string | null;
};

/** What evaluating an answer adds to the review number and exercise it was given for. */
export type Evaluation = Omit<AnswerSubmission, "expectedReviews" | "exerciseId">;

/**
 * An answer not yet checked: `evaluate` runs inside the transaction, once the card is due, with
 * the locked card (which exercise it asks can depend on the card: `cardExercise`).
 */
export type PendingSubmission = {
  expectedReviews: number;
  exerciseId: string;
  evaluate: (card: {
    cardId: string;
    reviews: number;
  }) => Evaluation | "exercise_changed" | "invalid_answer";
};

export type RecordedAnswer = Pick<
  AnswerRow,
  | "reviewNumber"
  | "exerciseId"
  | "exerciseType"
  | "outcome"
  | "answerMatch"
  | "answer"
  | "expected"
  | "mistakeId"
  | "boxBefore"
  | "boxAfter"
  | "dueAfter"
  | "reviewedAt"
>;

export type RecordAnswerResult =
  | { status: "recorded" | "duplicate"; answer: RecordedAnswer }
  | {
      status: "not_saved" | "retired" | "stale" | "not_due" | "exercise_changed" | "invalid_answer";
    };

function recorded(row: AnswerRow): RecordedAnswer {
  return {
    reviewNumber: row.reviewNumber,
    exerciseId: row.exerciseId,
    exerciseType: row.exerciseType,
    outcome: row.outcome,
    answerMatch: row.answerMatch,
    answer: row.answer,
    expected: row.expected,
    mistakeId: row.mistakeId,
    boxBefore: row.boxBefore,
    boxAfter: row.boxAfter,
    dueAfter: row.dueAfter,
    reviewedAt: row.reviewedAt,
  };
}

export async function recordAnswer(
  userId: string,
  senseId: string,
  submission: AnswerSubmission | PendingSubmission,
  now: Date,
): Promise<RecordAnswerResult> {
  return db.transaction(async (tx) => {
    await ensureCard(tx, userId, senseId);
    const locked = await lockCard(tx, userId, senseId);
    if (!locked) return { status: "not_saved" };
    if (locked.retired) return { status: "retired" };

    const reviewNumber = submission.expectedReviews + 1;
    if (locked.card.reviews !== submission.expectedReviews) {
      const existing = await findAnswer(tx, locked.cardId, reviewNumber);
      return existing && existing.exerciseId === submission.exerciseId
        ? { status: "duplicate", answer: recorded(existing) }
        : { status: "stale" };
    }
    if (!isDue(locked.card, now)) return { status: "not_due" };

    const evaluation =
      "evaluate" in submission
        ? submission.evaluate({ cardId: locked.cardId, reviews: locked.card.reviews })
        : submission;
    if (typeof evaluation === "string") return { status: evaluation };
    const next = schedule(locked.card, evaluation.outcome, now);
    await updateCard(tx, locked.cardId, next);
    const row = await insertAnswer(tx, {
      userId,
      cardId: locked.cardId,
      senseId,
      reviewNumber,
      exerciseId: submission.exerciseId,
      exerciseType: evaluation.exerciseType,
      outcome: evaluation.outcome,
      answerMatch: evaluation.answerMatch,
      answer: evaluation.answer,
      expected: evaluation.expected,
      mistakeId: evaluation.mistakeId,
      boxBefore: locked.card.box,
      boxAfter: next.box,
      dueAfter: next.dueAt,
      reviewedAt: now,
    });
    return { status: "recorded", answer: recorded(row) };
  });
}

// ── The review session (specification §14, §15) ──────────────────────────────────────────────

/** Exercises in one session: two or three minutes. */
export const REVIEW_SESSION_SIZE = 5;
/** Rows read for a session: spare ones cover senses that turn out to have no exercise. */
const QUEUE_LIMIT = 10;

/**
 * A prompt as the browser gets it. Every type but "which is correct?" leaves out the headword: in
 * a typed or choose-the-word exercise it would be the answer, and a correction, "which is more
 * formal?" or a sentence to put in order doesn't need it. A "which is correct?" shows it, since both options contain it. Choice
 * options are `{ id, text }` only: nothing marks the right one.
 */
export type ReviewPrompt = Omit<ExercisePrompt, "term"> & { term?: string };

/** One exercise of a session, as the browser gets it: the prompt only, never the key. */
export type ReviewItem = {
  senseId: string;
  /** The card's answers so far: the answer is recorded as review number + 1. */
  expectedReviews: number;
  prompt: ReviewPrompt;
  /** Why practice selection chose it (Phase 7.3): "Missed the last 2 times." */
  reason: PracticeReason;
};

export function browserPrompt({ term, ...prompt }: ExercisePrompt): ReviewPrompt {
  return prompt.type === "mistake" ? { ...prompt, term } : prompt;
}

export type ReviewSession =
  | {
      kind: "session";
      items: ReviewItem[];
      /** More is due than one session holds. */ more: boolean;
    }
  | { kind: "empty" }
  | { kind: "caught_up"; nextReview: NextReview | null };

/**
 * A planned session item: the selected candidate with the exercise its card asks next. Its
 * `reason` is selection's, or `recurring_mistake` when the exercise re-asks a recurring mistake
 * (Phase 7.5); its `tier` and place in the session are always selection's.
 */
export type SessionPlanItem = PracticeCandidate & { exercise: Exercise };

/**
 * The next review session as the server plans it (Phase 7.4, decision #94): the one plan that
 * both Practice and Home read, so Home describes exactly the session Practice opens.
 *
 * - `session`: up to five items in practice-selection order, each with its exercise and reason.
 *   `more` when the candidates considered hold more than one session.
 * - `available` (only when asked for): how many due senses Practice can offer at all — due, in
 *   the selection pool and with an exercise. `atLeast` when the pool was full, so the backlog may
 *   be larger than the pool.
 * - `empty`: nothing saved. `caught_up`: nothing Practice can offer now, and the next review.
 */
export type SessionPlan =
  | {
      kind: "session";
      items: SessionPlanItem[];
      more: boolean;
      available: { count: number; atLeast: boolean } | null;
    }
  | { kind: "empty" }
  | { kind: "caught_up"; nextReview: NextReview | null };

/**
 * The queue's entries that have an exercise (of the drill's `focus`, if any), each with the
 * exercise for its next review.
 */
async function withExercises<T extends { entry: QueueEntry }>(queue: T[], focus?: PracticeFocus) {
  const materials = new Map(
    (
      await loadPracticeMaterial(
        db,
        queue.map(({ entry }) => entry.senseId),
      )
    ).map((material) => [material.senseId, material]),
  );
  return queue.flatMap((candidate) => {
    const material = materials.get(candidate.entry.senseId);
    const exercise = material ? exerciseFor(material, candidate.entry.card.reviews, focus) : null;
    return exercise ? [{ ...candidate, exercise }] : [];
  });
}

const focusCard = (entry: QueueEntry): FocusCard => ({
  cardId: entry.cardId,
  reviews: entry.card.reviews,
});

/**
 * Whether a candidate can have a recurring mistake to re-ask, from what selection has already
 * read: an answer on this card, at least two wrong answers on the sense, the latest answer inside
 * the evidence window. Every focused card passes, so the evidence is read only for these.
 */
function mayRecur({ entry, state }: PracticeCandidate, now: Date) {
  const latest = state.evidence.lastPractisedAt;
  return (
    entry.cardId !== null &&
    entry.card.reviews > 0 &&
    state.evidence.incorrect >= EVIDENCE_THRESHOLD &&
    latest !== null &&
    latest.getTime() > now.getTime() - EVIDENCE_WINDOW_MS
  );
}

/**
 * The selected candidates that have an exercise, in selection's order, each with the exercise
 * its card asks next (`cardExercise`): a due card whose sense has an unresolved recurring mistake
 * re-asks it, with that reason (Phase 7.5, decision #96); any other keeps its rotation and
 * selection's reason. The learner's recurring mistakes are read only for candidates that can
 * have one, alongside the practice material: no further round trip. `known` is a read of them
 * over all senses at the same `now` that the caller has already started (Home's own): the same
 * query, so the same result for these senses, and no statement of the plan's.
 */
async function planItems(
  userId: string,
  candidates: PracticeCandidate[],
  now: Date,
  known?: Promise<readonly RecurringMistake[]>,
  focus?: PracticeFocus,
): Promise<SessionPlanItem[]> {
  const [materials, recurring] = await Promise.all([
    loadPracticeMaterial(
      db,
      candidates.map(({ entry }) => entry.senseId),
    ),
    known ??
      recurringMistakes(
        db,
        userId,
        candidates.filter((candidate) => mayRecur(candidate, now)).map((c) => c.entry.senseId),
        now,
      ),
  ]);
  const material = new Map(materials.map((m) => [m.senseId, m]));
  return candidates.flatMap((candidate) => {
    const senseMaterial = material.get(candidate.entry.senseId);
    const next = senseMaterial
      ? cardExercise(senseMaterial, focusCard(candidate.entry), recurring, focus)
      : null;
    if (!next) return [];
    const reason: PracticeReason = next.focused ? { code: "recurring_mistake" } : candidate.reason;
    return [{ ...candidate, reason, exercise: next.exercise }];
  });
}

/**
 * The learner's next session at `now` (§14): up to five due senses that have an exercise, in
 * practice-selection order (Phase 7.3: missed, then other due, then new; ties in review order),
 * each with the exercise its card asks next and why: a recurring mistake re-asked (Phase 7.5),
 * else why it was chosen. Which senses, and their order, are selection's alone. When nothing can
 * be offered, whether anything is saved at all, and when the next review comes. Reads only.
 *
 * The session is always taken from the first `QUEUE_LIMIT` candidates in selection order, so
 * asking for `countAvailable` (Home) considers more candidates without changing the session: it
 * only adds how many in the pool have an exercise, from the flag the importer stores, which the
 * due queue reads with each sense (`countWithExercises`: no further statement).
 *
 * `recurring` (Home): this learner's recurring mistakes over all senses at this `now`
 * (`recurringMistakes(db, userId, null, now)`), already being read; the plan re-asks from it
 * instead of reading the session's own.
 *
 * `focus` (a drill, Phase 15 §3): the same due senses in the same order, keeping those with an
 * exercise of that focus, each asking its next one. Many due senses have none, so a drill looks
 * through the whole selection pool rather than the first `QUEUE_LIMIT`; the next review, when
 * nothing is due, is the next of a sense with such an exercise.
 */
export async function loadSessionPlan(
  userId: string,
  now: Date,
  options: {
    countAvailable?: boolean;
    recurring?: Promise<readonly RecurringMistake[]>;
    focus?: PracticeFocus;
  } = {},
): Promise<SessionPlan> {
  const { focus } = options;
  const considered = options.countAvailable || focus ? PRACTICE_POOL_LIMIT : QUEUE_LIMIT;
  const ranked = await selectPracticeCandidates(userId, now, considered);
  const [offerable, available] = await Promise.all([
    planItems(userId, focus ? ranked : ranked.slice(0, QUEUE_LIMIT), now, options.recurring, focus),
    options.countAvailable
      ? countWithExercises(
          db,
          ranked.map((candidate) => candidate.entry),
        )
      : null,
  ]);
  if (offerable.length > 0) {
    return {
      kind: "session",
      items: offerable.slice(0, REVIEW_SESSION_SIZE),
      more: offerable.length > REVIEW_SESSION_SIZE,
      available:
        available === null
          ? null
          : { count: available, atLeast: ranked.length === PRACTICE_POOL_LIMIT },
    };
  }
  if ((await countSavedSenses(userId)) === 0) return { kind: "empty" };
  const upcomingLimit = focus ? PRACTICE_POOL_LIMIT : QUEUE_LIMIT;
  const [upcoming] = await withExercises(
    (await reviewQueue(userId, now, { when: "upcoming", limit: upcomingLimit })).map((entry) => ({
      entry,
    })),
    focus,
  );
  return { kind: "caught_up", nextReview: upcoming ? nextReview(upcoming.entry.card, now) : null };
}

/**
 * The learner's review session at `now`, as the browser gets it: the session plan's items with
 * their prompts and reasons, never an answer key.
 */
export async function loadReviewSession(
  userId: string,
  now: Date,
  focus?: PracticeFocus,
): Promise<ReviewSession> {
  const plan = await loadSessionPlan(userId, now, { focus });
  if (plan.kind !== "session") return plan;
  return {
    kind: "session",
    items: plan.items.map(({ entry, exercise, reason }) => ({
      senseId: entry.senseId,
      expectedReviews: entry.card.reviews,
      prompt: browserPrompt(exercise.prompt),
      reason,
    })),
    more: plan.more,
  };
}

/** What the learner sees after answering: from the server's record and authored content only. */
export type ReviewFeedback = {
  /** The answer had already been recorded: this is the stored result, not a new one. */
  duplicate: boolean;
  outcome: Outcome;
  match: AnswerRow["answerMatch"];
  /** The answer as the sentence has it, or the correct version of a "which is correct?". */
  expected: string;
  /** Other answers the content accepts in this blank. */
  accepted: string[];
  /**
   * The matched mistake's explanation, the pattern's note, the sense's best-when, or a register
   * relation's note. A correction's wrong version is the prompt's `text`; `expected` is its fix.
   */
  explanation: string | null;
  /** A preposition exercise's pattern (typed or chosen), in full. */
  pattern: string | null;
  term: string;
  senseLabel: string | null;
  /** The language page, at this meaning. */
  href: string | null;
  nextReview: NextReview;
  /** Set when this wrong answer makes a recurring mistake (§16): the same one twice in 30 days. */
  evidence: MistakeEvidence | null;
};

/** An exercise id: a type's prefix, then its source's id. */
const EXERCISE_ID = new RegExp(`^(${EXERCISE_TYPES.join("|")}):[a-z0-9.:-]{1,160}$`);

/**
 * The body of `POST /api/review/answers` (§20): the sense, the exercise and the review number it
 * was shown at, and the answer. Strict: any other key — a user id, a verdict, a box — is refused.
 */
export const answerRequestSchema = z
  .object({
    senseId: senseIdSchema,
    exerciseId: z.string().regex(EXERCISE_ID),
    expectedReviews: z.number().int().min(0).max(100_000),
    // Typed text (a word or a corrected sentence), or an option id (`a`–`d`) for a choice; the
    // exercise decides which it must be.
    answer: z.string().trim().min(1).max(ANSWER_MAX_CHARS),
    // The drill the exercise was shown in (Phase 15 §3), so the server regenerates the same one.
    focus: z.enum(PRACTICE_FOCI).optional(),
  })
  .strict();

export type AnswerInput = z.infer<typeof answerRequestSchema>;

export type ReviewAnswerResult =
  | { status: "recorded" | "duplicate"; feedback: ReviewFeedback }
  | { status: Exclude<RecordAnswerResult["status"], "recorded" | "duplicate"> };

type AnsweredAs = Pick<
  RecordedAnswer,
  "reviewNumber" | "exerciseId" | "exerciseType" | "outcome" | "mistakeId"
>;

function explanationFor(
  exercise: Exercise | null,
  mistakes: { id: string; explanation: string }[],
  answer: AnsweredAs,
  bestWhen: string | null,
) {
  const mistake = answer.mistakeId
    ? mistakes.find((m) => m.id === answer.mistakeId)?.explanation
    : undefined;
  switch (answer.exerciseType) {
    // The mistake's own explanation, right or wrong.
    case "mistake":
    case "correction":
      return exercise?.explanation ?? mistake ?? null;
    // The relation's note, right or wrong.
    case "register":
      return exercise?.explanation ?? null;
    // The matched mistake's explanation, else the pattern's note.
    case "preposition":
    case "preposition_choice":
      return mistake ?? exercise?.explanation ?? null;
    // Nothing when right; the matched mistake's explanation, else the sense's best-when.
    case "term":
    case "term_choice":
      return answer.outcome === "correct" ? null : (mistake ?? bestWhen);
    // The two orders say it: no authored text is about word order.
    case "word_order":
      return null;
  }
}

/**
 * What the feedback adds from authored content: the other answers the blank accepts, the
 * explanation, and a preposition exercise's full pattern. The exercise is found by id among every
 * type the content supports, not only the rotation's: ids are unique across types, and none of
 * this depends on the option order. Content changed since the answer (a retry): none of it.
 */
export function answerDetails(
  material: PracticeMaterial | undefined,
  answer: AnsweredAs,
  bestWhen: string | null,
): Pick<ReviewFeedback, "accepted" | "explanation" | "pattern"> {
  const shown = material
    ? (generateExercises(material, answer.reviewNumber - 1, EXERCISE_TYPES).find(
        (e) => e.prompt.id === answer.exerciseId,
      ) ?? null)
    : null;
  const prepositional =
    answer.exerciseType === "preposition" || answer.exerciseType === "preposition_choice";
  const pattern =
    prepositional && material && shown
      ? (material.patterns.find(
          (p) => p.id === material.examples.find((e) => e.id === shown.source)?.patternId,
        )?.pattern ?? null)
      : null;
  return {
    accepted: shown?.key.kind === "typed" ? shown.key.accepted : [],
    explanation: explanationFor(shown, material?.mistakes ?? [], answer, bestWhen),
    pattern,
  };
}

/**
 * Answers one review (§15): the exercise is regenerated on the server, as the session chose it —
 * from authored content, the locked card and the learner's recurring mistakes on the sense at
 * `now` (`cardExercise`, Phase 7.5) — and the answer is checked against its key and recorded
 * once, in one transaction with the card locked. Nothing the client sends decides the exercise:
 * an answer to any other one (a mistake since resolved or aged out included) is
 * `exercise_changed`. The feedback comes from the recorded answer, so a retry gets the same
 * result.
 */
export async function answerReview(
  userId: string,
  input: AnswerInput,
  now: Date,
): Promise<ReviewAnswerResult> {
  const [[material], [notes], recurring] = await Promise.all([
    loadPracticeMaterial(db, [input.senseId]),
    loadSenseNotes(db, [input.senseId]),
    recurringMistakes(db, userId, [input.senseId], now),
  ]);

  const result = await recordAnswer(
    userId,
    input.senseId,
    {
      expectedReviews: input.expectedReviews,
      exerciseId: input.exerciseId,
      evaluate: (card) => {
        const exercise = material
          ? cardExercise(material, card, recurring, input.focus)?.exercise
          : null;
        if (!exercise || exercise.prompt.id !== input.exerciseId) return "exercise_changed";
        const checked = evaluateAnswer(exercise.key, input.answer);
        if (!checked.valid) return "invalid_answer";
        return {
          exerciseType: exercise.prompt.type,
          outcome: checked.outcome,
          answerMatch: checked.match,
          answer: checked.answer,
          expected: exercise.key.expected,
          mistakeId: checked.mistakeId,
        };
      },
    },
    now,
  );
  if (!("answer" in result)) return result;

  const { answer } = result;
  // Evidence as of the answer itself, so a retry gets the same feedback as the first request.
  const evidence =
    answer.outcome === "incorrect"
      ? ((await recurringMistakes(db, userId, [input.senseId], answer.reviewedAt))
          .filter((recurring) => sameResponse(recurring, answer))
          .map((recurring) => describeEvidence(recurring, material))[0] ?? null)
      : null;
  return {
    status: result.status,
    feedback: {
      duplicate: result.status === "duplicate",
      outcome: answer.outcome,
      match: answer.answerMatch,
      expected: answer.expected,
      ...answerDetails(material, answer, notes?.bestWhen ?? null),
      term: material?.term ?? "",
      senseLabel: notes?.label ?? null,
      href: notes
        ? languageHref(notes.slug, { id: input.senseId, label: notes.label ?? undefined })
        : null,
      nextReview: nextReview({ dueAt: answer.dueAfter }, now),
      evidence,
    },
  };
}
