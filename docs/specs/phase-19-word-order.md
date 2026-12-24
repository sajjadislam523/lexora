# Phase 19 — Word Order: specification

Written: 24 December 2026 · Branch: `phase/19-word-order` · Release: `v0.19.0`

Practice gains one exercise: **Put the words in order**. The learner rebuilds a published example sentence from its shuffled words. No AI, no new content to write.

## 1. Which sentences

Word order is only fair when a sentence has **one** natural order, and most don't: "rose sharply in 2020" also works as "sharply rose in 2020", and "invest more money in public transport" as "invest public money in more transport". A program can't judge that, so nothing is inferred:

- an example makes this exercise only when its author says so, with `practice: { order: true }`;
- `pnpm content:check` refuses it on a sentence the exercise can't show: it must be 5–9 words separated by single spaces, end in `.`, `?` or `!`, contain no other punctuation than apostrophes and hyphens inside words, and be at most 80 characters (the longest answer the review log stores);
- the first word is given in its place, because it fixes most sentences and its capital would give it away.

Claude Code reads every published example that fits the form and marks those with one order, at most one for each meaning. The rule for marking: with the first word fixed, no other order of the same words is grammatical and says something a careful writer could mean. The marked sentences are listed in [phase-19-word-order-worksheet.md](phase-19-word-order-worksheet.md).

## 2. The exercise

- **Id and type:** `word_order:<example id>`, type `word_order`, last in the rotation. It is in neither drill.
- **Prompt:** the meaning as the cue, the first word, the other words shuffled, and the end punctuation. The shuffle depends only on the example and how often the card has come round, so it repeats exactly for the same card, differs next time, and is never the right order. The order the words are shown in plays no part in checking.
- **Answer:** the whole sentence as text, first word included. It is checked as typed answers are (case, apostrophes, spaces and end punctuation ignored).
  - The sentence's own order is right (`expected`).
  - Any other order of the same words is wrong (`unrecognised`), and is stored, so the same wrong order twice counts as a recurring mistake.
  - Anything that isn't exactly these words is not an answer (`invalid_answer`): nothing is recorded.
- **Feedback:** the learner's order struck through, then Lexora's sentence.

## 3. Screen and keyboard

The words are toggle buttons. Pressing one adds it to the end of the sentence; pressing it again, or pressing it in the sentence, takes it out. _Check_ is enabled when every word is placed; _Reset_ clears. Keys 1–8 press the words, Backspace takes out the last one, and Enter checks once all are placed. The sentence so far is announced. It works at 320px, and a placed word is marked by more than colour.

## 4. Data

Migration `0013`: the value `word_order` in `review_exercise_type`, and `examples.practice_order` (boolean, false by default). The importer writes it (`IMPORTER_VERSION` 7).

## 5. Release order

Migration, then content import, then the `owner-approved` label. `v0.18.0` ignores the new column, so both are safe before the deploy.

## 6. Not in this phase

Rewriting or transforming a sentence, several accepted orders, dragging words, new example sentences, and Task 1 maps (Phase 20).
