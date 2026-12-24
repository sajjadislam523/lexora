# Phase 19 — Word Order: specification

Written: 24 December 2026 · Branch: `phase/19-word-order` · Release: `v0.19.0`

Practice gains one exercise: **Put the words in order**. Part of a published example sentence is shuffled, and the learner puts it back. No AI, no new sentences to write.

## 1. Which words

Word order is only fair when the words have **one** natural order, and most sentences don't: "rose sharply in 2020" also works as "sharply rose in 2020", and "invest more money in public transport" as "invest public money in more transport". A program can't judge that, so nothing is inferred:

- an example makes this exercise only when its author names the words, with `practice: { order: … }`;
- they stand together in the sentence, and the rest of it is shown in place, which rules out most other orders;
- `pnpm content:check` refuses words the exercise can't show: 4–8 of them, found once in the sentence and after its first word, with only single spaces between them, and at most 80 characters (the longest answer the review log stores).

The rule for marking: no other order of the named words makes the whole sentence grammatical with a meaning a careful writer could intend. Claude Code read every published example and marked at most one for each meaning. A second reader then tried to break each one, more than once: of the 105 whole sentences first marked, 66 had another possible order, which is why only part of a sentence is shuffled. The 67 left are listed in [phase-19-word-order-worksheet.md](phase-19-word-order-worksheet.md).

## 2. The exercise

- **Id and type:** `word_order:<example id>`, type `word_order`, last in the rotation. It is in neither drill.
- **Prompt:** the meaning as the cue, the sentence before and after the words, and the words shuffled. The shuffle depends only on the example and how often the card has come round, so it repeats exactly for the same review, usually differs next time, and is never the right order. The order the words are shown in plays no part in checking.
- **Answer:** the words as text, normalised as typed answers are.
  - The sentence's own order is right (`expected`).
  - Any other order of the same words is wrong (`unrecognised`), and is stored, so the same wrong order twice counts as a recurring mistake.
  - Anything that isn't exactly these words is not an answer (`invalid_answer`): nothing is recorded.
- **Feedback:** the learner's order struck through, then Lexora's, and a line saying the order was checked only against the sentence Lexora has.

## 3. Screen and keyboard

The words are toggle buttons. Pressing one adds it after the last word placed; pressing it again, or pressing it in the sentence, takes it out. _Check_ is enabled when every word is placed; _Reset_ clears. Keys 1–8 press the words, Backspace takes out the last one, and Enter checks once all are placed, unless a button has focus, which it then presses. The sentence so far is announced. It works at 320px, and a placed word is marked by more than colour.

## 4. Data

Migration `0013`: the value `word_order` in `review_exercise_type`, and `examples.practice_order` (text, null when the example has none). The importer writes it (`IMPORTER_VERSION` 7).

## 5. Release order

Migration, then content import, then the `owner-approved` label. `v0.18.0` ignores the new column, so both are safe before the deploy.

## 6. Not in this phase

Rewriting or transforming a sentence, several accepted orders, dragging words, new example sentences, and Task 1 maps (Phase 20).
