# Phase 23 — Compare Your Answers: specification

Written: 27 December 2026 · Branch: `phase/23-compare-answers` · Release: `v0.23.0`

A learner who answers a Speaking question again sees the answers side by side. This is the "compare attempts" part of the Speaking Lab outline, which Phase 22 left out. No AI, no new page, no migration and no content import.

## 1. Where

On a saved attempt's page, after the transcript check and before _Practise this question again_, once the learner has at least two answers to that question. The usual way there: practise again, save, and the new attempt's page opens.

## 2. What it shows

- **A table, newest first:** the answer's number and when it was saved, the recording's length, the words in the saved transcript, and the four ratings. The answer on the page is marked "(this one)"; the others are links.
- **The transcript of the answer before**, closed at first, so the learner can read what they said last time beside this one.

It lists the 10 latest answers, and always the one on the page and the one before it. When there are more, it says how many there are. Numbers count the answers the learner still has, in the order they were made, so deleting one renumbers the later ones.

## 3. No verdict

Nothing says that an answer is better, and no difference is coloured or given an arrow. A longer answer isn't always a better one, and the ratings are the learner's own estimates. The page says so.

## 4. Privacy and failures

- The learner's ID comes from the session, and the query reads only that learner's answers. Of the other answers, only figures and the previous transcript reach the page.
- If the answers can't be read, a note says so and the rest of the page works.

## 5. Not in this phase

Comparing Writing attempts, playing two recordings side by side, marking the differences between two transcripts, checking whether an answer used the suggested expressions, trends across questions, and choosing which two answers to compare.
