# Phase 24 — Compare Your Essays: specification

Written: 27 December 2026 · Branch: `phase/24-compare-writing` · Release: `v0.24.0`

A learner who answers a Writing prompt again sees their finished answers side by side, as they do in Speaking since [Phase 23](phase-23-compare-answers.md). No AI, no new page, no migration and no content import.

## 1. Where

On a completed attempt's page, after _Assess your answer_ and before the model answers, once the learner has completed at least two answers to that prompt. Never while they are writing: nothing beside the editor changes, and an earlier answer doesn't shape the new one unasked. Attempts in progress and archived ones aren't listed or counted.

## 2. What it shows

- **A table, newest first:** the answer's number and when it was completed, how long the timer ran, the words, and the learner's latest rating on each criterion, under the task's own names. The answer on the page is marked "(this one)"; the others are links.
- **The text of the answer before**, closed at first.

It lists the 10 latest finished answers, and always the one on the page and the one before it. When there are more, it says how many there are. Numbers count the finished answers the learner still has, in the order they were completed, so deleting one renumbers the later ones.

## 3. No verdict

As in Speaking: no answer is called better, no difference is marked, and the page says that the ratings are the learner's own estimates.

## 4. Privacy and failures

- The learner's ID comes from the session, and both queries read only that learner's rows. Of the other answers, only figures and the previous answer's text reach the page.
- If the answers can't be read, a note says so and the rest of the page works.

## 5. Code

The table is one component for both labs, `src/components/lexora/answer-comparison.tsx`; each lab keeps a thin wrapper that chooses the columns and words. The hint to scroll sideways now follows the room the table has, not the screen's width, because the Writing page has two columns on a laptop.

## 6. Not in this phase

Marking the differences between two texts, comparing two answers of the learner's choice, showing earlier answers while writing, trends across prompts, and comparing the writing check's findings.
