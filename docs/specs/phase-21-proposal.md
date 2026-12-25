# Phase 21 proposal: Common Mistakes in the Writing Check

Written: 25 December 2026 · **A proposal. Nothing here is approved or built.** The owner chooses the next phase. If it is this one, the specification replaces this file; if not, the file is deleted.

## Why this one

Every step on the roadmap is done. _Check my writing_ finds linking words and repetition. The Writing Lab outline in [ROADMAP.md](../ROADMAP.md) also lists preposition checks, collocation checks and register mismatches, which were never built.

Lexora already holds the material: 257 published mistakes, each with the correction and the reason ("resembles to her mother" → "resembles her mother"). 96 are about prepositions and 71 about grammar. Today a learner meets them only on word pages and in Practice, not in their own essay, where they matter most.

It needs no AI, no outside service and no new page.

## What the learner sees

A third group in _Check my writing_: **Common mistakes**. Each finding shows the words in the draft, the correction, the reason, and a link to the word's page. _Show in draft_ and _Dismiss_ work as they do now. The screen says that Lexora checks only mistakes it knows, so an empty list doesn't mean the text is correct.

## The main risk: false alarms

Telling a learner that correct English is wrong is worse than missing a mistake. A quick trial on 25 December cut each published mistake down to the few words that differ and searched Lexora's own correct sentences and writing content (about 22,600 words) for them:

| Result                                                        | Mistakes |
| ------------------------------------------------------------- | -------- |
| The words never appear in correct text                        | 189      |
| They do appear in correct text, so the pattern would be wrong | 52       |
| No single short pattern                                       | 16       |

The 189 aren't all safe either. "Argument of", "factor of" and "effect to" never appeared, yet each can be correct ("a factor of ten"). So patterns can't be generated. They must be chosen one by one, as the word-order sentences were, and some will need more words around them.

## Proposed rules

- A mistake is checked only if its content file names the pattern to look for. The default is not checked.
- `pnpm content:check` refuses a pattern that is found in any published correct sentence, prompt or model answer.
- A second reader tries to write a correct sentence containing each pattern. Any success removes it.
- Matching works on whole words, and never across a sentence end or inside quotation marks.
- Nothing about the findings is stored, as with the other checks. They don't create review cards or count as practice mistakes.

## Steps

- [ ] P21.0 Kickoff: specification, status lines, SPEC.md if the owner agrees
- [ ] P21.1 Content: the pattern field, its checks, one migration and the importer
- [ ] P21.2 Patterns chosen and read by a second reader, with a worksheet for the owner
- [ ] P21.3 The analysis: pure and deterministic, tested on correct and incorrect sentences
- [ ] P21.4 The third group in _Check my writing_, by keyboard, at 320px and in both themes
- [ ] P21.5 Docs, release runbook and the phase PR

Release: `v0.21.0`, with the migration and import before the label.

## Questions for the owner

1. Is this the next phase?
2. Should the few safe punctuation and register mistakes be included? Recommended: no, start with prepositions, grammar and word forms.
3. May SPEC.md be corrected? It still lists maps, essay types and sentence construction as later.

## Other candidates

| Candidate                                | For                                              | Against                                                        |
| ---------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| More model answers for Task 1 and Task 2 | 8 answers for 36 published prompts; no migration | Mostly writing that the owner should read                      |
| Sentence transformation exercise         | Listed in SPEC as a later exercise type          | Several right answers are usual, so marking is hard without AI |
| Reading or Listening Lab                 | Covers more of the exam                          | Large; needs original passages or audio                        |
| Optional AI feedback                     | Richer comments on essays                        | Running costs, privacy, and the product must work without it   |
