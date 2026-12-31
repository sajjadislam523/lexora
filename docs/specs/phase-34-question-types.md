# Phase 34 — More Question Types: plan

Written: 31 December 2026 · For: the owner · Release: `v0.34.0` · Status: **accepted on 31 December 2026, and being built.** Its release waits for Phases 32 and 33.

The owner asked for this plan on 31 December 2026 ("Plan Phase 34"). This is the fourth of the five phases in the [Reading Lab plan](phase-31-reading-lab.md#4-the-phases).

## 1. In short

- **What it is:** four more IELTS question types, and two new passages that use them.
- **Why:** the lab has three types today. A learner can't practise choosing a heading for a paragraph, finding which paragraph says something, completing a summary, or judging a writer's opinion.
- **Cost:** no new service, dependency or AI, and **no migration**.
- **What it needs from you:** the decisions in section 2, your review of the two passages, the label, and one import.

## 2. Your decisions

All five recommendations, and the two subjects in section 4, were accepted on 31 December 2026. Publishing the passages, the label, the import and the release each still need the owner's own yes.

| #   | Question                                                  | Recommendation                                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Which question types?**                                 | **All four:** matching headings, matching information, summary completion, and Yes / No / Not Given. They need only two new controls, because two of them work almost like types the lab has.                                                                                       |
| 2   | **How many new passages?**                                | **Two, with 13 questions each.** Together they use all four types. That is about 1,600 words, 26 questions and 16 expression links to review, or two thirds of what you reviewed for the first three passages. A third could follow as a content-only release.                      |
| 3   | May one passage **argue an opinion**?                     | **Yes.** Yes / No / Not Given asks what the writer thinks, so it needs a writer with a view. Its facts are still true and checked, and no expert or study is invented. The page says "An opinion piece", so nobody takes it for Lexora's advice. Without it, this type has to wait. |
| 4   | May I **build it while Phases 32 and 33 are unreleased**? | **Yes.** It is built on top of Phase 33, on its own branch, and changes nothing in either. Its release waits for both (section 6).                                                                                                                                                  |
| 5   | May I **update SPEC.md**?                                 | **Yes, one line** in the Reading Lab section, naming the seven question types.                                                                                                                                                                                                      |

## 3. What a learner sees

| Type                 | What the learner does                                                                                                    | What it is built from                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| Matching headings    | Reads a numbered list of headings and chooses one for each paragraph. There are more headings than paragraphs            | New: a list to choose from            |
| Matching information | Reads a statement and chooses the paragraph that says it, A to H. A paragraph can be the answer more than once, or never | The same new list                     |
| Summary completion   | Fills the gaps in a short summary with words from the passage, "no more than two words" for example                      | New: several gaps in one text         |
| Yes / No / Not Given | Says whether a statement agrees with the writer's opinion                                                                | True / False / Not Given, new wording |

- **Paragraph letters.** A passage with either matching type shows A, B, C beside its paragraphs. The three passages of today don't change.
- **On a phone,** the passage and the questions are two views. Beside each matching-headings question, a button opens that paragraph in the passage, and another leads back to the question.
- **The result** works as it does now: the right answer, a reason, and the words in the passage that show it. For a heading, that is the sentence that carries the paragraph's main idea.
- **Everything else is the same:** saving, the timer, history, Progress, Home and the useful expressions.

### Marking

One mark for each question, as before. The two matching types and Yes / No / Not Given are right or wrong. A summary's gaps follow the rules for sentence completion: spelling counts, capital letters don't, and an answer over the word limit is wrong.

## 4. The two passages

Both follow the rules of Phase 31: original text of 700 to 900 words on a true subject, facts checked by web search, and sources listed for you. Each also gets eight links to language pages, as in Phase 32.

| Passage                                             | Kind          | Questions                                                         |
| --------------------------------------------------- | ------------- | ----------------------------------------------------------------- |
| How the barcode came to every shop (technology)     | Explains      | 6 matching headings, 4 summary gaps, 3 multiple choice            |
| Should schools still teach handwriting? (education) | Argues a view | 5 Yes / No / Not Given, 4 matching information, 4 multiple choice |

The facts are checked in P34.4. If a subject turns out to have weak sources, I say so before changing it.

**Extra checks for the new types:**

- **Headings** are the easiest to get wrong, because two can fit one paragraph. The blind reader also has to say which other heading came closest, and why it fails.
- **Yes / No / Not Given:** every _Not Given_ is checked against the whole passage, because an argued text can suggest a view without stating it.

## 5. How it is built

- **Database:** nothing changes. The questions are stored as one structured field and the answers as short texts, so a new type is only a new shape in the content. That was planned in Phase 31, and I checked it in the code.
- **Content checks:** a file is refused if a heading is missing or used twice, if a paragraph letter doesn't exist, if a summary's gaps and answers don't match in number, or if Yes, No or Not Given is never the answer.
- **Safety:** the answers still never reach the browser before checking. The test for that covers each new type.
- **Controls:** the choice from a list is the browser's own, so a phone shows its usual picker, and it works by keyboard and screen reader.

### Not in this phase

Other types (diagram labels, tables, matching sentence endings, short answers), dragging headings into place, new questions for the three passages of today, a band, and the 60-minute test (Phase 35).

## 6. Building it before Phases 32 and 33 are released

- **The branch:** `phase/34-question-types` is cut from Phase 33's work, so it holds both earlier phases. PR #274 and Phase 33's branch don't change. A fix to either is merged into this one.
- **The release order:**
  1. **Phase 32:** migration 0017, label, import.
  2. **Phase 33:** migration 0018, label.
  3. **Phase 34:** label, import. No migration.
- **Here the label comes before the import.** An import run too early would add passages that the released pages can't show.
- **Rolling back after the import:** the older version still lists the new passages, but their pages don't open. The three passages of today keep working, and no answers are lost.
- **The risk of waiting:** three unreleased phases on top of each other mean that a change to Phase 32 has to be carried through two more. All three can be released on the same day, one after the other.

## 7. Steps

Each step is one pull request into `phase/34-question-types`. The passages don't depend on the pages, so your review can start early.

| Step  | What is built                                                                 | How we know it works                                                                                                  |
| ----- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| P34.0 | This plan, your decisions and the SPEC.md line                                | You accept it                                                                                                         |
| P34.1 | The four types in the content format, its checks and the marking              | Tests for each type; files with a wrong heading, letter or gap are refused; the three passages of today are unchanged |
| P34.2 | Yes / No / Not Given and summary completion on the pages                      | Answers save, survive a reload and are marked; no answer is visible before checking                                   |
| P34.3 | The two matching types, the paragraph letters and the way to a paragraph      | It works at 320 pixels, by keyboard and with a screen reader's view of the page                                       |
| P34.4 | Two draft passages with their links, the blind test and the review worksheet  | The content checks pass, every disagreement is settled, and the worksheet lists every source                          |
| P34.5 | Your review                                                                   | You approve the passages in your own words                                                                            |
| P34.6 | Publishing what is approved, and the release steps                            | All checks pass, and the release is rehearsed on a scratch database                                                   |
| P34.7 | After Phase 33's release: the release PR into `main`, then the release record | You add the label and run the import, and the live site is checked                                                    |

## 8. Risks

- **An unclear answer key.** Headings and opinions leave more room for argument than facts do. The blind test, the closest-heading check and your review are the guards. A published question can still be corrected later.
- **A small screen.** Headings can be long, and choosing one means comparing it with a paragraph in the other view. P34.3 is checked on a 320-pixel phone first.
- **An opinion under Lexora's name.** The label "An opinion piece" and a harmless subject keep that risk small.
