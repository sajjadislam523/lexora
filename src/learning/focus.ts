import {
  exerciseFor,
  generateExercises,
  inFocus,
  ROTATION,
  type Exercise,
  type PracticeFocus,
  type PracticeMaterial,
} from "./exercises";

/**
 * Mistake-focused practice (Phase 7.5, decision #96): which exercise a due card asks when its
 * sense has an unresolved recurring mistake (specification §16). Pure and deterministic.
 *
 * Focus changes only which exercise a card that practice selection already chose shows, and the
 * reason it gives. It never selects a sense, reorders a session or makes anything due: selection
 * (./selection.ts) and the scheduler (./scheduler.ts) don't read it.
 */

/** A recurring mistake as focus reads it: what was repeated, and where it was last made. */
export type FocusEvidence = {
  senseId: string;
  /** The authored mistake the answers matched; null for a repeated unrecognised typed answer. */
  mistakeId: string | null;
  /** The exercise the latest occurrence was answered in. */
  lastExerciseId: string;
  /** The card the latest occurrence was recorded on: a removed save's card is never current. */
  lastCardId: string;
};

/** The card the exercise is for: its ID (null before its first answer creates it) and answers. */
export type FocusCard = { cardId: string | null; reviews: number };

/**
 * The exercise that re-asks one of the sense's unresolved recurring mistakes, or null.
 *
 * `recurring` comes most recent first, as `recurringMistakes` returns it (latest occurrence,
 * then response). The first mistake that qualifies is asked:
 *
 * 1. only a mistake last made on this card qualifies, so a sense saved again is never focused
 *    on mistakes from before (its reviews start over) until the learner makes one again;
 * 2. it is asked in the exercise its latest occurrence was answered in, if the sense's content
 *    still generates that exercise;
 * 3. otherwise, for an authored mistake, in its own correction (Phase 15 §7), else in its own
 *    "Which is correct?" (a correction is skipped when a version is over 80 characters, or the
 *    two read the same once normalised);
 * 4. otherwise the next mistake is tried; with none left, null (the card keeps its rotation).
 *
 * Every exercise comes from this sense's own material: nothing is invented or borrowed. In a
 * drill (`focus`, Phase 15 §3) only the drill's exercises can be asked, so a mistake whose
 * exercises are all outside it waits for the default session.
 */
export function mistakeFocus(
  material: PracticeMaterial,
  card: FocusCard,
  recurring: readonly FocusEvidence[],
  focus?: PracticeFocus,
): Exercise | null {
  if (card.cardId === null) return null;
  const mine = recurring.filter(
    (mistake) => mistake.senseId === material.senseId && mistake.lastCardId === card.cardId,
  );
  if (mine.length === 0) return null;
  const exercises = generateExercises(
    material,
    card.reviews,
    ROTATION,
    focus ? inFocus(material, focus) : undefined,
  );
  const byId = (id: string) => exercises.find((exercise) => exercise.prompt.id === id);
  for (const mistake of mine) {
    const exercise =
      byId(mistake.lastExerciseId) ??
      (mistake.mistakeId === null
        ? undefined
        : (byId(`correction:${mistake.mistakeId}`) ?? byId(`mistake:${mistake.mistakeId}`)));
    if (exercise) return exercise;
  }
  return null;
}

/**
 * The exercise a card asks next: a recurring mistake's (`mistakeFocus`), else the rotation's
 * (`exerciseFor`), each within a drill's exercises when there is a `focus`. Null when the content
 * supports none. The review session and the answer endpoint both call this, with the same focus,
 * so an answer is checked against the exercise that was shown.
 */
export function cardExercise(
  material: PracticeMaterial,
  card: FocusCard,
  recurring: readonly FocusEvidence[],
  focus?: PracticeFocus,
): { exercise: Exercise; focused: boolean } | null {
  const focused = mistakeFocus(material, card, recurring, focus);
  if (focused) return { exercise: focused, focused: true };
  const exercise = exerciseFor(material, card.reviews, focus);
  return exercise ? { exercise, focused: false } : null;
}
