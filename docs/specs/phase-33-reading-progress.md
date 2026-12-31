# Phase 33 — Reading Time and Progress: plan

Written: 31 December 2026 · For: the owner · Release: `v0.33.0` · Status: **accepted on 31 December 2026, and being built.** Its release waits for Phase 32's.

On 31 December 2026 the owner said they will run Phase 32's migration later and asked for the further steps in the meantime. This is the third of the five phases in the [Reading Lab plan](phase-31-reading-lab.md#4-the-phases).

## 1. In short

- **What it is:** an optional timer while reading, the time taken beside the score, a Reading section in Progress, and a way back from Home to an unfinished passage.
- **Why now:** Progress and Home don't know about the Reading Lab yet. A learner who has only used Reading sees "Nothing to show yet" in Progress.
- **Cost:** no new service, dependency or AI.
- **What it needs from you:** the decisions in section 2, one small migration, and the label. **No content to review, and no import.**

## 2. Your decisions

All four recommendations were accepted on 31 December 2026. The migrations on the live database, the label and the release each still need the owner's own yes.

| #   | Question                                         | Recommendation                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Should Lexora **remember the time taken**?       | **Yes.** IELTS gives about 20 minutes for a passage, so "11 of 13 in 24 minutes" says more than the score alone. It needs one new column in the attempts table, and so a migration. Without it, the timer would only count down and be forgotten.          |
| 2   | What does **Progress show** for Reading?         | **How many passages were started and checked, and the five latest results** with score and time. No average, percentage, band or trend. Repeating a passage after seeing its answers gives a higher score, so a trend could show progress that isn't real. |
| 3   | May I **build it while Phase 32 is unreleased**? | **Yes.** It is built on top of Phase 32, on its own branch, and changes nothing in PR #274. Its release waits until Phase 32 is out (section 5).                                                                                                           |
| 4   | May I **update SPEC.md**?                        | **Yes, two lines** in the Reading Lab section: the optional timer with the time taken, and Reading in Progress and on Home.                                                                                                                                |

## 3. What a learner sees

**The timer.** It works like the one in the Writing Lab: 20 minutes at first, or another length from 5 to 90, with start, pause and reset.

- It is optional and never starts by itself.
- When the time is up, it says so. Nothing is submitted, and the answers keep saving.
- On a phone it stays in reach both while reading and while answering.
- It goes on while the learner is on another page of Lexora. Reloading the page or closing the tab ends it, as in Writing.

**The result.** "11 of 13 correct", and below it "Timed for 24 minutes". An attempt without the timer says "Not timed", and so do attempts from before this release.

**Progress.** A Reading section after Speaking, with the counts and the latest results. Reading also counts in "Last 28 days" and shows in "Recent activity", as a passage started or checked. The page for new learners offers the Reading Lab too.

**Home.** The one line that leads back to unfinished work can now be a passage: its title, how many questions are answered, and when. It stays one line, for whichever lab was used last, and its heading changes from "Continue your draft" to "Continue where you left off".

**History.** The Reading history shows the time beside the score.

## 4. How it is built

- **Database:** migration 0018 adds `elapsed_seconds` to `reading_attempts`, 0 by default. No answer or score changes, and the version before it ignores the column.
- **Saving the time:** it is sent with each save and with the check. The stored time never goes down. A request without it still works, so a page left open during the release does too.
- **What the time means:** how long the timer ran, not how long the page was open. The learner's browser counts it, so it is a help for the learner and not proof of anything.
- **Reuse:** the countdown and its clock are shared already. The part that keeps a timer for each attempt moves from the Writing Lab to the shared code, because features don't import each other. Writing's behaviour doesn't change.
- **Progress and Home** count from the attempts themselves, as they do for Writing and Speaking. No total is stored.
- **Safety:** every query reads only the learner's own attempts. The answer key isn't read for Progress or Home, and the test for answers leaking before a check covers the new requests.

### Not in this phase

A limit that submits by itself, a time for each question, a reading speed, a band, averages or charts, and a 60-minute test (Phase 35). The focus skill in Settings stays as it is.

## 5. Building it before Phase 32 is released

- **The branch:** `phase/33-reading-progress` is cut from `phase/32-passage-language`, so it holds Phase 32 already. PR #274 doesn't change. A fix made to Phase 32 is merged into Phase 33 too.
- **The migrations stay separate.** Phase 32's is 0017 and Phase 33's is 0018. The commands in Phase 32's runbook use its own branch, so they run 0017 only.
- **The release order:**
  1. Phase 32: migration 0017, label, import.
  2. Claude Code merges `main` into the Phase 33 branch and opens its release PR.
  3. Phase 33: migration 0018, label.
- **If Phase 32 changes a lot or is dropped,** Phase 33 needs some rework, mostly on the result page. That risk is small: Phase 32 is built, tested and approved.

## 6. Steps

Each step is one pull request into `phase/33-reading-progress`. Progress and Home come first, because they don't need the migration.

| Step  | What is built                                                                 | How we know it works                                                                                                             |
| ----- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| P33.1 | Reading in Progress                                                           | A learner with only Reading attempts sees them; the numbers match the attempts; another learner's never count                    |
| P33.2 | An unfinished passage on Home                                                 | The latest unfinished work of the three labs shows; a checked or deleted attempt doesn't; Home stays within its 50 ms budget     |
| P33.3 | The column, and saving the time                                               | The time never goes down, also from two tabs; a request without it works; a checked attempt's time can't change                  |
| P33.4 | The timer on the attempt, and the time in the result                          | It keeps the right time in a hidden tab; time running out submits nothing; it works at 320 pixels, by keyboard and screen reader |
| P33.5 | The release steps                                                             | All checks pass, and the release is rehearsed on a scratch database                                                              |
| P33.6 | After Phase 32's release: the release PR into `main`, then the release record | You add the label, and the live site is checked                                                                                  |

**The release:** migration, then the label. If the label came first by mistake, no attempt would open until the migration had run.

## 7. Risks

- **A small screen.** The passage, the questions, the switch between them and a timer must share 320 pixels. P33.4 is checked on that width first.
- **Pressure.** A clock can make practice feel like a test. It is off until the learner starts it, and nothing is said about being slow.
- **A lost time.** Time run since the last save is lost if the page is reloaded before another answer is saved. The answers themselves are safe.
