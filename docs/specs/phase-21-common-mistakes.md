# Phase 21 — Common Mistakes in the Writing Check: specification

Written: 25 December 2026 · Branch: `phase/21-common-mistakes` · Release: `v0.21.0`

_Check my writing_ gains a first list: **Common mistakes**. It looks in the learner's own text for mistakes Lexora already publishes ("depend of" → "depend on") and shows the authored correction and reason. No AI, no outside service, no new page.

## 1. Which mistakes

Telling a learner that correct English is wrong is worse than missing a mistake. Words that are wrong in one sentence are often right in another ("a factor of ten"), so nothing is inferred: a mistake is looked for only when its author wrote the words to look for, in `check`.

- **The rule:** no correct, natural sentence that a candidate could write in IELTS Academic contains the words, and the authored correction and reason fit every error they find.
- **The automatic check:** `pnpm content:check` refuses a pattern that isn't written as one, that doesn't find its own mistake (when that is a whole sentence), or that matches any published example, correction, collocation, Writing prompt or model answer.
- **The reading:** Claude Code chose the patterns from the 248 mistakes that aren't about punctuation or register. A second Claude reader then tried to write a correct sentence containing each one, in two rounds. Each round found correct sentences, and those patterns were narrowed or removed. The code reviewer then found five that match questions ("How can access to the internet be improved?"). What was changed after the second round was checked only by Claude Code and `content:check`. The correct sentences found are kept as a test (`test/writing-analysis-content.test.ts`). The result is in [phase-21-patterns-worksheet.md](phase-21-patterns-worksheet.md). No person has read them.
- **A trial on other people's English:** run once, before the last few changes, over 1.13 million words of documentation (2,309 files that come with the installed packages, and this repository's docs), the patterns found two real mistakes, some mistakes quoted in Lexora's own docs, and nothing in correct English. It is technical writing, not essays, so it supports the reading and doesn't replace it.

## 2. Patterns

A pattern is lower-case words separated by spaces. `a/b` is a choice for one word, `#` is any word that starts with a digit, `^` first means only at the start of a sentence, and `,` last means only when a comma follows. A `,` between two words allows a comma there (added after `v0.22.0`), so `nowadays , people is` finds "Nowadays, people is" with and without it.

Matching is on whole words, as the rest of the analysis splits them. Apart from that comma, a match never runs over punctuation or a line break, and never touches words in double quotation marks. The longest match wins, and no word belongs to two findings. A phrase such as "of course", "on average" or "to a large extent" is never taken for a wrong preposition ("it depends of course on income").

## 3. Screen

The list comes first, because a mistake matters more than a repeated word. Each finding is open: the learner's words, each place with _Show in draft_, "A similar mistake, corrected" with the authored pair and reason, a link to the word's page in a new tab, and _Dismiss_. The screen says that Lexora checks only for mistakes it knows, and what to do when one is right in the learner's sentence. With none found it says the answer may still have others. Nothing about the findings is stored, and they don't affect Practice or Progress.

## 4. Data

Migration `0014`: `mistakes.check_patterns` (text array, null when the mistake isn't looked for). The importer writes it (`IMPORTER_VERSION` 8). The check reads the published ones in one query.

## 5. Release order

Migration, then content import, then the `owner-approved` label. `v0.20.0` ignores the new column, so both are safe before the deploy. Code deployed before the migration makes _Check my writing_ fail.

## 6. Not in this phase

Punctuation and register mistakes, rewriting the learner's sentence, grammar rules, and turning findings into review cards.
