# Phase 32 — Language from the Passage: plan

Written: 31 December 2026 · For: the owner · Release: `v0.32.0` · Status: **accepted on 31 December 2026. Phase 32 is built, and the owner approved the 24 links the same day. It was released the same day as `v0.32.0` ([record](phase-32-release-runbook.md#8-release-record-31-december-2026)).**

The owner asked for it on 31 December 2026 ("Yes, plan Phase 32") and accepted all five recommendations the same day ("Yes, start Phase 32"). It is the second of the five phases in the [Reading Lab plan](phase-31-reading-lab.md#4-the-phases).

## 1. In short

- **What it is:** after checking a passage, the learner sees a short list of useful expressions from it. Each one links to its language page and can be saved to the language bank, where Practice brings it back.
- **What is new:** the list, and the links behind it. The language pages, saving and Practice exist already.
- **Cost:** no new service, dependency or AI.
- **What it needs from you:** the decisions in section 2, a review of 24 links, a small migration, the label and an import.

**One change from the Reading Lab plan:** it said this phase needs only your review and an import. The links need somewhere to be stored, so it needs a small migration too.

## 2. Your decisions

All five recommendations were accepted on 31 December 2026. The 24 links, the migration on the live database, the label and the import each still need the owner's own yes.

| #   | Question                                                       | Recommendation                                                                                                                                                                                                                                                                            |
| --- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Are the expressions **chosen by hand or found automatically**? | **By hand.** Lexora can find its 420 expressions in a text by itself, without a migration or a review, but it can't tell meanings apart. In the three passages it would link "the sun has gone down" to _go down_, "become less", and "roots that work like snorkels" to _work_, "a job". |
| 2   | May the passages table get **one new column**?                 | **Yes.** It holds each passage's list. Nothing existing changes, and no learner data is touched. You would run one migration before the label. Choosing by hand needs it.                                                                                                                 |
| 3   | **How many** for each passage?                                 | **Eight, so 24 to review.** That is enough to choose from and short enough to read after 13 questions. The candidates are in section 4.                                                                                                                                                   |
| 4   | Should each expression have a **new note**?                    | **No.** Show the sentence from the passage and the meaning Lexora already has. You then review only whether the meaning fits, and no new text. Notes can be added in a later release.                                                                                                     |
| 5   | May I **update SPEC.md**?                                      | **Yes, one line** in the Reading Lab section: after checking, the passage's useful expressions link to their language pages and can be saved.                                                                                                                                             |

## 3. What a learner sees

On a checked attempt, below the questions, under "Useful expressions from this passage". A link beside the score leads there, so nobody has to scroll past 13 questions to find it.

For each expression, in the order of the passage:

- the expression, linked to its language page in a new tab, at the right meaning;
- its meaning, in Lexora's existing words;
- the sentence from the passage, with the expression marked;
- "Show in the passage", which works as it does for an answer's evidence;
- the save button that Lexora's other lists have. It shows when the meaning is saved already.

**Before checking, nothing shows**, and the list isn't sent to the browser. A marked phrase could point to an answer, and an exam gives no such help.

Attempts checked before this release show the list too, because it belongs to the passage.

## 4. The candidates

The owner approved all 24 on 31 December 2026. The [review worksheet](phase-32-content-review.md) shows every sentence and meaning in full. A second Claude reader compared all 24 on 31 December 2026: _suggest_ and _depend on_ didn't quite fit their sentences in the city passage, so _slightly_ and _likely_ took their places.

| Passage                                    | Expressions                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| How the railways changed the clock         | roughly, recommend, adopt, allow, rely on, believe, similar, therefore           |
| Why cities stay warm, and how to cool them | urban, slightly, rapidly, remedy, supply, compared with, claim, likely           |
| Planting trees in the wrong place          | deal with, nevertheless, obvious, habitat, valuable, approach, strength, require |

Some that looked right were left out because the meaning differs. "A practical problem" isn't _practical_, "likely to work", and mangroves that "established themselves" aren't _establish_, "to start an organisation".

Only expressions that Lexora has already can be linked. Useful phrases it doesn't have, such as "catch up" or "in its own right", would need new language pages, which is a different phase.

## 5. How it is built

- **Content:** a passage file gets a list of `expressions`, each with the exact words in the passage and the meaning they use. `content:check` refuses words that aren't in the passage exactly once, an unknown, retired or unpublished meaning, and the same meaning twice.
- **Database:** migration 0017 adds one column, `expressions`, to `reading_passages`, empty by default. The current site ignores it.
- **Import:** it updates the three passages. Their text, questions and answers don't change, so no score changes.
- **Reuse:** the checks for links in model answers, the save button, and the highlighting of evidence. The Speaking Lab's link to a language page moves to the shared components, because features don't import each other.
- **When something fails:** if the language can't be read, a note says so and the result still shows. A meaning retired later drops out of the list.
- **Safety:** saving uses the existing request, which checks the learner on the server. The test that no answer leaks before checking will also cover this list.

### Not in this phase

Expressions in the passage before checking, choosing any word of the passage, saving the passage's sentence with the meaning, new language pages, a link from a language page back to a passage, and Reading in Progress or Home (Phase 33).

## 6. Steps

Each step is one pull request into `phase/32-passage-language`.

| Step  | What is built                                       | How we know it works                                                                                                            |
| ----- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| P32.1 | The format, its checks, the column and the import   | Wrong words, unknown meanings and repeated meanings are refused; a second import changes nothing                                |
| P32.2 | The 24 draft links and the review worksheet         | A second Claude reader compares each meaning with its sentence; the worksheet works on a phone                                  |
| P32.3 | The list on a checked attempt, with saving          | An expression can be opened, saved and found in the bank; nothing shows before checking; it works at 320 pixels and by keyboard |
| P32.4 | Your review of the links                            | You approve them in your own words                                                                                              |
| P32.5 | Remove what you refuse, and write the release steps | All checks pass, and the release is rehearsed on a scratch database                                                             |
| P32.6 | The release PR into `main`, then the release record | You add the label, and the live site is checked                                                                                 |

The passages are published already, so the links have no draft status of their own. They stay on the phase branch until you approve them, as the new mistakes did in Phase 27.

**The release:** migration, then the label, then the import, as in Phase 31.

## 7. Risks

- **A link to the wrong meaning** would teach something false. Choosing by hand, the second reader and your review are the three guards.
- **A long result page.** The list comes last and stays short, and the link beside the score leads to it.
- **Few advanced words.** Lexora's language is mostly at B1 and B2, so strong learners may know many of them. Harder expressions need new language pages first.
