# Phase 22 — Transcript Check: specification

Written: 26 December 2026 · Branch: `phase/22-transcript-check` · Release: `v0.22.0`

After speaking, a learner can press _Check my transcript_ and see what _Check my writing_ shows for essays: common mistakes, linking words, and repeated words and phrases. No AI, no outside service, no new page, no migration and no content import.

## 1. Where

Under the form that holds the transcript, on both pages that have one: a question's page, before the answer is saved, and a saved attempt's page. It checks the text as it is in the form, saved or not.

## 2. What it does

The same check as for essays (`POST /api/writing/analyze`), with the same findings, suggestions, _Dismiss_ and wording. _Show in transcript_ selects the words in the transcript field. While the browser is still transcribing, the button says to stop that first, as saving does. Nothing about the findings is stored, and they don't affect Practice or Progress.

Speaking and Writing checks share one limit of 20 a minute. A limit of its own would need a migration, because the limits are named in a database enum, and nobody reaches 20 by hand.

## 3. Speech is not writing

- **Punctuation.** Browsers rarely write any. Many patterns look for a mistake only at the start of a sentence, so the check finds less in a raw transcript. The screen says that full stops and commas help. Nothing guesses where a sentence ends: a pause isn't a full stop.
- **False alarms.** Without punctuation, words of two sentences stand side by side. Tried on 26 December 2026: Lexora's 986 correct example sentences, shuffled 60 times and stripped of punctuation (607,000 words), gave no false alarm. 732,000 words of package documentation, stripped the same way, gave three findings, which look like real errors.
- **Mishearing.** A mistake may be the browser's, not the learner's. The screen says to compare with what they said.

## 4. Privacy

Checking sends the transcript to Lexora, which checks it and stores and logs nothing. The transcription note said that Lexora gets the text only when it is saved; it now says "when you check or save it". The check says it too, because a saved attempt's page has no transcription note.

## 5. Code

Features don't import each other, so the panel moves from `src/features/writing/` to `src/components/analysis/` (`CheckPanel`, `AnalysisResults`, `analyzeText`, `show-place`). Each lab keeps a thin wrapper: `AnalysisPanel` and `TranscriptCheck`.

## 6. Not in this phase

Comments on pronunciation or fluency, filler words, guessing punctuation, new patterns for spoken English, checking while the learner speaks, comparing attempts, and turning findings into review cards.
