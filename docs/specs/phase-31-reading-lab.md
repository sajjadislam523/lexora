# Reading Lab: plan

Written: 29 December 2026 · For: the owner · Status: **approved on 29 December 2026. Phase 31 was released on 30 December 2026 as `v0.31.0`. Phases 32 to 35 each need the owner's own yes.**

The owner asked for this plan on 29 December 2026 ("Plan Reading Lab"). The same day they were shown the six recommendations in section 2, asked whether they accept all six, and answered "Yes, start Phase 31". It covers the whole lab, split into five small phases. Only the first, Phase 31, is planned step by step. Each later phase needs its own yes.

## 1. In short

- **What it is:** a third lab beside Writing and Speaking. The learner reads a passage, answers IELTS-style questions, and sees which answers were right and why.
- **What makes it Lexora's:** useful expressions in each passage link to Lexora's language pages, so the learner can save them and review them later. That comes in the second phase.
- **Marking needs no AI.** Every question has a fixed answer, so the same answer always gets the same mark.
- **Cost:** no new service, no paid tool and no new dependency.
- **Database:** two new tables. No existing table changes.

## 2. The owner's decisions

All six recommendations were accepted on 29 December 2026.

| #   | Question                                   | Recommendation                                                                                                                                                                                                                   |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | May the lab add **two database tables**?   | **Yes.** One holds the passages, the other the learners' attempts. You would run one migration before the release. Without them there is nowhere to keep either.                                                                 |
| 2   | Are the passages **true or invented**?     | **True, on general subjects**, with the facts checked by web search and the sources listed for you. No invented studies, experts or figures. Invented passages are quicker to write, but learners could take them for facts.     |
| 3   | **How many passages** first, and how long? | **Three, of 700 to 900 words with 13 questions each.** That is close to a real test in size. It means about 2,500 words and 39 questions for you to review. Shorter passages would be quicker to review but worse exam practice. |
| 4   | Which **question types** first?            | **Three:** True / False / Not Given, multiple choice, and sentence completion. They cover choosing and typing. Matching headings and the rest follow in Phase 34.                                                                |
| 5   | Show an **estimated band**?                | **No.** Show "9 of 13 correct". The official band comes from 40 questions, and the conversion differs between versions of the test, so a band from one passage would mislead.                                                    |
| 6   | May I **update SPEC.md**?                  | **Yes, two edits:** take Reading Lab off the "Not in MVP (later)" list, and add a short section that describes it. Both were made with this plan.                                                                                |

## 3. What a learner can do

This is the lab after Phases 31 to 33. The phase is given where something comes later than the first.

1. **Choose a passage.** The Reading Lab page lists them with the topic, the difficulty, the number of questions and the suggested time (about 20 minutes).
2. **Start an attempt.** On a computer, the passage is on the left and the questions are on the right. On a phone, a switch at the top changes between _Passage_ and _Questions_, and each keeps its place.
3. **Answer.** Answers save themselves, so the learner can close the page and come back. A timer is optional (Phase 33).
4. **Check the answers.** Lexora first says how many questions are still empty. After checking, the answers can't be changed.
5. **See the result.** "9 of 13 correct", then every question with the learner's answer, the right answer, a short reason, and the sentence in the passage that shows it.
6. **Learn from the passage** (Phase 32). Useful expressions are listed with links to their language pages, and can be saved to the bank.
7. **Try again or look back.** A new attempt starts empty. The history keeps every attempt until the learner deletes it.

### How it fits what Lexora has

| Lexora already has              | What Reading Lab does with it                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------- |
| Language pages, bank, Practice  | A passage shows an expression in use. The learner saves it, and Practice brings it back later |
| Notes in model answers          | The same checked links from a phrase to one of its meanings                                   |
| Topics                          | The same ten, so no new list                                                                  |
| Writing attempts                | The same pattern: automatic saving, history and deleting                                      |
| Home and Progress               | "Continue" for an unfinished attempt, and a Reading section (Phase 33)                        |
| Content files, checks, importer | Passages are files in `content/reading/`, checked and imported like prompts                   |

## 4. The phases

Each phase can be released on its own and leaves the lab working.

| Phase | Name                      | What you can test at the end                                                                                          | Needs from you beyond the label      |
| ----- | ------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 31    | Reading Lab               | Read one of three passages, answer 13 questions, leave and return, check the answers, and see why each is right       | Content review, migration and import |
| 32    | Language from the Passage | After checking, open an expression from the passage, save it, and find it in the bank                                 | Review of the links, and an import   |
| 33    | Reading Time and Progress | Use a timer, see Reading in Progress, and continue an unfinished attempt from Home                                    | A small migration                    |
| 34    | More Question Types       | Answer matching headings, matching information, summary completion and Yes / No / Not Given questions in new passages | Content review and import            |
| 35    | Full Reading Practice     | Do three passages and 40 questions in 60 minutes, as one sitting                                                      | Probably a migration                 |

After Phase 31, more passages can be added at any time as a content-only release, like the last two phases.

