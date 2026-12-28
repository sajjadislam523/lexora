# Phase 27 — Preposition Check: specification

Written: 28 December 2026 · Branch: `phase/27-preposition-check` · Release: `v0.27.0`

The check in both labs finds more wrong prepositions, and shows the right one with the word it belongs to. The owner chose "Preposition check" on 28 December 2026. No AI, no migration, no new page, no new dependency.

## 1. What was there

Phases 21 and 22 already check essays and transcripts for published mistakes. Of the 96 published mistakes with prepositions, the check looked for 61. A finding showed a similar sentence, corrected, and the reason, but not how the word is used in general.

## 2. What changes

1. **25 published mistakes** are now looked for as well ("a drop of unemployment", "cause to cancer").
2. **19 new mistakes** for words that had a preposition but too few mistakes ("rely of", "consists from", "dependent from"). The owner approved all 19 on 28 December 2026 ([worksheet](phase-27-content-review.md)). They also appear on the word's page, in the Finder and in Practice, which gains 66 exercises.
3. **The right preposition.** A finding says how the word is used: "Preposition: depend on + noun". It comes from the published preposition pattern: the one its author linked to the mistake, or else the only one of that meaning whose preposition the correction adds. When the right sentence has no preposition ("discuss this problem"), the line is left out.

## 3. Which mistakes are not looked for, and why

The rule is Phase 21's: a pattern is allowed only if no correct sentence a candidate could write contains it. Ten published mistakes stay out, because their words are often right:

| Mistake                 | A correct sentence with the same words                   |
| ----------------------- | -------------------------------------------------------- |
| allocate money in       | We should allocate more money in healthcare to nurses.   |
| an approach for         | They tested an approach for teaching reading.            |
| expenditure for         | The expenditure for the year was low.                    |
| important for me        | Sleep is important for me.                               |
| an issue about          | There was an issue about pay.                            |
| peaked in 11%           | Sales peaked in 2010 in five countries.                  |
| provide + person + noun | "Provide students free meals" is correct in the US.      |
| in social media         | I read it in social media posts.                         |
| applied to a job        | He applied to several jobs last year.                    |
| a solution of           | The report describes a possible solution of the problem. |

Claude Code wrote the patterns, and a second Claude reader then tried to write correct sentences that contain them. It broke 20, which were narrowed or removed. The sentences are kept as a test (`test/writing-analysis-content.test.ts`). No person has read the patterns.

So the check doesn't promise to find every wrong preposition. The screen already says that it checks only for mistakes it knows, and each finding can be dismissed.

## 4. Data and release order

No migration: patterns use `mistakes.check_patterns` from Phase 21. The import is needed after the merge. The code works without it, and shows the preposition for the mistakes that are there already.

## 5. Not in this phase

A separate list for prepositions, guessing at prepositions no author wrote about, rewriting the learner's sentence, and turning findings into review cards.
