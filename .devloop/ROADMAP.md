# ROADMAP

Imported from `.devloop/chatgpt-plan.md` on 2026-12-14. The plan's Phases 1–6 continue the project's history as Phases 8–13 (Phase 7 is the last released phase, `v0.7.0`). Every change to the plan is logged in `.devloop/DECISIONS.md`.

**Status (25 December 2026):** Phases 8–20 are complete and released; the latest release is `v0.20.0` (Task 1 Maps, [release record](../docs/specs/phase-20-release-runbook.md#7-release-record-25-december-2026)). No phase is in progress; the owner chooses the next one.

**Open for the owner:** the six draft prompts in the [Phase 18 worksheet](../docs/specs/phase-18-content-review.md); the parts of the smoke test that need a real phone, and the recording player; and the review of the [Phase 15 worksheet](../docs/specs/phase-15-worksheet.md) (a rejection becomes a small content PR and an import). The count of learners' data (P16.1) was done on 23 December.

**Target:** 4–6 weeks, with one releasable result at the end of every phase.

| Phase | Focus                              | Estimated time |
| ----- | ---------------------------------- | -------------- |
| 8     | Foundation and content preparation | 3–4 days       |
| 9     | Writing Lab core workspace         | 5–7 days       |
| 10    | Writing analysis and assessment    | 4–5 days       |
| 11    | Speaking Lab                       | 4–5 days       |
| 12    | Progress integration               | 3–4 days       |
| 13    | Production QA and portfolio polish | 5–7 days       |

These are planning estimates, not commitments. Keep a small buffer for unexpected database, deployment and browser issues.

**Every phase** is built on `phase/<n>-<slug>` (Phase 8: `phase/8-labs-foundation`), one PR per step into it, and ends with a phase PR into `main`. Only the owner merges, deploys and tags it (docs/WORKFLOW.md). Content drafted by Claude stays `status: draft` until the owner reviews and publishes it; locally it can be previewed with the draft mode from P8.11.

**Content review checklist** (part of every "Close the phase" step): the owner has reviewed the draft content this phase adds or uses, and set what is ready to `status: published`; the release runbook lists `pnpm content:import`.

## Phase 8: Foundation and Content Preparation

Goal: Phase 7.1 is released, and Writing and Speaking tables, validated original content and ownership-checked repositories exist; the released app is unchanged.

- [x] P8.0 Finish Phase 7.1 (release closure): with the owner's go-ahead, bring `main` into `phase/7.1-release-closure` through a `chore/` PR (CI auto-merges PRs into phase branches), update docs/ROADMAP.md (record `v0.6.0` and `v0.7.0` as released and add Phase 7.1), and open the phase PR into `main`. Nothing is merged into `main` without the owner. Done when: the phase PR is open, `verify` passes, and `release-gate` waits for the owner's label. The owner then labels it (tag `v0.7.1`) and turns on the ruleset on `main` (docs/WORKFLOW.md); `phase/8-…` is cut from `main` after that
- [x] P8.1 Verify the baseline: Git history, deployed version, Phase 6/7 status and dependency versions. Done when: the starting commit and versions are recorded (already done: import on 2026-12-14, `main` at `afde838`, tags up to `v0.7.0`; see DECISIONS.md)
- [x] P8.2 Resolve pending security maintenance: Zod and Next.js security updates. Done when: the versions on `main` are verified (already done: Zod 4.6.7 in `0f2b07e`/PR #68, Next.js 16.4.6 in `98e7c3d`/PR #66, both merged)
- [x] P8.3 Writing prompt content schema: map the content pipeline (`src/server/content/`, `content/README.md`), then add a Zod schema and validator for `content/writing/prompts/*.yaml` covering Task 1 (with its visual data: line, bar, pie, table or process, plus a text alternative) and Task 2, reusing the `topic` enum, `content_status`, permanent IDs and `sources.yaml`. Done when: `pnpm content:check` accepts valid fixtures and rejects invalid ones in unit tests
- [x] P8.4 Speaking question content schema: Parts 1–3, topics, Part 2 cue-card points, Part 3 links to a Part 2 card, follow-ups and timings. Done when: valid sample questions and cue cards pass and invalid ones fail in unit tests
- [x] P8.5 Model-answer content schema: answers linked to a prompt, with annotations that may reference existing sense IDs (checked against published senses). Done when: a valid sample passes and an unknown prompt or sense ID fails
- [x] P8.6a Task 1 prompts: author 8 original Task 1 prompts with visual data, as `status: draft`. Done when: all pass `pnpm content:check`
- [x] P8.6b Task 2 prompts: author 12 original Task 2 prompts across the topic list, as `status: draft`. Done when: all pass `pnpm content:check`
- [x] P8.7a Speaking Parts 1 and 2: author 15 Part 1 questions and 10 Part 2 cue cards, as `status: draft`. Done when: all pass `pnpm content:check`
- [x] P8.7b Speaking Part 3: author 10 Part 3 questions, each linked to a Part 2 card, as `status: draft`. Done when: all pass `pnpm content:check`
- [x] P8.8a Task 1 model answers: write 3 annotated model answers, as `status: draft`. Done when: each links to a Task 1 prompt and passes `pnpm content:check`
- [x] P8.8b Task 2 model answers: write 5 annotated model answers, as `status: draft`. Done when: each links to a Task 2 prompt and passes `pnpm content:check`
- [x] P8.9a Writing tables: Drizzle schema and generated migration for `writing_prompts`, `writing_model_answers`, `writing_attempts` (with `revision`) and `writing_assessments`, following the SPEC conventions. Done when: `pnpm db:migrate` applies cleanly to a fresh database and to one with existing learner data
- [x] P8.9b Speaking tables and limits: schema and migration for `speaking_questions` and `speaking_attempts`, plus the new `limited_action` values for Writing and Speaking writes. Done when: migrations apply cleanly to a fresh database and to one with existing learner data
- [x] P8.10a Import Writing content: extend `pnpm content:import` to load prompts and model answers. Done when: an integration test shows a repeated import changes nothing and a missing published prompt is refused
- [x] P8.10b Import Speaking content: extend the importer to load questions. Done when: an integration test shows a repeated import changes nothing and a missing published question is refused
- [x] P8.11 Local draft preview: one server-only function decides whether drafts are shown: only when `NODE_ENV` is `development`, `LEXORA_SHOW_DRAFTS=1` and `VERCEL` is unset; read through `serverEnv()`, added to `.env.example`, and used by the Writing and Speaking content reads with a visible "Draft" label. Done when: unit tests cover every combination of the three conditions, and a production build ignores the flag
- [x] P8.12a Writing attempt repository: `src/server/repositories/writing-attempts.ts`, functions that take the user id explicitly: create (visible prompts only), read, list, save a draft with the `revision` check, complete, and add and list self-assessments. Done when: integration tests show one user can't read, list, save, complete or assess another user's Writing attempts, and a stale save changes nothing
- [x] P8.12b Speaking attempt repository: `src/server/repositories/speaking-attempts.ts`: create (visible questions only), read, list, update and delete, taking the user id explicitly. Done when: integration tests show one user can't read, change or delete another user's Speaking attempts
- [x] P8.13 Close the phase: run the full suite, update docs/ROADMAP.md, the ARCHITECTURE.md decision log and content/README.md, prepare the content review worksheet (docs/specs/phase-8-content-review.md; the owner completes it before P9.2), and open the phase PR with a release runbook (migrations, then content import). Done when: CI passes on the phase head and the PR is open for the owner

## Phase 9: Writing Lab Core Workspace

Goal: A learner can choose an IELTS Academic Writing task, open a prompt, write an answer, autosave it, use a timer and return to the saved attempt.

- [x] P9.0 Kickoff: once `v0.8.0` is released, cut `phase/9-writing-lab` from `main`, record the release in the docs, and bring in this plan. Fix `e2e/practice.e2e.ts` so the 30-answers-a-minute test can't cross a minute boundary, and add a `.gitattributes` that checks text files out with LF. Done when: the docs name `v0.8.0` as released, the test no longer depends on the clock, and `pnpm format:check` passes on a fresh Windows checkout
- [x] P9.1 Writing dashboard: replace the `/writing` placeholder. First check the shell, navigation entry and placeholder copy, and correct the old phase numbers for both labs in `src/components/shell/navigation.ts` and the old phase numbers for AI and CSP in `.env.example`, `src/server/env.ts` and `next.config.ts`. The Writing Lab's description must not promise preposition or collocation checks, which aren't in the MVP. The page shows Task 1, Task 2 and recent attempts. Done when: the page shows both tasks, the learner's recent attempts and useful empty states
- [x] P9.2a Prompt libraries: `/writing/task-1` and `/writing/task-2` share one prompt-list screen with a topic filter. Link the dashboard's task tiles to the libraries, remove its "aren't built yet" line, and point its empty state at them. Done when: users can browse and filter published prompts for each task, and drafts appear only in local draft preview
- [x] P9.3a Task 1 visual, line and bar charts: `TaskOneVisual` renders them from prompt data as token-styled SVG with a text alternative. Done when: both kinds render in `/design-system` and stay readable at 390px, unit tests cover the data mapping, and the text alternative carries the same data
- [x] P9.3c Task 1 visual, the other kinds: pie charts, tables (as HTML tables) and process diagrams. Done when: as P9.3a, for all five kinds
- [x] P9.3b Prompt detail: `/writing/prompts/[id]` shows the question, instructions, visual, recommended duration and word minimum, and says an answer can't be started yet (P9.4 adds the start button). Link the libraries' cards to it and remove their "isn't built yet" line. A failed read shows an error with _Try again_, not a 404. The owner's content review can start once it is merged: local draft preview then shows each prompt as learners will see it. Done when: published prompts render; unknown, malformed, retired and draft IDs return 404 without any of the prompt's text, and drafts open only in local draft preview
- [x] P9.4 Create and open attempts: `POST /api/writing/attempts` (same origin, session, rate limit, Zod) and the `/writing/attempts/[id]` page load. The page loads the attempt's prompt whatever its status, so work on a prompt retired since still opens. Add the start button to the prompt page and remove its line about not being able to start. Link the dashboard's attempt rows to their pages. Done when: an authenticated user can create an attempt for a published prompt, another user's attempt returns 404, and an attempt on a retired prompt opens
- [x] P9.4b Continue an unfinished attempt: when the learner already has an attempt in progress on a prompt, its page offers _Continue your attempt_ first, opening the latest one, with _Start another attempt_ beside it. One read scoped to the learner, no migration. Done when: a learner with an unfinished attempt is taken back to it, one without sees only _Start an attempt_, a completed or another learner's attempt is never offered, and a failed read still lets the learner start
- [x] P9.5 Editor: the writing workspace with the prompt alongside a responsive editor, and a toggle for the browser's spell check and autocorrect. Done when: a learner can write and edit comfortably on desktop and at 390px
- [x] P9.7 Word count: a pure word-count function and the minimum indicator from the prompt's `minimumWords`. Done when: unit tests cover counting rules and the indicator updates while typing
- [x] P9.6a Draft save endpoint: `PATCH /api/writing/attempts/[id]` with the `revision` check and a draft size limit that fits 20,000 characters (up to 60 KB of UTF-8, plus JSON escapes). The server counts the words with P9.7's function, never trusting a count from the client, and refuses to save a completed attempt (the repository gains that check). Done when: integration tests show a save based on an older revision, or on a completed attempt, gets 409 and changes nothing
- [x] P9.6b Autosave logic: a pure state machine (`src/writing/autosave.ts`), one save request, and a keeper that holds each draft in the tab's memory and saves it. Saves go 2 seconds after typing pauses and within 10 seconds while it doesn't, one at a time; after any answer but a 200, the same text and revision go again before anything newer. Nothing on screen changes. Done when: unit tests cover every answer, the resend rule, the waits and leaving
- [x] P9.6c Autosave in the editor: the editor uses P9.6b's keeper and shows Saving, Saved, Unsaved changes and Save failed under the text, with what to do when saving has stopped (session ended, changed elsewhere, finished, not found, refused). Remove P9.5's "Your text isn't saved" notice. `router.refresh()` changes neither the text nor the revision. Signing out clears the drafts kept in the tab's memory. Done when: a reload restores the last saved draft, a link clicked right after typing loses nothing, Back shows the latest text, and every state shows on the page
- [x] P9.8a Writing timer: a timer above the answer, counted from timestamps (start, pause, resume, reset), at the prompt's suggested time unless the learner picks 5–90 minutes; it stops at zero with "Time's up", is kept in the tab's memory, and never touches the draft. Done when: unit tests cover the timer logic, and expiry neither submits nor clears the draft
- [x] P9.8b Measure the writing time: the timer adds up the time every run counted, and a reset ends a run without taking it off. The attempt's timer keeper gives the writing time in whole seconds, starting from the larger of the page's `elapsedSeconds` and the tab's, so Back keeps the tab's and opening the attempt again counts nothing twice. Untimed writing adds nothing ("Not timed"). Nothing is sent yet. Done when: unit tests show a reset never lowers it, a run that ran out counts its length, and reopening with an older or the same stored time doesn't change it
- [x] P9.8c Save the writing time: each save sends `elapsedSeconds`, P9.8b's writing time when the save goes. A repeated save repeats the time it was sent with, because the server's repeat path writes nothing. A change in time alone never starts a save or counts as unsaved, also when the learner leaves. Done when: unit tests show every save carries the time, a repeat repeats the time it was sent with, and time alone neither saves nor makes the browser ask
- [x] P9.9a Attempt history: /writing/history lists every one of the learner's attempts, the most recently changed first, with status, task, words, writing time ("Not timed" when none was recorded) and when it was started and last changed, each opening its page; the dashboard links to it with View all. Done when: a learner can reopen any of their attempts from it, including those the dashboard's five don't show, and it has useful empty and error states
- [x] P9.9b Delete an attempt, the endpoint: DELETE /api/writing/attempts/[id] (same origin, session, the writing_attempt_write limit, deleteWritingAttempt scoped to the learner, whatever the attempt's status; its assessments go with it through the existing cascade, no migration) answers { deleted: true } or the same 404 as PATCH. The tab's keepers can forget an attempt's draft and timer, and a client helper deletes an attempt and forgets them after the server's own 200 or 404 only, so no later save goes and the browser stops asking; nothing calls it until P9.9c. Done when: integration tests show nobody can delete another user's attempt and that its assessments go with it, and unit tests show a forgotten draft sends nothing and stops the browser asking, and a failed delete forgets nothing
- [x] P9.9c Delete from the history: each history row gets a delete button that asks first in the existing Dialog, as an alert dialog with Cancel focused, and deletes through P9.9b's helper. A failed delete keeps the attempt and says why in the dialog. After a delete the row goes, the router refreshes, the deletion is announced and the keyboard focus moves to a place that stays. Done when: users can delete any of their own attempts from the history, a failure keeps the attempt, and the dialog, focus and announcement are checked in Chrome
- [x] P9.10a States: a 404 page inside the app shell for Writing (the global one talks about a "language item"), a Writing error boundary whose _Try again_ fetches again, and a test of the Writing Lab's failed read. No `loading.tsx` above a page that calls `notFound()`, because it would turn a 404 into a 200 (ARCHITECTURE.md §11); a unit test checks it. Done when: no prompts, no attempts and a failed save each show useful UI, a test covers the dashboard's failed read, and unknown IDs still answer 404, inside the shell
- [x] P9.10b Loading states: a skeleton where a Suspense boundary can't change a status code: `loading.tsx` for /writing/history and a Suspense boundary inside the Writing Lab's page around its recent attempts, each mirroring its rows with `Skeleton` (`role="status"`, no spinner); none above the prompt and attempt pages (404) or the libraries (307). The e2e checks that read `<main>` learn to find streamed rows. Done when: both pages show a skeleton while they load, and every 404 and 307 in the e2e suite keeps its status
- [x] P9.11 Writing HTTP tests: integration tests and a Vitest HTTP end-to-end test. The e2e setup adds its own published prompts (one Task 1, one Task 2, IDs starting `e2e-`) and removes them before and after each run, because real prompts may all be drafts and a leftover published prompt would make `pnpm content:import` refuse. Done when: a signed-in learner can create, save, reload and reopen an attempt in the `e2e/` suite
- [x] P9.12a Add Playwright: dev dependency, config that reuses the e2e learners and test prompts and runs Chromium against a production build, a CI job, and an ARCHITECTURE.md decision-log entry. Done when: one smoke test (signed-in learner opens `/writing`) passes locally and in CI
- [x] P9.12b Writing browser tests: five Playwright tests: autosave survives a reload and a link clicked right after typing, and Back then shows the latest text; the word count changes while typing, crossing the minimum is announced once and a draft already over it stays silent, and leaving with unsaved text warns; a slow older save can't overwrite newer text; running, pausing and expiring the timer never loses the draft; pressing the start button twice starts one attempt, and Back then offers to continue it, and a failed start gives it the keyboard focus back; cancelling the browser's question while signing out leaves the text and _Sign out_ usable, and a save that works while _Try now_ has the keyboard focus gives the focus to the field; the spell check button changes the field, and its choice survives a reload. Done when: all five pass in CI
- [x] P9.2b Publish the reviewed content: the owner reviews the Phase 8 content in docs/specs/phase-8-content-review.md (any time after P9.3b, and before P9.13), and the items the owner ticked are published. Done when: every prompt the owner ticked is `published` with its review recorded, `pnpm content:check` passes, and each task has at least one published prompt
- [x] P9.13 Close the phase (needs P9.2b: without published prompts the Writing Lab is empty in production): update docs (ROADMAP, decision log, DESIGN.md for the editor, timer and Task 1 visual), sync `/design-system`, complete the content review checklist, and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 10: Writing Intelligence and Assessment

Goal: Writing becomes a genuinely useful IELTS practice workspace with deterministic analysis, self-assessment and model answers.

Refined on 2026-12-22 from `.devloop/next-phase-draft.md` (DECISIONS.md, P10.0). Steps are in build order. The model-answer and page steps change `attempt-view.tsx` one at a time; the analysis steps (P10.1–P10.4b) touch no page and can run beside them.

- [x] P10.0 Kickoff: cut `phase/10-writing-assessment` from `phase/9-writing-lab` (the owner asked on 2026-12-22 not to wait for the `v0.9.0` merge), and bring in this plan through `chore/10-kickoff`. Update docs/ROADMAP.md (a Phase 10 section with its goal, scope, what isn't in it and its exit criteria), the current-phase line in CLAUDE.md, and the status lines in README.md and ARCHITECTURE.md. Done when: the docs name Phase 10 as current and the branch exists
- [x] P10.6 Criteria explained: `src/writing/criteria.ts` (pure, safe for client code) with one entry per assessment field (`taskAchievementResponse`, `coherenceCohesion`, `lexicalResource`, `grammarAccuracy`): its name for each task (Task Achievement for Task 1, Task Response for Task 2), one or two sentences on what it looks at, and a short description for each group of bands, together covering 1–9, all in Lexora's own words and never the published descriptors. Done when: unit tests show each task gets its own name and the band groups cover 1–9 with no gap or overlap; the owner reviews the wording in the phase PR
- [x] P10.8a Model answers, the read: `listWritingModelAnswers(promptId, { includeDrafts })` in a new `src/server/repositories/writing-model-answers.ts`, filtered with `visibleContentStatuses`, selecting the ID, content, intro, annotations, band and status but never the source, author or review; and a loader in `src/features/writing/` that splits paragraphs, places annotations with `locateAnnotations`, links a sense only while `getSenseSummaries` returns it, and returns null when the read fails. Done when: integration tests show published answers, drafts only with `includeDrafts`, never retired answers or another prompt's, and no link for a sense that is no longer published
- [x] P10.8b Model-answer viewer: the first Phase 10 section on the attempt page, after the answer in the single column and under the prompt from `xl`, so the editor stays in place. Each answer is a closed `<details>` with its intro, "Lexora's estimate: band 7.5" (never an official score), the paragraphs with marked phrases and the notes with their links; `DraftBadge` in local draft preview only. States: "No model answer for this prompt yet", and unavailable. Read after the attempt, so a 404 reads nothing more. Update DESIGN.md §10.3d and `/design-system`. Done when: opening and closing an answer leaves the editor's text, revision and save state unchanged, drafts appear only in local draft preview, both states show, and it works by keyboard and at 390px
- [x] P10.7a Assessment endpoint: `POST /api/writing/attempts/[id]/assessments` with same origin, session, `writing_attempt_write`, a body limit and a strict Zod body (four whole numbers in `ASSESSMENT_SCORE_RANGE`, optional trimmed notes up to `notesChars`, NUL removed, null when empty), then `addWritingAssessment`; 201 without the user ID, or PATCH's 404. Draft and completed attempts can both be assessed. Done when: integration tests show a second assessment keeps the first, both statuses are accepted, another learner gets 404, and a missing rating, 6.5, 0, 10 or an extra field gets 400
- [x] P10.7b Self-assessment on the attempt page: `self-assessment.tsx` in the new sections area, for attempts in progress and completed ones: four `NativeSelect`s named by P10.6 for the task, with what each looks at as a hint and the band groups behind a disclosure; notes; _Save assessment_; earlier assessments below, newest first. Every rating is labelled the learner's own estimate; no average and no overall band. A failed save keeps the choices; a saved one is added from the response and announced, and also triggers the refresh `draft-keeper.ts` runs after the learner leaves. Done when: learners can save assessments and see them after a reload, a failed save keeps their choices, no screen calls a rating a band score, and it works by keyboard and at 390px
- [x] P10.7c Latest estimate in the history: `listLatestWritingAssessments(userId)` (`distinct on (attempt_id)`, ratings and date only, never notes), and a third caption line on each history row with the task's own criterion names and no average; if the read fails, the rows show without it and one line says the estimates aren't available. Update DESIGN.md §10.3e. Done when: integration tests show only the latest assessment per attempt and nothing from another learner, an attempt without one shows no line, and unit tests cover the line for both tasks
- [x] P10.9a Completion endpoint: `POST /api/writing/attempts/[id]/complete` with same origin, session, `writing_attempt_write`, a 1 KB body and a strict `{ elapsedSeconds }`; `completeWritingAttempt` writes `greatest(elapsed_seconds, …)`. 200 with the attempt (no text or owner); completing again gives its first `completedAt`; an archived attempt gives 409 `attempt_finished`; otherwise PATCH's 404. Done when: integration tests show a retry keeps the first completion time, a lower time never replaces a higher one, the draft and assessments survive, a later PATCH gets 409 `attempt_finished`, and another learner gets 404
- [x] P10.9b Save, then complete (logic): a pure `settled` check in `src/writing/autosave.ts`, `whenSaved()` on the draft keeper, and `complete-attempt.ts`, which waits for it, completes nothing unsaved, sends the timer's time, gives up after 15 seconds, and forgets the draft and timer only after the server's 200. Nothing calls it yet. Done when: unit tests show a save in flight is waited for, a failed or stopped save never sends the completion, the completion carries the timer's time, and any answer other than 200 forgets nothing
- [x] P10.9c Finish an attempt: _Finish attempt_ in the answer column opens an alert dialog (P9.9c's pattern, with a primary action) saying the answer can't be changed afterwards but can still be checked, assessed, compared and deleted from the history, with the word count for information; _Finishing…_ while it saves and completes; failures stay in the dialog. On success it is announced and the page refreshes. The finished page shows the text, its writing time, the new sections and a link to start again while the prompt is visible; no delete on it. Done when: a learner can finish an attempt, it can't be edited on the page or through the API, a failed save leaves it unfinished with the text kept, and P9.12b's tests still pass
- [x] P10.1 Analysis core: `src/writing/analysis/tokens.ts`: words with `[start, end)` offsets in UTF-16 units, normalised with `normaliseTerm`, and sentence, clause and paragraph starts. ARCHITECTURE.md §5 says `writing/` may import `language/normalise`. Done when: unit tests run without a database, every token's offsets give back its exact text, and the word count equals `countWords` over P9.7's cases and the authored model answers
- [x] P10.2 Linker detection: `src/writing/analysis/linkers.ts`, pure: whole words, longest form first; a start-only linker counts only at the start of a sentence or clause ("the overall trend" isn't one); "since" before a number isn't one. Grouped by the first authored function, with the five linkers that have none (`overall`, `in-conclusion`, `in-other-words`, `to-conclude`, `to-sum-up`) under a plain heading of their own and no new enum value; overuse from 3 uses (a named constant). Done when: unit tests cover those cases, the groups, the counts and the exact text found
- [x] P10.3 Repeated vocabulary: `src/writing/analysis/repetition.ts` counts content words and two- and three-word phrases, ignoring its own list of function and stop words (search's lists stay as they are), grouping by authored item forms then a simple ending rule, from 4 uses for a word and 3 for a phrase (named constants), leaving out linkers P10.2 reported. Done when: unit tests show function words never appear, inflections count together, and each result lists its occurrences
- [x] P10.4a Suggestions: `src/server/writing/analyze.ts` runs both analyses and adds at most 3 alternatives per finding from published relations (synonym, alternative, more formal, more natural), with notes and `languageHref`, falling back to linkers of the same function; a fixed number of batched reads through `LanguageSearchRepository`; it stores and logs nothing. Done when: unit tests and one Postgres integration test show published suggestions with working links, the fallback by function, and an empty list when Lexora has none
- [x] P10.4b Analysis endpoint: `POST /api/writing/analyze` with PATCH's checks, the `writing_analyze` limit, PATCH's body limit and a strict `{ text }` of at most `draftChars`; characters are repaired without changing the text's length, so offsets match. Done when: integration tests cover 400, 401, 403 and 429, the longest allowed draft in a non-Latin script, offsets that match the text sent, no change to any attempt, and no draft text in the logs
- [x] P10.5a Analysis panel: `analysis-panel.tsx` in the new sections area; _Check my writing_ runs it (never while typing) on the text the draft keeper holds, or the stored text of a completed attempt; linkers grouped by function with overuse in words, repeated words and phrases with counts and excerpts, suggestions with links; states for checking, nothing found, no alternative yet, too many checks, signed out and failed. DESIGN.md §9.17 becomes a real section, with a `/design-system` sample. Done when: learners can check their answer and follow suggestions, the text, revision and save state are unchanged, and it works by keyboard and at 390px
- [x] P10.5b Show in draft, dismiss, out of date: _Show in draft_ selects the found text without changing it or starting a save; _Dismiss_ hides a finding for this visit; after an edit the panel says the answer has changed and offers _Check again_, never selecting stale offsets. Done when: unit tests cover the out-of-date and dismissed states and offsets after an emoji, a selection starts no save, and P9.12b's tests still pass
- [x] P10.10 Writing journey test: the HTTP e2e suite starts, saves, analyses, assesses, sees a published `e2e-` model answer, completes (a later save gets 409) and finds the attempt in the history with its estimate; `removeTestPrompts` deletes `e2e-` model answers before their prompts; it counts its `writing_attempt_write` requests. Done when: it passes against a production build twice in a row, and `pnpm content:import` still runs afterwards
- [x] P10.12 Publish the reviewed model answers (already done: P9.2b, PR #120, published all 8 with their prompts)
- [x] P10.11 Close the phase: update docs/ROADMAP.md, ARCHITECTURE.md §5, §8 (the analysis has the shape of `TextAnalyzer`; still no interface or adapter), §10 and the decision log, DESIGN.md §9.17, §10.3d and §10.3e, sync `/design-system`, complete the content review checklist, and open the phase PR with its runbook (no migration expected). Done when: CI passes and the PR is open for the owner

## Phase 11: Speaking Lab

Goal: A learner can practise all three Speaking parts, prepare with cue cards, record answers, replay them and save self-assessments.

- [x] P11.1 Speaking dashboard: replace the `/speaking` placeholder with Parts 1–3, short explanations and recent attempts. Done when: all three parts and useful empty states show
- [x] P11.2a Part 1 and Part 3 libraries: browse questions by topic; Part 3 grouped by its related Part 2 card. Done when: published questions show by part and topic, and drafts appear only in local draft preview
- [x] P11.2b Part 2 cue cards: cue cards with their topic and bullet points. Done when: published cue cards render with all their points
- [x] P11.3 Question detail and useful expressions: `/speaking/questions/[id]`, where a learner practises one question, shows published expressions grouped by `discourse_function` for its topic, with the existing language links and save button. Done when: expressions are relevant to the topic and saving works as on language pages
- [x] P11.4 Timers: Part 2 preparation (1 minute) and speaking (2 minutes) timers, built on wall-clock time and reusing the Writing timer logic. Done when: unit tests cover pause, reset and a hidden tab, and practice works without a timer
- [x] P11.5a Recording support and permission: detect `MediaRecorder` and microphone availability, and request permission only on the user's action. Done when: unsupported, denied and unavailable states each show a clear message
- [x] P11.5b Recording controls: start, stop, discard and replay. Done when: unit tests cover the recorder state machine, and a recording plays back after stopping
- [x] P11.7a Speaking attempt endpoints: `POST /api/speaking/attempts` (with an optional audio reference) and `PATCH` and `DELETE /api/speaking/attempts/[id]`. Ratings are all four or none, and on an edit the last save wins. Done when: integration tests cover saving, editing, deleting, ownership, validation and limits, and a partial set of ratings gets 400
- [x] P11.6a Local audio storage: save recordings in IndexedDB under a random key, then save the attempt with that key (the audio reference is fixed when the attempt is created, so the recording is stored first). Done when: audio survives navigation and reload in the same browser
- [x] P11.7b Self-assessment UI: rate fluency, vocabulary, grammar and pronunciation, add notes, and save the attempt with or without a recording. Done when: users can save and change an assessment, and the UI labels ratings as self-assessed
- [x] P11.8 Speaking history: `/speaking/history` and `/speaking/attempts/[id]` to open, replay where audio remains, edit and delete; deleting also removes the recording from this browser, after a success or a 404. Done when: users can manage only their own attempts, and a deleted attempt leaves no recording behind in the browser
- [x] P11.6b Storage failures: missing audio, quota errors and cleared browser data. Done when: each shows a recovery path, and the attempt stays usable without its audio
- [x] P11.9 Optional transcription: Web Speech API transcription where supported, editable, with a note that the browser may process speech externally. Done when: unsupported browsers keep every other feature
- [x] P11.10 Speaking tests: integration tests, an HTTP e2e test (with its own published test questions, as in P9.11), and one Playwright test that records with Chrome's fake media stream (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`), saves, reloads and replays the attempt. Done when: all pass in CI
- [x] P11.11 Close the phase: update docs (including DESIGN.md for timers and the recorder), sync `/design-system`, complete the content review checklist (Speaking questions), and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 12: Unified Progress and Learning Integration

Goal: Lexora presents a unified picture of vocabulary, Writing and Speaking development without introducing a duplicate learning or scoring engine.

- [x] P12.1 Progress metrics and overview repository: define each metric with its source table (the Phase 7 learning state for vocabulary), then implement the overview query. Done when: the definitions are written in ARCHITECTURE.md and integration tests show the overview returns the user's real activity
- [x] P12.2 Writing progress queries: attempts, task breakdown and self-assessment history. Done when: integration tests cover each query
- [x] P12.3 Speaking progress queries: attempts, part breakdown and self-assessment history. Done when: integration tests cover each query
- [x] P12.4 Progress page: replace the `/progress` placeholder with numbers and lists, move it from `HIDDEN_NAV` into the navigation, and give new learners first-use guidance. Done when: users see vocabulary, Writing and Speaking summaries, and a new learner sees how to start
- [x] P12.5 Activity history: recent learning and practice in time order. Done when: the list shows real events from saves, reviews and attempts
- [x] P12.6 One small trend: at most one small trend on Progress, as token-styled SVG with no charting library, shown only when it has 3 or more data points; no streaks. Done when: unit tests show it is hidden below 3 points, and it never presents self-assessment as an official score
- [x] P12.7 Continue your draft on Home: inside the existing overview, one "Continue your draft" entry linking to the learner's most recent unfinished attempt (a Writing attempt still in `draft`, or a Speaking attempt saved without its self-assessment), shown only if that attempt was last updated in the past 14 days; no quick-action buttons (decision #94). Done when: integration tests show it appears only for an unfinished attempt from the last 14 days, picks the most recent one, and Home's p95 stays within its 50 ms budget
- [x] P12.8 Isolation tests: one user's attempts and metrics never appear for another user. Done when: integration tests prove it for every Progress query and the Home entry
- [x] P12.9 Close the phase: update docs, sync `/design-system`, complete the content review checklist, and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 13: Production QA, Polish and Portfolio Release

Goal: Lexora becomes a stable, polished and demonstrable portfolio project with reliable core flows and clear documentation.

- [x] P13.1 Routes and placeholders: check every public, authentication and signed-in route for broken links and leftover placeholder content, and fix what is found. Done when: no route shows a placeholder or a broken link
- [x] P13.2 Responsive pass: check critical routes at 390, 430, 768, 1024, 1280 and 1440px and fix overflow. Done when: no unintended horizontal overflow remains
- [x] P13.3 Keyboard and accessibility pass: navigation, forms, dialogs, editor, timers and recorder with a keyboard, contrast and reduced motion. Done when: every control is reachable and labelled, and found issues are fixed
- [x] P13.4 Failure handling: loading, error and empty states, interrupted saves and unavailable recordings. Done when: each failure is handled without silent data loss
- [x] P13.5 Security pass: session, ownership, same-origin, Zod validation and rate limits on every learner-owned operation, including oversized and repeated requests, plus a Content-Security-Policy. Done when: integration tests cover each endpoint's refusals, and every page works under the policy with the public pages still static
- [x] P13.6 Indexes and performance: indexes and pagination for the common Writing, Speaking and Progress queries. Done when: query plans use the indexes and page loads meet the project's budgets
- [x] P13.7 Dependency review: review production dependency advisories. Done when: actionable findings are fixed or documented
- [x] P13.8 Full suite: unit, integration, database, HTTP e2e and Playwright checks in CI. Done when: CI passes, with any local-only Windows failures explained
- [x] P13.9 Landing page: present the complete product, not only the original vocabulary features. Done when: the landing page shows Writing, Speaking and Progress accurately
- [x] P13.10 Documentation: README, ARCHITECTURE.md, setup, environment variables, testing and release procedures. Done when: a new developer can set up and run everything from the docs
- [x] P13.11 Portfolio material: screenshots, feature descriptions, an architecture diagram and a short case study. Done when: the material is ready to share
- [x] P13.12 Release: complete the content review checklist and open the phase PR with a release runbook that includes the production smoke test (discovery, saving, practice, Writing, Speaking) and a learner-data integrity check. Done when: CI passes and the PR is open; the owner merges, tags and runs the smoke test

## Phase 14: Test-Database Safety

Goal: the test suite can never write to a production database, and test runs leave no temporary databases behind. Added by the owner on 23 December 2026, after 27 leftover test databases were found on the production Neon server.

- [x] P14.0 Plan: the replan after Phase 13, the stale draft and handoff note removed, and this phase added. Done when: the plan files describe Phase 14
- [x] P14.1 No remote override for tests: `test/setup.ts` refuses any non-local `DATABASE_URL`, even when `LEXORA_ALLOW_REMOTE_DB` is set; migrations and `content:import` keep their override. Done when: a test shows the suite refuses a remote URL with the override set, and the README and ARCHITECTURE say so
- [x] P14.2 Temporary databases: `createTempDatabase` refuses a non-local server itself, and a test run first drops `lexora_it_` databases older than the run, on the local database only. Done when: tests cover both, and a run that is interrupted leaves nothing behind for the next
- [x] P14.3 Cleanup that finishes: the `afterAll` hooks that time out on a slow local database (`account-email.integration`, `language-page.integration`) get the time they need or do less. Done when: both suites pass locally three runs in a row, and CI passes
- [x] P14.4 Close the phase: release runbook (no migration, no content import), the phase PR into `main` for the owner. Done when: CI passes on the phase PR

## Phase 15: Practice Types

Goal: Practice gains three new kinds of exercise generated deterministically from published content (choose the word for a blank, correct the sentence, which is more formal) and preposition and collocation drills over due meanings. Every answer is checked on the server and recorded through the existing review card and `review_log`, so it moves the Leitner schedule and feeds mistake evidence. No AI, no new table; one migration adds enum values. Chosen by the owner on 23 December 2026 from the outline "Practice: more exercise types"; the owner approved the migration, due-only drills, the formal-only register exercise and a review worksheet the same day.

- [x] P15.0 Kickoff: Phase 15 in docs/ROADMAP.md (the outline moved out of "Planned"), CLAUDE.md, README and ARCHITECTURE status, this section, and DECISIONS. Done when: the docs name Phase 15 as current and `pnpm format:check` passes
- [x] P15.1a Coverage audit: count, with the real generator rules, the senses and exercises each proposed type can make from published content (blanks with an authored wrong answer, mistakes usable for typed correction, `more_formal` writing examples, collocation-linked blanks, single-type senses that gain a second type). Done when: `docs/specs/phase-15-practice-types.md` has the table
- [x] P15.1b Phase spec: for each type its source, id, blank, options and order, acceptance, recognised mistakes, feedback and skips; its place in the rotation; the drills; the migration; API, UI, keyboard and accessibility; tests; release order; what stays out (spec §40: hints, early review, test-date cap, intervals over 30 days, authored distractors, typed collocate recall). Done when: the spec is complete and consistent with the owner's decisions
- [x] P15.2 Migration `0011`: `review_exercise_type` gains `term_choice`, `preposition_choice`, `correction`, `register`; `answer_match` gains `option`; `PRACTICE_BLANKS` / `practice_blank` gain the new blank kinds. Done when: it applies to a fresh database and to one with review data, and a log row with each new value can be inserted
- [x] P15.3 Choice key: the `choice` exercise key carries 2–4 options (`a`–`d`) with an optional authored mistake per wrong option; `evaluateAnswer` handles them, a wrong option without a mistake is match `option`. Done when: existing `mistake` exercises are unchanged (their tests and the inventory pass without edits) and new unit tests cover 3–4 options and unknown ids
- [x] P15.4 Practice material: examples carry `collocationId`; senses carry `register` partners (published senses of published items). Done when: database and content material are equal and the four-statement budget tests pass unchanged
- [x] P15.5a Generator, choose the word (`term_choice:` / `preposition_choice:`): the blank's answer plus 1–3 authored wrong answers in a deterministic order, skipped without one or when a distractor is accepted. Done when: unit tests cover option truth, order and skips
- [x] P15.5b Generator, correct the sentence (`correction:<mistake id>`): typed; `right` accepted with the usual normalisation, the unchanged `wrong` text is that authored mistake. Done when: unit tests cover acceptance, the authored mistake and unrecognised text
- [x] P15.5c Generator, which is more formal (`register:<partner>`): from authored `more_formal` relations only, asked on both senses' cards, the formal sense always right, the relation's note as feedback. Done when: unit tests show only authored relations produce it
- [x] P15.6a UI, choose-the-word body (2–4 options, number keys). Done when: keyboard-only use works, 390 px fits, `/design-system` shows a labelled sample
- [x] P15.6b UI, correction body (prefilled field, Reset, Enter checks, wrong → right feedback). Done when: keyboard-only use works and Reset restores the text
- [x] P15.6c UI, register body and per-type heading, hint and error wording. Done when: every type has its wording and `/design-system` shows all six
- [x] P15.7a Server answer path: new `exerciseId` prefixes, prompts that don't give the answer away, feedback for each type. Done when: request and feedback tests cover each type and refuse unknown ids
- [x] P15.7b Turn the new types on in the rotation, the inventory and `content:check --practice`. Done when: the pinned inventory test passes with the new numbers
- [x] P15.7c Integration and e2e for the rotation. Done when: `pnpm test` and the HTTP e2e suite pass
- [x] P15.8 Mistake evidence and focus for the new types. Done when: a mistake made twice in a new type is surfaced, asked again and resolved
- [x] P15.9a Drills, server: optional `focus` (`prepositions` / `collocations`) over due senses only, in selection's order, checked on answer. The drill list is built by `generateExercises` with a filter, so `turn` comes from the drill list's own length, and the answer path rebuilds exactly the same list from the request's `focus` (falling back to the default rotation would grade an option id against a different text); the same holds for `mistakeFocus` in P15.8. Done when: integration tests show nothing that isn't due is offered and a mismatched focus is refused
- [x] P15.9b Drills, UI: `/practice?focus=` links, empty state, focus kept by "Review 5 more". Done when: keyboard and 390 px checks pass
- [x] P15.10 HTTP e2e for each new type and a drill. Done when: it passes twice in a row against a production build
- [x] P15.11 Browser tests: keyboard-only runs of each new type, announcements, focus, no sideways scroll. Done when: they pass locally and in CI
- [x] P15.12 Docs: DESIGN, ARCHITECTURE (exercise list, decision log), `content/README.md`, ROADMAP. Done when: the docs describe the built product
- [x] P15.13 Review worksheet of every generated choice set and register pair, for the owner to tick or reject; rejections become `practice.exclude` or mistake edits. Done when: the worksheet is ready (the owner's review gates the release)
- [x] P15.14 Close the phase: release runbook (release Phase 14 first; migration 0011 on Neon before the label; content import if P15.13 changed content; smoke test; data check) and the phase PR. Done when: CI passes on the phase PR

## Phase 16: Dark Mode

Goal: every page has a dark theme that is as calm and readable as the light one, chosen by the device or by the learner, with no flash on load. Tokens and UI only: no migration, no content change and no new dependency. Chosen by the owner on 23 December 2026 from the replan after Phase 15 (SPEC → F. Dark mode).

- [x] P16.0 Kickoff: the replan after Phase 15 applied (Phases 14 and 15 marked released, their release records, the release-order warning, DECISIONS), this section, and SPEC → F. Done when: the docs name Phase 16 as current and `pnpm format:check` passes
- [x] P16.1 Learner-data check: a read-only `counts` command in `scripts/production-db.sh` (users, saved senses, review cards, review answers, Writing and Speaking attempts, migrations). Done when: it prints the counts of a local database in a read-only transaction and never asks to change anything; the owner runs it on production later
- [x] P16.2 Dark tokens: a dark value for every colour token under `.dark`, with tokens for the dialog overlay and the shadows; the primitives' own `dark:` colours removed; DESIGN §3.9 and `/design-system`. Done when: a test checks every text and control pair in both themes against its WCAG minimum
- [x] P16.3 Theme choice, engine: device, light or dark in `localStorage`; applied before the first paint; follows the device and other tabs; signed-in pages allow the one inline script by its hash. Done when: tests cover the choice, the script and its hash, and the policy is otherwise unchanged
- [x] P16.4 Appearance control: in Settings, and in the public footer for visitors. Done when: it works by keyboard, names its state, and the choice survives a reload
- [x] P16.5 Every page in both themes: a look at each at 390 and 1280 px, fixes, and a browser test of the theme (no flash, choice kept, contrast on the real pages). Done when: the browser suite passes locally and in CI
- [x] P16.6 Close the phase: docs, release runbook (no migration, no content import) and the phase PR into `main` for the owner. Done when: CI passes on the phase PR

## Phase 17: Polish Follow-ups

Goal: the three faults Phase 16 logged are fixed, each with a test that would catch it again, so every page keeps the project's own rules: colour is never the only signal, nothing scrolls sideways from 320px, and no page shows the wrong theme for an instant. UI only: no migration, no content change and no new dependency. Chosen by the owner on 24 December 2026 from the replan after Phase 16.

- [x] P17.0 Kickoff: the replan after Phase 16 applied (Phase 16 marked released with its release record, the stale #187 note, the status lines, DECISIONS) and this section. Done when: the docs name Phase 17 as current and `pnpm format:check` passes
- [x] P17.1 Selected state beyond colour: the segmented tabs (`ui/tabs`, default variant) and the Focus choice in Settings mark the selected option with something besides its fill and text colour, as ThemeChoice's tick does; an audit of every other control that can be selected, pressed or current (filter chips, choice options, toggles, navigation) fixes any that rely on colour alone; DESIGN and `/design-system` updated. Done when: DESIGN lists each such control with its non-colour signal, and a test checks the fixed ones
- [x] P17.2 No sideways scroll at 320px: the signed-out header fits a 320px screen (DESIGN §5.4 promises no horizontal page scroll from 320px). Done when: a browser test opens every page in `e2e/browser/pages.ts` at 320px, finds no sideways scroll, and failed on the old header
- [x] P17.3 The chosen theme on the error pages: the signed-in "page not found" and the page that replaces the root layout when it fails (`global-error.tsx`) start in the chosen theme, with the Content-Security-Policy no weaker. Done when: a browser test with Dark chosen finds both dark before React runs, or the step logs why that can't hold and what it does instead
- [x] P17.4 Close the phase: docs, release runbook (no migration, no content import) and the phase PR into `main` for the owner. Done when: CI passes on the phase PR

## Phase 18: More Task 2 Practice

Goal: a learner who writes regularly doesn't run out of Task 2 questions, and can practise one essay type at a time. The library grows from 12 prompts to 24, and to 30 once the owner approves the six still in draft, and `/writing/task-2` filters by essay type as well as topic. One migration and one content import; no new dependency. Chosen by the owner on 24 December 2026 from the replan after Phase 17.

- [x] P18.0 Kickoff: the replan after Phase 17 applied (Phase 17 marked released with its release record, the status lines, DECISIONS) and this section. Done when: the docs name Phase 18 as current and `pnpm format:check` passes
- [x] P18.1 No blocked `eval`: Zod no longer tests for `eval` in the browser, so no page makes the Content-Security-Policy refuse anything. Done when: the browser quality test also fails on any policy violation, it failed on the old code, and the policy is unchanged
- [x] P18.2 Essay type as data: `essay_type` (opinion, discussion, benefits and drawbacks, problems and solutions, two-part) is required on Task 2 prompts and refused on Task 1; migration `0012` adds it to `writing_prompts`, allowing prompts imported before it; the importer writes it; the 12 existing prompts have theirs; `content:check` also checks that a prompt uses its type's standard instruction. Done when: the migration applies to a fresh database and to one that holds prompts, and tests cover the rules
- [x] P18.3 Filter by essay type on `/writing/task-2`, combined with the topic filter, with one URL per view and the type on each prompt's card and page. Done when: it works by keyboard and at 320px, a view with no prompts says so, and Task 1 is unchanged
- [x] P18.4 Eighteen new Task 2 prompts, original, as drafts: each essay type reaches six, across the ten topics and three levels. Done when: `pnpm content:check` passes and none repeats an existing prompt's question
- [x] P18.5 Review worksheet: the 18 prompts in full, with a checkbox each, for the owner. Done when: `docs/specs/phase-18-content-review.md` is ready
- [x] P18.6 Publish the prompts the owner ticked, with the review recorded (waits for the owner). Done when: every ticked prompt is `published` and `pnpm content:check` passes
- [x] P18.7 Close the phase: docs, release runbook (migration `0012`, then the content import, both before the label) and the phase PR into `main` for the owner. Done when: CI passes on the phase PR

## Phase 19: Word Order

Goal: Practice gains an exercise that puts the words of a published example in order. It is asked only for examples marked as having one natural order, checked on the server and recorded like every other type. No AI and no new sentences; one migration and one content import. Chosen by the owner on 24 December 2026. Specification: [phase-19-word-order.md](../docs/specs/phase-19-word-order.md).

- [x] P19.0 Kickoff: Phase 18's release recorded, this section, the specification and the status lines. Done when: the docs name Phase 19 as current and `pnpm format:check` passes
- [x] P19.1 Data: migration `0013` (`word_order`, `examples.practice_order`), `practice.order` in the content schema with its checks, the importer, and the sentences marked, with their worksheet. Done when: the migration applies to a fresh database and to one with review data, and `content:check` refuses a sentence the exercise can't show
- [x] P19.2 Exercise: generator, answer check, feedback, screen and wording, in the rotation. Done when: unit, integration, HTTP and browser tests cover it, it works by keyboard alone and at 320px, and the inventory is pinned
- [x] P19.3 Close the phase: docs, release runbook and the phase PR into `main` for the owner. Done when: CI passes on the phase PR

## Phase 20: Task 1 Maps

Goal: Task 1 gains map prompts: two maps of one place at two times, drawn from data. Chosen by the owner on 24 December 2026, after Phase 19. Built on a branch cut from Phase 19's, so it is released after it.

- [x] P20.0 Kickoff: the [specification](../docs/specs/phase-20-task-1-maps.md) and the steps below. No migration is needed
- [x] P20.1 Map data and its drawing: the `map` visual, its content checks, the table in words, tokens and docs. Done when: every name fits at 320px in both themes and tests cover the checks
- [x] P20.2 Four original map prompts as drafts, with a [worksheet](../docs/specs/phase-20-content-review.md) for the owner. Done when: `pnpm content:check` passes and the pictures match the summaries
- [x] P20.3 Publish what the owner approved, and close the phase: docs, [release runbook](../docs/specs/phase-20-release-runbook.md) and the phase PR into `main`. Done when: CI passes on the phase PR
- [x] P20.4 Record the releases of Phases 19 and 20 in the runbooks and status lines. Done when: the docs name `v0.20.0` as the latest release

## Phase 21: Common Mistakes in the Writing Check

Goal: _Check my writing_ points out mistakes Lexora publishes in the learner's own text, with the correction and the reason. Correct English is never flagged knowingly, so each pattern is chosen by hand. No AI and no new page; one migration and one content import. Chosen by the owner on 25 December 2026. Specification: [phase-21-common-mistakes.md](../docs/specs/phase-21-common-mistakes.md).

- [x] P21.0 Kickoff: this section, the specification and the status lines
- [x] P21.1 Data: migration `0014`, `check` in the content schema with its checks, and the importer. Done when: the migration changes no existing row and `content:check` refuses a pattern that matches correct text
- [x] P21.2 Patterns chosen and tried by a second reader, with a worksheet. Done when: no pattern has a known correct sentence
- [x] P21.3 The analysis and the first list in the panel. Done when: unit, integration, HTTP and browser tests cover it, by keyboard and at 320px
- [x] P21.4 Close the phase: docs, [release runbook](../docs/specs/phase-21-release-runbook.md) and the phase PR into `main` for the owner. Done when: CI passes on the phase PR

## Phase 22: Transcript Check

Goal: a learner can check a Speaking transcript for common mistakes, linking words and repetition, with the check the Writing Lab has. No AI, no migration and no content import. Chosen by the owner on 26 December 2026. Specification: [phase-22-transcript-check.md](../docs/specs/phase-22-transcript-check.md).

- [x] P22.0 Kickoff: this section, the specification and the status lines
- [x] P22.1 The check's panel moves to `src/components/analysis/`, shared by both labs. Done when: the writing check's tests pass unchanged but for paths and one message
- [x] P22.2 _Check my transcript_ on a question's page and a saved attempt's page. Done when: tests cover it by keyboard and at 320px
- [x] P22.3 Close the phase: docs, [release runbook](../docs/specs/phase-22-release-runbook.md) and the phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P22.4 Record the release in the runbook and the status lines. Done when: the docs name `v0.22.0` as the latest release

## Phase 23: Compare Your Answers

Goal: a learner who answers a Speaking question again sees their answers side by side. No AI, no migration and no content import. Chosen by Claude Code on 27 December 2026, after the owner asked to go on to the next phases. Specification: [phase-23-compare-answers.md](../docs/specs/phase-23-compare-answers.md).

- [x] P23.0 Kickoff: this section, the specification and the status lines
- [x] P23.1 The comparison on a saved attempt's page. Done when: unit, integration, page and browser tests cover it, by keyboard and at 320px
- [x] P23.2 The [release runbook](../docs/specs/phase-23-release-runbook.md). Done when: it lists what the owner reads, runs and checks
- [x] P23.3 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P23.4 Record the release in the runbook and the status lines. Done when: the docs name `v0.23.0` as the latest release

## Phase 24: Compare Your Essays

Goal: a learner who answers a Writing prompt again sees their finished answers side by side. No AI, no migration and no content import. The owner chose "Smaller phases first" on 27 December 2026; Claude Code picked this one. Specification: [phase-24-compare-writing.md](../docs/specs/phase-24-compare-writing.md).

- [x] P24.0 Kickoff: this section, the specification and the status lines
- [x] P24.1 The comparison on a completed attempt's page, with one table for both labs. Done when: integration, page and browser tests cover it, by keyboard and at 320px
- [x] P24.2 The [release runbook](../docs/specs/phase-24-release-runbook.md). Done when: it lists what the owner reads, runs and checks
- [x] P24.3 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P24.4 Record the release in the runbook and the status lines. Done when: the docs name `v0.24.0` as the latest release

## Phase 25: More Model Answers

Goal: a model answer for every kind of Task 1 question, and on more Task 2 topics. Content only. The owner said "Yes, model answers" on 27 December 2026. Specification: [phase-25-model-answers.md](../docs/specs/phase-25-model-answers.md).

- [x] P25.0 Kickoff: this section, the specification and the status lines
- [x] P25.1 Nine draft model answers and the [review worksheet](../docs/specs/phase-25-content-review.md). Done when: `pnpm content:check` passes and a second pass has compared every Task 1 claim with the data
- [x] P25.2 Owner: read the worksheet and say which answers are ready
- [x] P25.3 Publish the approved answers and write the [release runbook](../docs/specs/phase-25-release-runbook.md). Done when: only approved answers are `published`
- [x] P25.4 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P25.5 Record the release and the content import. The import finished on 28 December 2026 ([record](../docs/specs/phase-25-release-runbook.md#7-release-record-28-december-2026))

## Phase 26: Expressions You Used

Goal: a saved Speaking answer shows which of the question's useful expressions the learner used. No AI, no migration and no content import. The owner said "you can start building that" on 27 December 2026, while Phase 25 waits for the owner's review; Claude Code picked this one. Specification: [phase-26-expressions-used.md](../docs/specs/phase-26-expressions-used.md).

- [x] P26.0 Kickoff: this section, the specification and the status lines
- [x] P26.1 The expressions used, on a saved attempt's page. Done when: unit, integration, page and browser tests cover it, at 320px too
- [x] P26.2 The [release runbook](../docs/specs/phase-26-release-runbook.md). Done when: it lists what the owner reads, runs and checks
- [x] P26.3 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P26.4 Record the release in the runbook and the status lines. Done when: the docs name `v0.26.0` as the latest release

## Phase 27: Preposition Check

Goal: the check of essays and transcripts finds more wrong prepositions and shows the right one. No AI, no migration. The owner chose "Preposition check" on 28 December 2026. Specification: [phase-27-preposition-check.md](../docs/specs/phase-27-preposition-check.md).

- [x] P27.0 Kickoff: this section, the specification and the status lines
- [x] P27.1 Look for more published mistakes, add new ones, and show how the word is used. Done when: `content:check` passes, a second reader has tried to write correct sentences the patterns flag, and unit, page and integration tests cover it
- [x] P27.2 The owner reviews the 19 new mistakes ([worksheet](../docs/specs/phase-27-content-review.md))
- [x] P27.3 Apply the review and write the [release runbook](../docs/specs/phase-27-release-runbook.md). Done when: only approved mistakes are left
- [x] P27.4 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P27.5 Record the release and the content import ([record](../docs/specs/phase-27-release-runbook.md#7-release-record-28-december-2026))

## Phase 28: Speaking Model Answers

The specification is [docs/specs/phase-28-speaking-model-answers.md](../docs/specs/phase-28-speaking-model-answers.md).

- [x] P28.0 Kickoff: this section, the specification and the status lines
- [x] P28.1 Format, checks, table (migration 0015) and import. The owner agreed to the new table on 28 December 2026. Done when: `content:check` rejects each broken rule in a test, and an integration test imports, updates and retires an answer
- [x] P28.2 The section on a saved attempt's page. Done when: unit and page tests cover answers, none, and a failed read, and it works by keyboard and at 320px
- [x] P28.3 Ten draft answers and the [review worksheet](../docs/specs/phase-28-content-review.md)
- [x] P28.4 The owner reviews the ten answers ([worksheet](../docs/specs/phase-28-content-review.md))
- [x] P28.5 Publish what is approved (all ten), and write the [release runbook](../docs/specs/phase-28-release-runbook.md)
- [x] P28.6 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P28.7 Record the release, the migration and the content import ([record](../docs/specs/phase-28-release-runbook.md#8-release-record-28-december-2026))

## Phase 29: More Speaking Model Answers

The specification is [docs/specs/phase-29-more-speaking-answers.md](../docs/specs/phase-29-more-speaking-answers.md).

- [x] P29.1 The plan, ten draft answers and the [review worksheet](../docs/specs/phase-29-content-review.md)
- [x] P29.2 The owner reviews the ten answers ([worksheet](../docs/specs/phase-29-content-review.md))
- [x] P29.3 Publish what is approved (all ten), and write the [release runbook](../docs/specs/phase-29-release-runbook.md)
- [x] P29.4 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P29.5 Record the release and the content import ([record](../docs/specs/phase-29-release-runbook.md#7-release-record-29-december-2026))

## Phase 30: The Last Speaking Model Answers

The specification is [docs/specs/phase-30-last-speaking-answers.md](../docs/specs/phase-30-last-speaking-answers.md).

- [x] P30.1 The plan, 15 draft answers and the [review worksheet](../docs/specs/phase-30-content-review.md)
- [x] P30.2 The owner reviews the 15 answers ([worksheet](../docs/specs/phase-30-content-review.md))
- [x] P30.3 Publish what is approved (all 15), and write the [release runbook](../docs/specs/phase-30-release-runbook.md)
- [x] P30.4 The phase PR into `main` for the owner. Done when: CI passes on the phase PR
- [x] P30.5 Record the release and the content import ([record](../docs/specs/phase-30-release-runbook.md#7-release-record-29-december-2026))

## Phase 31: Reading Lab

The plan is [docs/specs/phase-31-reading-lab.md](../docs/specs/phase-31-reading-lab.md).

- [x] P31.0 The plan, the owner's decisions and the SPEC.md edits
- [x] P31.1 The passage format, its checks, the two tables (migration 0016) and the import
- [x] P31.2 The Reading Lab page and the page of a passage
- [x] P31.3 The attempt: passage beside questions, and answers that save themselves
- [x] P31.4 Checking, the score, the reasons and the evidence
- [x] P31.5 History and deleting
- [x] P31.6 Three draft passages, the blind test and the [review worksheet](../docs/specs/phase-31-content-review.md) (done before P31.2)
- [x] P31.7 The owner reviews the passages (all three approved)
- [x] P31.8 Publish what is approved, and write the [release runbook](../docs/specs/phase-31-release-runbook.md)
- [x] P31.9 The phase PR into `main`, then the [release record](../docs/specs/phase-31-release-runbook.md#8-release-record-30-december-2026)

## Phase 32: Language from the Passage

The plan is [docs/specs/phase-32-passage-language.md](../docs/specs/phase-32-passage-language.md).

- [x] P32.0 The plan, the owner's decisions and the SPEC.md line
- [x] P32.1 The format, its checks, the column (migration 0017) and the import
- [x] P32.2 The 24 draft links and the [review worksheet](../docs/specs/phase-32-content-review.md)
- [x] P32.3 The list on a checked attempt, with saving
- [x] P32.4 The owner reviews the links (all 24 approved)
- [x] P32.5 Remove what is refused (nothing), and write the [release runbook](../docs/specs/phase-32-release-runbook.md)
- [ ] P32.6 The phase PR into `main`, then the release record

## Phase 33: Reading Time and Progress

The plan is [docs/specs/phase-33-reading-progress.md](../docs/specs/phase-33-reading-progress.md). It is built on top of Phase 32, and released after it.

- [x] P33.0 The plan, the owner's decisions and the SPEC.md lines
- [x] P33.1 Reading in Progress
- [x] P33.2 An unfinished passage on Home
- [x] P33.3 The column (migration 0018), and saving the time
- [x] P33.4 The timer on the attempt, and the time in the result
- [x] P33.5 The release runbook and the rehearsal
- [ ] P33.6 After Phase 32's release: the phase PR into `main`, then the release record

## Phase 34: More Question Types

The plan is [docs/specs/phase-34-question-types.md](../docs/specs/phase-34-question-types.md). It is built on top of Phase 33, and released after it.

- [x] P34.0 The plan, the owner's decisions and the SPEC.md line
- [x] P34.1 The four types in the content format, its checks and the marking
- [x] P34.2 Yes / No / Not Given and summary completion on the pages
- [x] P34.3 The two matching types, the paragraph letters and the way to a paragraph
- [x] P34.4 Two draft passages with their links, the blind test and the review worksheet
- [x] P34.5 The owner's review
- [x] P34.6 Publish what is approved, and the release runbook with its rehearsal
- [ ] P34.7 After Phase 33's release: the phase PR into `main`, then the release record

## Phase 35: Full Reading Practice

The plan is [docs/specs/phase-35-full-reading-practice.md](../docs/specs/phase-35-full-reading-practice.md). It is built on top of Phase 34, and released after it.

- [x] P35.0 The plan, the owner's decisions and the SPEC.md line
- [x] P35.0b The shorter release: its rehearsal for Phases 32 to 34, and the runbooks
- [x] P35.1 Tests in the content format, and migration 0019
- [ ] P35.2 Starting, saving and handing in a sitting on the server
- [ ] P35.3 The sitting's page: the clock, the three passages and questions 1 to 40
- [ ] P35.4 The result, and sittings in the history, Progress and Home
- [ ] P35.5 Three draft passages with their links, the blind test and the review worksheet
- [ ] P35.6 The owner's review
- [ ] P35.7 Publish what is approved, and the release steps with their rehearsal
- [ ] P35.8 After Phase 34's release: the phase PR into `main`, then the release record
