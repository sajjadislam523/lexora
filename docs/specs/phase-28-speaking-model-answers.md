# Phase 28 — Speaking Model Answers: specification

Written: 28 December 2026 · Branch: `phase/28-speaking-model-answers` · Release: `v0.28.0`

After saving a Speaking answer, a learner can read how Lexora would answer the same question, with notes on the language that makes it work. Writing has 17 model answers; the 35 Speaking questions have none. The owner chose "Speaking model answers" on 28 December 2026. No AI and no new dependency.

The owner agreed to the new database table in section 3 the same day ("Yes, add the new table").

## 1. What the learner sees

- **Where:** a "Model answers" section on a saved attempt's page (`/speaking/attempts/[id]`), after "Your other answers". It isn't on the question page, so the learner speaks before they read one.
- **How:** each answer is closed at first, with its notes under it and links to the words it uses, as in Writing.
- **No band.** A text can't show pronunciation or fluency, so no estimate is given.
- A question without an answer says so in one line. If the answers can't be read, the rest of the page still works.

## 2. The first ten answers

| Part | Questions                                                                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------- |
| 1    | `part-1-cooking-at-home`, `part-1-holiday-jobs`, `part-1-street-changes`, `part-1-saving-money`                             |
| 2    | `part-2-journey-to-speed-up`, `part-2-comparing-prices`, `part-2-community-effort`                                          |
| 3    | `part-3-time-spent-travelling`, `part-3-judging-value`, `part-3-getting-neighbours-involved` (each follows a card above it) |

Ten are few enough to read in one sitting. The other 25 questions can follow in later batches.

- **Length** fits the question's speaking time: 40 to 90 words in Part 1, 200 to 290 in Part 2 and 90 to 160 in Part 3.
- **Style:** natural speech, with contractions and everyday linking, not a written essay. A Part 2 answer covers every point on its card.
- Original text about an invented speaker, with no real people, places or brands. Three to eight notes each.
- Claude drafts them ([worksheet](phase-28-content-review.md)). They stay `status: draft`, which production never shows, until the owner approves them.

## 3. Data

**One new table, `speaking_model_answers`**, shaped like `writing_model_answers` without the band: the question it answers, the text, an optional introduction, the notes, status, source and review. It holds Lexora's content only, no learner data. The migration adds this table and changes no existing one.

The answers are YAML files in `content/speaking/model-answers/`, checked by `pnpm content:check` and stored by `pnpm content:import`.

Without the table there is no place for the answers: a Speaking question has no field for one, and the app never reads YAML at runtime.

## 4. Steps

P28.1 to P28.3 are built together.

1. **P28.1** Format, checks, table and import.
2. **P28.2** The section on the attempt's page, shared with Writing where the markup is the same.
3. **P28.3** The ten drafts and the review worksheet.
4. **P28.4** The owner's review.
5. **P28.5** Publish what is approved, and write the release runbook.
6. **P28.6** The phase PR into `main`.
7. **P28.7** Record the release.

**For the owner at the release:** review the answers, run the migration, add the label, then run the import.

## 5. Not in this phase

Audio of the answers, answers for the other 25 questions, follow-up questions, and any change to how Writing shows its answers.
