# Phase 35 — Full Reading Practice: plan

Written: 31 December 2026 · For: the owner · Release: `v0.35.0` · Status: **accepted on 31 December 2026, and being built.** Its release waits for Phases 32 to 34.

The owner asked for this plan on 31 December 2026 ("Plan Phase 35"). This is the last of the five phases in the [Reading Lab plan](phase-31-reading-lab.md#4-the-phases).

## 1. In short

- **What it is:** a full reading practice: three passages and 40 questions in 60 minutes, as one sitting with one score.
- **Why:** a learner can practise single passages today, but not the hardest part of the real test: sharing 60 minutes between three texts.
- **Cost:** no new service, dependency or AI.
- **What it needs from you:** the decisions in section 2, your review of three new passages, one migration, the label, and one import.

## 2. Your decisions

All six recommendations, and the three subjects in section 4, were accepted on 31 December 2026. Publishing the passages, the migrations on the live database, the labels, the imports and the releases each still need the owner's own yes.

| #   | Question                                              | Recommendation                                                                                                                                                                                                                                                                                                                                       |
| --- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Which passages** does the test use?                 | **Three new ones, kept for the test.** A test should be read for the first time, and many learners will have seen the answers to the five passages in the lab. Those also have 13 questions each, so three of them make 39, not 40. The cost is your review: about 2,500 words, 40 questions and 24 expression links, or about 1.5 times Phase 34's. |
| 2   | What happens **when the 60 minutes are over**?        | **Nothing is taken away.** The page says that the time is up, and the learner can hand in or go on. The result then shows both scores: "28 of 40 within 60 minutes, 33 of 40 at the end". This keeps SPEC.md's rule that a timer never submits anything. The other choice is to lock the answers at 60 minutes, as in the real test.                 |
| 3   | Show an **estimated band**, now that there are 40?    | **No, as before.** The bands belong to the real test's own questions. Lexora's haven't been tried on real candidates, so a band could promise too much or too little. The result shows the score, and how each passage and question type went.                                                                                                       |
| 4   | May I **build it while Phases 32–34 are unreleased**? | **Yes, on its own branch,** with the cost in section 6. Your review of the passages can start while they wait.                                                                                                                                                                                                                                       |
| 5   | May I **shorten the release** of the waiting phases?  | **Yes: one migration run, then the labels in order, then one import,** in place of three migration runs and three imports. I would rehearse it and update the runbooks first (section 7).                                                                                                                                                            |
| 6   | May I **update SPEC.md**?                             | **Yes, one line** in the Reading Lab section for the full practice. "IELTS mock examination", all four skills together, stays under "Not in MVP".                                                                                                                                                                                                    |

**A smaller version,** if you prefer it: use three passages from the lab and add one question. You would review one question in place of three passages, but the test would be new only to learners who haven't read those passages.

## 3. What a learner sees

- **The start.** The Reading Lab offers "Full practice": three passages, 40 questions, 60 minutes. A page explains the rules before anything starts.
- **The clock.** It starts when the learner presses Start, and it can't be paused. It runs on the server's time, so it goes on if the page is closed or reloaded, and is right on another device too.
- **Working.** Passages 1, 2 and 3 can be read in any order, with questions 1 to 40 numbered through. Answers save themselves, as now. The learner can see how many questions of each passage are answered.
- **Handing in** checks all three passages at once. Before that, no answer to any of them can be seen. The page names the empty questions first.
- **The result.** The score out of 40, also for each passage and each question type ("Matching headings: 3 of 6"). Each passage then opens with the reasons, the proof and its useful expressions, as today.
- **Elsewhere.** History and Progress show a sitting as one line. Home leads back to an unfinished one. It can be deleted, and taken again.
- **The three passages don't appear in the lab's list,** because reading them there would spoil the test.

### Not in this phase

A second test, a pause, a band, a comparison between sittings, Listening, General Training, highlighting or notes on the passage, and writing answers on a separate answer sheet.

## 4. The content

One test of 2,150 to 2,750 words in all, as in the real test, with 13, 13 and 14 questions. The texts get harder from first to last, and the test uses all seven question types.

| Passage | Level        | Proposed subject                                                | Questions |
| ------- | ------------ | --------------------------------------------------------------- | --------- |
| 1       | Intermediate | How the shipping container changed the world's ports (economy)  | 13        |
| 2       | Intermediate | Why people sleep differently from each other (health)           | 13        |
| 3       | Advanced     | Who should own the past? Museums and their objects (government) | 14        |

- **The third argues a view,** labelled "An opinion piece", as the handwriting passage does. Its subject is more debated than handwriting, so I'd keep to a careful position. If you'd rather avoid it, name another subject.
- **The rules stay the same:** original text, true facts checked by web search with their sources listed, no invented study or expert, a blind test by a second Claude reader, and a worksheet for you.
- **One extra check:** the blind reader does the test as one sitting and says which passage was hardest, so that the order is right. No Claude reader can say how long a learner needs. Only real learners can show that.

## 5. How it is built

A sitting is three ordinary attempts held together. Saving, marking, the result and the expressions stay as they are, and are used three times.

**Migration 0019** adds:

- a table for tests: a title, its three passages and whether it is published;
- a table for sittings: the learner, the test, when it started and when it was handed in;
- two columns on the attempts: the sitting an attempt belongs to, and the answers it had when the 60 minutes ended. Both are empty for every attempt there is.

It changes no learner data, and the version before it ignores all of it.

**The parts that need care:**

- **No early answers.** An attempt inside a sitting refuses to be checked alone. The three are checked together or not at all.
- **The score within 60 minutes.** The page saves when the time is up. If a later save arrives, the server first keeps the answers that were stored before the limit. So a page that is offline at that moment can lose a few last answers from the first score, never from the second.
- **Where attempts are listed.** The history, Progress, Home and the page of a passage must treat a sitting as one piece of work, not as three attempts more.
- **A small screen.** Three passages, two views and a clock have to share 320 pixels. That is designed and checked first.

## 6. Building it before Phases 32–34 are released

- **The branch:** `phase/35-full-reading-practice` is cut from Phase 34's work, so it holds all three. Their branches and PR #274 don't change.
- **What already waits,** compared with the live version: 46 changed files in Phase 32, 58 in Phase 33 and 33 in Phase 34, tests and documents included.

**What a fourth unreleased phase costs:**

- **Fixes travel further.** A fix to Phase 32 has to be merged into three branches after it, and each one tested again. That is work for me, not for you.
- **Problems show up late.** No learner uses any of it yet. If something in Phase 32 or 33 turns out wrong on the live site, Phase 35 may have been built on it. It leans most on Phase 33 (time, Progress, Home) and Phase 34 (question types).
- **More release steps for you at once,** unless they are combined (section 7).
- **It costs learners nothing** beyond the wait, and the live site isn't at risk.

I'd accept that cost, because the first three are built and tested. Releasing Phase 32 before P35.3 starts would lower it most, but nothing here depends on that.

## 7. The release order

**As the runbooks say now:**

| Phase | Migration | Label | Import                   |
| ----- | --------- | ----- | ------------------------ |
| 32    | 0017      | yes   | yes                      |
| 33    | 0018      | yes   | –                        |
| 34    | –         | yes   | yes                      |
| 35    | 0019      | yes   | yes, the test's passages |

Phase 35's own order is migration, label, import. An import before the label would show the test's passages in the ordinary list.

**The shorter way (decision 5):**

1. One migration run from the Phase 35 branch: 0017, 0018 and 0019 together. All three only add empty tables and columns.
2. The four labels, one after the other. After each release I bring the next branch up to date and open its pull request, and CI checks it again.
3. One import, from `v0.35.0`.

- **Before the import** the site works, but without the new content: no useful expressions, the three passages of today, and no full practice.
- **It also works without Phase 35:** one run for 0017 and 0018 from Phase 34's branch, three labels, and one import from `v0.34.0`. So you don't have to wait for Phase 35 to save steps.
- **For Phases 32 to 34 alone it was rehearsed** on 31 December 2026, and it works: [release-phases-32-34.md](release-phases-32-34.md). The way that includes Phase 35 is rehearsed in P35.7.

## 8. Steps

Each step is one pull request into `phase/35-full-reading-practice`.

| Step  | What is built                                                                  | How we know it works                                                                                                       |
| ----- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| P35.0 | This plan, your decisions and the SPEC.md line                                 | You accept it                                                                                                              |
| P35.1 | Tests in the content format, and migration 0019                                | A test with a missing passage, 39 questions or too many words is refused; its passages aren't in the lab's list            |
| P35.2 | Starting, saving and handing in a sitting on the server                        | One passage can't be checked alone; two tabs can't hand in twice; both scores are right; another learner's sitting is safe |
| P35.3 | The sitting's page: the clock, the three passages and questions 1 to 40        | It works at 320 pixels, by keyboard and with a screen reader; the clock is right after a reload                            |
| P35.4 | The result, and sittings in the history, Progress and Home                     | The numbers match the attempts; a sitting is counted once                                                                  |
| P35.5 | Three draft passages with their links, the blind test and the review worksheet | The content checks pass, every disagreement is settled, and the worksheet lists every source                               |
| P35.6 | Your review                                                                    | You approve the passages in your own words                                                                                 |
| P35.7 | Publishing what is approved, and the release steps                             | All checks pass, and the release is rehearsed on a scratch database, also the shorter way if you want it                   |
| P35.8 | After Phase 34's release: the release PR into `main`, then the release record  | You add the label and run the import, and the live site is checked                                                         |

The passages (P35.5) don't depend on the pages, so they can come earlier if you'd like to review them first.

## 9. Risks

- **It is the largest phase since the Reading Lab itself.** If it grows too big, P35.1 to P35.4 can be released with the smaller version of the test, and the new passages can follow as a content-only release.
- **Only one test.** A second sitting on the same passages says little, because the learner has seen the answers. The page says so. More tests can follow as content.
- **Pressure.** An hour with a clock is hard. The start page says what will happen, and nothing is lost when the time is over.
