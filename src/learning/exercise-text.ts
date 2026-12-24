/**
 * What each exercise type is called and says (Phase 15 §5): the review session and the design
 * playground read the same words from here. Pure and client-safe.
 */
import type { ExerciseType } from "./exercises";

/** The card heading, and the mode in "Review 2 of 5 · mode". */
export const EXERCISE_HEADING: Record<ExerciseType, string> = {
  term: "Complete the sentence",
  preposition: "Type the preposition",
  mistake: "Which is correct?",
  correction: "Correct the sentence",
  term_choice: "Choose the word",
  preposition_choice: "Choose the preposition",
  register: "Which is more formal?",
  word_order: "Put the words in order",
};

/** How each type is answered: by choosing an option, typing, or ordering words. */
export type AnswerMode = "choice" | "word" | "sentence" | "order";

export const ANSWER_MODE: Record<ExerciseType, AnswerMode> = {
  term: "word",
  preposition: "word",
  mistake: "choice",
  correction: "sentence",
  term_choice: "choice",
  preposition_choice: "choice",
  register: "choice",
  word_order: "order",
};

/** The keyboard hint under the card (hidden below `sm`); `options` counts options or words. */
export function exerciseHint(type: ExerciseType, options = 2): string {
  switch (ANSWER_MODE[type]) {
    case "choice":
      return `Press 1–${options} to choose · Enter to continue`;
    case "sentence":
      return "Edit the sentence · Enter to check, then to continue";
    case "word":
      return "Type your answer · Enter to check, then to continue";
    case "order":
      return `Press 1–${options} to place a word, Backspace to take one out · Enter to check, then to continue`;
  }
}

/** The server refused the answer as not an answer to this exercise (a 400 `invalid_answer`). */
export function invalidAnswerText(type: ExerciseType): string {
  switch (ANSWER_MODE[type]) {
    case "choice":
      return type === "mistake" ? "Choose one of the two." : "Choose one of the options.";
    case "sentence":
      return "Type the sentence to check it.";
    case "word":
      return "Type a word to check it.";
    case "order":
      return "Place every word to check the order.";
  }
}

/** How a wrong answer's feedback introduces the right one. */
export function expectedLead(type: ExerciseType): string {
  switch (type) {
    case "mistake":
      return "The correct version: ";
    case "correction":
      return "The correction: ";
    case "register":
      return "The more formal one: ";
    case "word_order":
      return "Lexora’s order: ";
    default:
      return "Lexora was looking for ";
  }
}
