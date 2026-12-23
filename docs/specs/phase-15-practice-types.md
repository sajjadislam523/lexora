# Phase 15 — Practice Types

Written: 23 December 2026 · Status: approved scope (the owner's decisions of 23 December 2026, `.devloop/DECISIONS.md` P15.0) · Steps: `.devloop/ROADMAP.md` → Phase 15

Phase 5 built review with three exercise types, all generated from authored content: complete the sentence (`term`, typed), type the preposition (`preposition`, typed) and which is correct? (`mistake`, two options) ([Phase 5 spec §11–13](phase-5-retrieval-loop.md)). Phase 15 adds four more types and two drills. The rules of Phase 5 still hold:

- **Authored, not inferred.** Every answer, option and explanation comes from published content. No synonyms, similarity, fuzzy matching, randomness or models. When the content doesn't establish an exercise and its answer, the exercise isn't generated.
- **One card per saved meaning.** Every exercise is asked on the existing review card and recorded in `review_log`, so it moves the Leitner schedule (§14) and feeds mistake evidence (Phase 7) exactly as the Phase 5 types do.
- **Nothing before it's due** (§14, decision #93), and focus never selects which cards are due (decision #96).

## 1. Coverage audit (P15.1a)

Counted on 23 December 2026 from the published content (420 items, 442 senses) with the generator rules below. Today's inventory: `term` 896, `preposition` 211, `mistake` 257, 1,364 exercises in all. 211 senses have only one type.

| Type                                   | Exercises | Senses | Source                                                                                          |
| -------------------------------------- | --------: | -----: | ----------------------------------------------------------------------------------------------- |
| `term_choice` (choose the word)        |        66 |     30 | `term` blanks with at least one authored wrong answer: 64 with 2 options, 2 with 3              |
| `preposition_choice` (choose the word) |       120 |     62 | `preposition` blanks with at least one authored wrong answer, all with 2 options                |
| `correction` (correct the sentence)    |       257 |    213 | every authored mistake (all are under 80 characters and differ from their correction)           |
| `register` (which is more formal?)     |        82 |     65 | 41 authored `more_formal` relations, asked on both senses' cards (29 + 39, three on both sides) |
| Drill: prepositions                    |           |    114 | `preposition` blanks (211) and preposition mistakes (96, on 94 senses)                          |
| Drill: collocations                    |           |    102 | `term` blanks in collocation-linked examples (141) and collocation mistakes (17)                |

Of the 211 senses with a single type, 31 gain a second one; the other 180 have only `term` blanks and no authored mistake or relation to build from. That is the content's limit, not the generator's: more variety for them needs authoring, which isn't in this phase.

Choose-the-word sets are almost always two options, because most blanks have one authored wrong answer. That is as strong as `mistake` already is. Hand-written distractors would add options, but they need a new content field and authoring (§9).

## 2. The new exercise types

All four live in `src/learning/exercises.ts`, are pure and deterministic, and return the same `Exercise` shape: a client-safe `prompt` and a server-only `key`.

### 2.1 Choose the word: `term_choice` and `preposition_choice`

- **Source:** the same example and blank that `termExercise` or `prepositionExercise` makes, generated only when that blank has at least one authored wrong answer (the key's `mistakes`: authored mistakes whose correction is exactly the expected answer, as Phase 5 already recognises them in typed answers).
- **Id:** `term_choice:<example id>`, `preposition_choice:<example id>`.
- **Prompt:** the sentence with its blank, the cue of the typed version (the meaning, or the pattern with its preposition hidden), and 2–4 options under the ids `a`–`d`.
- **Options:** the expected answer and up to three authored wrong answers, each shown normalised (lower case, so a capital can't point to the answer), distinct after normalisation, in authored order. A wrong answer that normalises to the expected answer, another form of the item or an authored `accept` / `accept_preposition` value is dropped; with none left, no exercise.
- **Order:** the list starts at position `(turn + list position) mod n`, where `turn` is how many times the card has been round its exercises (`⌊reviews / exercises⌋`). A card comes back to the same exercise every time round, so the right option moves each time, without randomness. (Phase 5's `mistake` keeps `reviews + position`, so options never move under an open session at the deploy.)
- **No word count:** unlike `term`, the prompt doesn't say how many words the blank holds; the right answer's count could point to it.
- **Check:** the right option is correct (`expected`). A wrong option is incorrect with match `mistake` and its `mistakeId`, so it counts as that authored mistake. Any other id isn't an answer.
- **Exclusion:** `practice.exclude: [term_choice]` or `[preposition_choice]` on the example. Excluding the typed version (`term` or `preposition`) also removes its choice version, because the choice is built from the typed blank.
- **Feedback:** the sentence completed, and the mistake's explanation for a wrong option.

### 2.2 Correct the sentence: `correction`

- **Source:** an authored mistake. Skipped when its `wrong` and `right` versions normalise to the same text, or either is over 80 characters.
- **Id:** `correction:<mistake id>`.
- **Prompt:** the `wrong` sentence, prefilled in a text field the learner edits; the cue names the mistake's type ("A preposition mistake", "A word-form mistake", …).
- **Check:** the whole sentence, normalised as every typed answer is (case, curly apostrophes, spaces, punctuation at the ends). The `right` version is correct (`expected`); the unchanged `wrong` version is that authored mistake (`mistake`, with its id); anything else is `unrecognised`. Lexora checks only against the correction it has written down, and the feedback says so for an unrecognised answer.
- **Feedback:** wrong → right, and the mistake's explanation.

### 2.3 Which is more formal? `register`

- **Source:** an authored `more_formal` relation between two published senses. The claim is "B is more formal than A". It is asked on **both** senses' cards, as the same question, so it never states anything the author didn't: the owner chose the formal direction only (no "which is more natural?").
- **Id:** `register:<partner sense id>`.
- **Prompt:** "In formal writing, which is more formal?" and the two headwords, under `a` and `b`, in the order `(turn + position) mod 2` (§2.1). No sentence: a sentence written for one word would make the choice about grammar, not register.
- **Check:** the more formal sense's headword is correct; the other is incorrect with match `option` (a wrong option that isn't an authored mistake).
- **Feedback:** the relation's authored note.

### 2.4 Order in a card's rotation

`generateExercises` keeps Phase 5's round-robin over lists, with the new lists after the old ones: `term`, `preposition`, `mistake`, `correction`, `term_choice`, `preposition_choice`, `register`. Each round still starts with typed recall. A card asks `exercises[reviews mod n]`, as before.

Adding lists changes `n`, so an existing card's next exercise can change at the deploy. A session open across it gets one "exercise changed" answer for that card and moves on: the existing `exercise_changed` path.

Turned on at P15.7b: the published content now gives 1,889 exercises (correction 257, choose the word 66, choose the preposition 120, which is more formal 82, on top of Phase 5's 1,364). Senses with a single type fell from 211 to 180; the most any sense has is six. `has_exercise` doesn't change (every sense already had at least two exercises), so no import is needed for it.

## 3. Drills

A drill is a review session with a focus: `prepositions` or `collocations`.

- **Which cards:** due cards only, in the default session's order (§14, decision #93), keeping those whose sense has at least one exercise of the focus. Focus never makes a card due.
- **Which exercise:** the sense's exercises of that focus, in rotation order, `list[reviews mod n]`.
- **Prepositions:** `preposition`, `preposition_choice`, and the `mistake` and `correction` exercises of preposition-type mistakes.
- **Collocations:** `term` and `term_choice` blanks in examples linked to a collocation, and the `mistake` and `correction` exercises of collocation-type mistakes.
- **Answering:** the answer carries the focus, so the server regenerates the same exercise; a focus that doesn't match is `exercise_changed`.
- **Page:** `/practice?focus=prepositions` and `?focus=collocations`, validated with Zod; any other value is the default session. Practice links "All due · Prepositions · Collocations". With nothing of that kind due: "No preposition practice is due right now", with the next review date. _Review 5 more_ keeps the focus.

## 4. Data model (migration `0011`)

Approved by the owner on 23 December 2026. Enum values only: no table, column or data change.

- `review_exercise_type` gains `correction`, `term_choice`, `preposition_choice`, `register`.
- `answer_match` gains `option`.
- `practice_blank` (`PRACTICE_BLANKS`, shared with the content schema) gains `term_choice`, `preposition_choice`.

`ALTER TYPE … ADD VALUE` can't be used in the transaction that adds it; nothing in the migration uses the new values. Code from `v0.14.0` never writes them, and rolling the application back leaves rows with the new values readable as text.

## 5. API

`POST /api/review/answers` (the existing route):

- `exerciseId` accepts the new prefixes and still refuses any other.
- `answer` is still 1–80 characters: typed text, or an option id (`a`–`d`) for a choice. The exercise decides which.
- An optional `focus` (`prepositions` | `collocations`, strict).
- The feedback gains the correction (wrong → right) and the relation note where they apply. The prompt never contains the answer: for choice and register exercises the options are shown, but nothing marks the right one.

## 6. Interface and accessibility

Each type gets a body in `src/features/practice/`, a heading, a one-line hint and its own error wording, and a labelled sample in `/design-system`.

- **Choose the word:** the sentence with its gap and 2–4 options (`ChoiceOption`); keys 1–4 choose.
- **Correct the sentence:** a text field holding the wrong sentence, labelled with the task; Enter checks, _Reset_ restores the original.
- **Which is more formal?:** the question and two options; keys 1–2.
- Feedback is announced, focus moves to _Continue_ and then to the summary, as in Phase 5. Everything works by keyboard alone and at 390 px without sideways scrolling; colour is never the only signal.

## 7. Mistakes and focus (Phase 7)

A wrong option or unchanged sentence that matches an authored mistake is evidence of that mistake, like a typed one. A recurring mistake is asked again in the type it was last made in when that exercise exists for the card, otherwise as `correction`, otherwise as `mistake`. Two correct answers resolve it, as before. A register `option` answer is no mistake evidence.

## 8. Tests and review

- Unit tests for each generator (truth of options, order, skips), the answer check with 2–4 options, and the feedback.
- Integration: database and content material are equal; each new type is recorded once (a retry gets `duplicate`) and scheduled; a drill offers only due cards and refuses a mismatched focus; a mistake made twice in a new type is surfaced and resolved. The four-statement and p95 budgets stay.
- The pinned inventory (`test/exercise-inventory.test.ts`) gains the new types.
- HTTP e2e for each type and a drill; browser tests for keyboard-only use of each body.
- **Owner's review (P15.13):** a worksheet of every choose-the-word option set and register pair. Rejections become `practice.exclude` values or edits to the mistake or relation. The release waits for it.

## 9. Not in this phase

From spec §40 and the owner's decisions: hints; early review or "practise anyway"; the test-date cap; intervals beyond 30 days; authored `practice.distractors`; typed collocate recall; "which is more natural?" from the inverse relation; new content.

## 10. Release order

Phase 14 (`v0.14.0`) first, then `main` into this branch. Then migration `0011` on Neon before the `owner-approved` label, and `pnpm content:import` only if the worksheet changed content. The runbook (P15.14) has the steps and the smoke test.