**Recommended order:** as listed. Phase 32 comes straight after the first, because it is what connects Reading to the rest of Lexora.

## 5. Phase 31 in detail

### In

- Reading Lab in the navigation, with the passage list and recent attempts
- Three passages with three question types
- Answers that save themselves
- Checking, the score, the reasons and the evidence in the passage
- History, and deleting an attempt

### Out

Timer, language links, Progress and Home, other question types, a full test, a band, and highlighting or notes on the passage. Listening and General Training Reading aren't in any of the five phases.

### Marking rules

- One mark for each question. A wrong or empty answer gets none, and nothing is taken away.
- **Choices:** right or wrong.
- **Typed answers:** capital letters, extra spaces and a final full stop don't matter. Spelling does. The file lists every accepted answer, with British and American spellings where they differ.
- **Word limits:** a question says "no more than two words from the passage", for example. A longer answer is wrong, and the result says why.
- These are Lexora's own rules. The page doesn't call them the official ones.

### Rules for the content

- Original text, never copied or adapted from IELTS materials, other test books or the articles used to check facts.
- Every answer points to the exact sentence that proves it. For _Not Given_, it points to the nearest part of the passage and says what is missing.
- **A blind test before your review:** a second Claude reader answers all the questions without seeing the key. Every disagreement is settled by changing the question, not by explaining it away.
- Drafts never show in production. You review each passage, its questions and its sources on one page that works on a phone.

### Data

One migration adds:

- **`reading_passages`:** Lexora's content. It holds the title, text, topic, difficulty, suggested time, questions with their answers, status, source and review. The questions are stored as one structured field, as Task 1 charts are, so new question types in Phase 34 shouldn't need a migration.
- **`reading_attempts`:** the learner's data. It holds the learner, the passage, the answers, and, after checking, the mark for each question and the total. Marks are kept as they were given, so a later correction to a question never changes an old score without notice. Deleting an account deletes its attempts.
- **Two new request limits**, one for starting and deleting attempts and one for saving answers, as in Writing.

Storage is small: a passage with its questions is well under 50 KB, and an attempt is a few KB.

### Safety

- The lab needs a sign-in. Every request checks who is asking, and that the attempt belongs to them.
- **The answers never reach the browser before checking.** Marking happens on the server. A test reads the page and every response of an unchecked attempt and fails if a reason, a piece of evidence or a key is in it.
- A checked attempt can't be changed, also not from a second tab.

### Steps

Each step is one pull request into the phase branch.

| Step  | What is built                                                             | How we know it works                                                                              |
| ----- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| P31.1 | The passage format, its checks, the two tables and the import             | A test passage imports; files with a missing answer, wrong evidence or a broken limit are refused |
| P31.2 | The Reading Lab page and the page of a passage                            | Published passages show, and drafts don't                                                         |
| P31.3 | The attempt: passage beside questions, and answers that save themselves   | Reloading keeps every answer, on a phone too; another learner can't open the attempt              |
| P31.4 | Checking, the score, the reasons and the evidence                         | Marking tests for each question type; no answer is visible before checking                        |
| P31.5 | History and deleting                                                      | Only the learner's own attempts show, and a deleted one is gone                                   |
| P31.6 | Three draft passages, checked by the blind test, and the review worksheet | `content:check` passes, and the worksheet lists every source                                      |
| P31.7 | Your review                                                               | You approve the passages in your own words                                                        |
| P31.8 | Publish what is approved, and write the release steps                     | All checks pass                                                                                   |
| P31.9 | The release PR into `main`, then the release record                       | You add the label, and the live site is checked                                                   |

P31.6 doesn't depend on the pages, so your review can start before they are finished.

**The release:** migration, then the label, then the import. The order matters, because the new pages need the tables.

## 6. Risks

- **A wrong or unclear answer key** would hurt trust more than anything else here. The proof sentence, the blind test and your review are the three guards. A published question can still be corrected later.
- **Facts.** A web search can miss something. The worksheet lists the sources, so any claim can be checked.
- **Reading on a phone** is the hardest screen. P31.3 is tested at 320 pixels wide, by keyboard and with a screen reader's view of the page.
- **Your time.** Three passages are more to review than the last 15 Speaking answers. The release can go out with only the passages you approve.

## 7. Choices already made

These follow Lexora's existing rules, so they need no answer unless you disagree.

- Signed-in learners only, like the other labs.
- The suggested time is content, not a limit: nothing is submitted by itself.
- No streaks, badges or praise for a score.
- The focus skill in Settings stays _Writing_, _Speaking_ or _Both_.

## 8. What was checked

- The code: the Writing and Speaking tables, the request limits, the navigation, the importer, Home and Progress.
- The Academic Reading format: 3 sections, 40 questions, 60 minutes and 2,150 to 2,750 words in total, one mark for each question, and a band conversion that differs between test versions. Sources: [ielts.org](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading), [British Council](https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-format/reading) and [IDP](https://ielts.idp.com/egypt/results/scores/reading), read through a web search, not page by page.
- **Not confirmed:** how the official test treats spelling. The marking rules above don't rely on it.
