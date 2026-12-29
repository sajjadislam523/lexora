# Phase 30 — The Last Speaking Model Answers: specification

Written: 29 December 2026 · Branch: `phase/30-last-speaking-answers` · Release: `v0.30.0`

The last 15 Speaking questions get a model answer, so all 35 have one. The owner chose "The last 15 answers" on 29 December 2026. This phase adds content only: no code, migration, dependency or AI.

## 1. What the learner sees

Nothing new in the design. A saved attempt at one of these questions ends with a model answer, as in [Phase 28](phase-28-speaking-model-answers.md), in place of "No model answer for this question yet."

That line stays in the code. A question added later without an answer needs it, and so does a question whose answer is retired.

## 2. The fifteen answers

| Part | Questions                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `part-1-apps-every-day`, `part-1-getting-to-know-neighbours`, `part-1-old-photos-on-your-phone`, `part-1-plants-at-home`, `part-1-public-services`, `part-1-shopping-lists`, `part-1-weather-plans` |
| 2    | `part-2-job-for-a-week`, `part-2-place-to-keep-fit`, `part-2-shared-outdoor-space`, `part-2-taught-by-someone-younger`                                                                              |
| 3    | `part-3-exercising-in-public`, `part-3-learning-across-generations`, `part-3-planning-for-every-age`, `part-3-trying-other-work` (each follows a card above it)                                     |

The rules are Phase 28's: length by part, natural speech, every point on the card, an invented speaker, three to eight notes, and no band. Together, the answers should also differ from the first 20 in how they open, develop and end.

Claude drafts them ([worksheet](phase-30-content-review.md)). They stay `status: draft`, which production never shows, until the owner approves them.

## 3. Steps

1. **P30.1** This plan, the 15 drafts and the review worksheet.
2. **P30.2** The owner's review.
3. **P30.3** Publish what is approved, and write the release runbook.
4. **P30.4** The phase PR into `main`.
5. **P30.5** Record the release.

**For the owner at the release:** review the answers, add the label, then run the import after the merge.

## 4. Not in this phase

Second answers for a question, audio, a band estimate, and any change to the page.
