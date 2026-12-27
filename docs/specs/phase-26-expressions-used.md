# Phase 26 — Expressions You Used: specification

Written: 27 December 2026 · Branch: `phase/26-expressions-used` · Release: `v0.26.0`

A Speaking question suggests useful expressions and says "Choose two or three to try in your answer". Until now nothing told the learner whether they did. After they save an answer with a transcript, its page lists the ones they used. Phase 23 left this out. No AI, no migration, no content import and nothing new stored.

## 1. Where

On a saved attempt's page, after the transcript check and before the comparison with earlier answers. Only when the attempt has a transcript.

## 2. What it shows

For each of the question's useful expressions in the saved transcript, in the order they were first said:

- the expression, linked to its language page in a new tab, and its meaning;
- how often it was said;
- the learner's own words around the first place, with the expression marked.

When there are none, one line says that an answer can be good without them. Saving a changed transcript updates the list.

## 3. What counts

- The expressions are those the question's page offers today, for its topic and part. After a content import the list can change, for older answers too.
- Whole words are compared. An expression's inflections and spellings count ("commuted" for "commute"); related words listed only for search don't ("unlikely" under "likely").
- Some near variants are missed, because the content lists them as separate words: "whilst" for "while", "compared to" for "compared with". The transcript check counts "whilst" as a linking word, so the two can differ.
- "Because of the rain" isn't "because". The writing and transcript checks made this mistake too, and are fixed with it.
- Punctuation inside an expression means it isn't one. Missing punctuation doesn't matter, because browsers rarely write any.
- **It can't tell meanings apart.** "What is more important" contains "what is more". The page says that Lexora matches the words only and shows the place, so the learner can judge.

## 4. No verdict

There is no score, no "3 of 20" and no list of what was missed: using more expressions doesn't make a better answer.

## 5. Privacy and failures

- The transcript is read from the learner's own attempt, on the server. Nothing is stored or logged.
- If the expressions can't be read, a note says so and the rest of the page works.

## 6. Not in this phase

The same for Writing, checking before the answer is saved, counting expressions across answers, turning a used expression into a review, and guessing which meaning was meant.
