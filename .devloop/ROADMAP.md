# ROADMAP

Imported from `.devloop/chatgpt-plan.md` on 2026-12-14. The plan's Phases 1–6 continue the project's history as Phases 8–13 (Phase 7 is the last released phase, `v0.7.0`). Every change to the plan is logged in `.devloop/DECISIONS.md`.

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
- [ ] P9.6a Draft save endpoint: `PATCH /api/writing/attempts/[id]` with the `revision` check and a draft size limit that fits 20,000 characters (up to 60 KB of UTF-8, plus JSON escapes). The server counts the words with P9.7's function, never trusting a count from the client, and refuses to save a completed attempt (the repository gains that check). Done when: integration tests show a save based on an older revision, or on a completed attempt, gets 409 and changes nothing
- [ ] P9.6b Autosave client: debounced saves with Saving, Saved, Unsaved changes and Save failed states, retry, and a warning before leaving with unsaved text (P9.5's, compared with the last saved text). Remove P9.5's "Your text isn't saved" notice. `router.refresh()` doesn't change text already in the editor. Done when: unit tests cover the save state machine, and a reload restores the last saved draft
- [ ] P9.8 Writing timer: a wall-clock-based timer (start, pause, resume, reset) kept separate from saved `elapsedSeconds`. Done when: unit tests cover the timer logic, and expiry neither submits nor clears the draft
- [ ] P9.9 Attempt history: `/writing/history` lists the learner's attempts with status, task and dates, and lets them delete one after a confirmation (`DELETE /api/writing/attempts/[id]`; its assessments go with it). Add a "View all" link from the dashboard. Done when: users can reopen or delete any of their own attempts, and integration tests show nobody can delete another user's
- [ ] P9.10 States: loading, empty and error states across the Writing pages, and a 404 page inside the app shell for Writing (the global one talks about a "language item"). No `loading.tsx` above a page that calls `notFound()`, because it would turn a 404 into a 200 (ARCHITECTURE.md §11). Done when: no prompts, no attempts and a failed save each show useful UI, a test covers the dashboard's failed read, and unknown IDs still answer 404
- [ ] P9.11 Writing HTTP tests: integration tests and a Vitest HTTP end-to-end test. The e2e setup adds its own published prompts (one Task 1, one Task 2, IDs starting `e2e-`) and removes them before and after each run, because real prompts may all be drafts and a leftover published prompt would make `pnpm content:import` refuse. Done when: a signed-in learner can create, save, reload and reopen an attempt in the `e2e/` suite
- [ ] P9.12a Add Playwright: dev dependency, config that reuses the e2e learners and test prompts and runs Chromium against a production build, a CI job, and an ARCHITECTURE.md decision-log entry. Done when: one smoke test (signed-in learner opens `/writing`) passes locally and in CI
- [ ] P9.12b Writing browser tests: five Playwright tests: autosave survives a reload, the word count changes while typing, crossing the minimum is announced once and a draft already over it stays silent, and leaving with unsaved text warns; a slow older save can't overwrite newer text; running, pausing and expiring the timer never loses the draft; pressing the start button twice starts one attempt, and Back then offers to continue it, and a failed start gives it the keyboard focus back; the spell check button changes the field, and its choice survives a reload. Done when: all five pass in CI
- [ ] P9.2b Publish the reviewed content: the owner reviews the Phase 8 content in docs/specs/phase-8-content-review.md (any time after P9.3b, and before P9.13), and the items the owner ticked are published. Done when: every prompt the owner ticked is `published` with its review recorded, `pnpm content:check` passes, and each task has at least one published prompt
- [ ] P9.13 Close the phase (needs P9.2b: without published prompts the Writing Lab is empty in production): update docs (ROADMAP, decision log, DESIGN.md for the editor, timer and Task 1 visual), sync `/design-system`, complete the content review checklist, and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 10: Writing Intelligence and Assessment

Goal: Writing becomes a genuinely useful IELTS practice workspace with deterministic analysis, self-assessment and model answers.

- [ ] P10.1 Analysis core: a pure `src/writing/` module that tokenises a draft with word and phrase boundaries. Its number of words is the same as `countWords` (P9.7). Done when: unit tests run without a database, and one holds the two counts equal
- [ ] P10.2 Linker detection: find published linkers in a draft and group them by their `discourse_function`, flagging overused ones. Five linkers have no function (`overall`, `in-conclusion`, `in-other-words`, `to-conclude`, `to-sum-up`): show them under a plain heading of their own, with no new enum value. Done when: unit tests show correct boundaries, categories and repetition counts
- [ ] P10.3 Repeated vocabulary: count repeated content words and phrases, ignoring function and stop words. Done when: unit tests show common words don't flood the results
- [ ] P10.4 Analysis endpoint: `POST /api/writing/analyze` with size and rate limits, returning findings and alternatives from sense relations with links to their language pages. Done when: integration tests cover findings, limits and that nothing is stored
- [ ] P10.5 Analysis panel: show linkers and repetitions beside the draft, with links to alternatives and a way to dismiss a finding. Done when: users can inspect findings without the draft being changed
- [ ] P10.6 Band-descriptor definitions: the four criteria for Task 1 and Task 2, explained in Lexora's own words. Done when: each task shows its own terminology, and the text is original
- [ ] P10.7a Assessment endpoint: `POST /api/writing/attempts/[id]/assessments` stores a new assessment each time, 1–9 per criterion. Done when: integration tests show earlier assessments survive a reassessment
- [ ] P10.7b Self-assessment UI: rate the four criteria, add notes and see earlier assessments, labelled as an estimate. Done when: users can save and revisit assessments, and no screen calls them an official band
- [ ] P10.8 Model-answer viewer: open a published model answer with its annotations without leaving or losing the draft. Done when: users can compare and return to their draft unchanged
- [ ] P10.9 Completion: `POST /api/writing/attempts/[id]/complete` and its UI. A completed attempt is read-only: the learner can still read it, assess it and delete it, and starts a new attempt to write more. The UI says so before completing. Done when: a completed attempt keeps its draft and assessments, and can't be edited on the page or through the API
- [ ] P10.10 Writing journey test: the HTTP e2e suite creates an attempt, saves a draft, analyzes it, assesses it, opens a model answer (a published test answer added by the e2e setup, as in P9.11), completes it and revisits history. Done when: it passes against a production build
- [ ] P10.11 Close the phase: update docs, sync `/design-system`, complete the content review checklist (model answers), and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 11: Speaking Lab

Goal: A learner can practise all three Speaking parts, prepare with cue cards, record answers, replay them and save self-assessments.

- [ ] P11.1 Speaking dashboard: replace the `/speaking` placeholder with Parts 1–3, short explanations and recent attempts. Done when: all three parts and useful empty states show
- [ ] P11.2a Part 1 and Part 3 libraries: browse questions by topic; Part 3 grouped by its related Part 2 card. Done when: published questions show by part and topic, and drafts appear only in local draft preview
- [ ] P11.2b Part 2 cue cards: cue cards with their topic and bullet points. Done when: published cue cards render with all their points
- [ ] P11.3 Question detail and useful expressions: `/speaking/questions/[id]`, where a learner practises one question, shows published expressions grouped by `discourse_function` for its topic, with the existing language links and save button. Done when: expressions are relevant to the topic and saving works as on language pages
- [ ] P11.4 Timers: Part 2 preparation (1 minute) and speaking (2 minutes) timers, built on wall-clock time and reusing the Writing timer logic. Done when: unit tests cover pause, reset and a hidden tab, and practice works without a timer
- [ ] P11.5a Recording support and permission: detect `MediaRecorder` and microphone availability, and request permission only on the user's action. Done when: unsupported, denied and unavailable states each show a clear message
- [ ] P11.5b Recording controls: start, stop, discard and replay. Done when: unit tests cover the recorder state machine, and a recording plays back after stopping
- [ ] P11.7a Speaking attempt endpoints: `POST /api/speaking/attempts` (with an optional audio reference) and `PATCH` and `DELETE /api/speaking/attempts/[id]`. Ratings are all four or none, and on an edit the last save wins. Done when: integration tests cover saving, editing, deleting, ownership, validation and limits, and a partial set of ratings gets 400
- [ ] P11.6a Local audio storage: save recordings in IndexedDB under a random key, then save the attempt with that key (the audio reference is fixed when the attempt is created, so the recording is stored first). Done when: audio survives navigation and reload in the same browser
- [ ] P11.7b Self-assessment UI: rate fluency, vocabulary, grammar and pronunciation, add notes, and save the attempt with or without a recording. Done when: users can save and change an assessment, and the UI labels ratings as self-assessed
- [ ] P11.8 Speaking history: `/speaking/history` and `/speaking/attempts/[id]` to open, replay where audio remains, edit and delete; deleting also removes the recording from this browser, after a success or a 404. Done when: users can manage only their own attempts, and a deleted attempt leaves no recording behind in the browser
- [ ] P11.6b Storage failures: missing audio, quota errors and cleared browser data. Done when: each shows a recovery path, and the attempt stays usable without its audio
- [ ] P11.9 Optional transcription: Web Speech API transcription where supported, editable, with a note that the browser may process speech externally. Done when: unsupported browsers keep every other feature
- [ ] P11.10 Speaking tests: integration tests, an HTTP e2e test (with its own published test questions, as in P9.11), and one Playwright test that records with Chrome's fake media stream (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`), saves, reloads and replays the attempt. Done when: all pass in CI
- [ ] P11.11 Close the phase: update docs (including DESIGN.md for timers and the recorder), sync `/design-system`, complete the content review checklist (Speaking questions), and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 12: Unified Progress and Learning Integration

Goal: Lexora presents a unified picture of vocabulary, Writing and Speaking development without introducing a duplicate learning or scoring engine.

- [ ] P12.1 Progress metrics and overview repository: define each metric with its source table (the Phase 7 learning state for vocabulary), then implement the overview query. Done when: the definitions are written in ARCHITECTURE.md and integration tests show the overview returns the user's real activity
- [ ] P12.2 Writing progress queries: attempts, task breakdown and self-assessment history. Done when: integration tests cover each query
- [ ] P12.3 Speaking progress queries: attempts, part breakdown and self-assessment history. Done when: integration tests cover each query
- [ ] P12.4 Progress page: replace the `/progress` placeholder with numbers and lists, move it from `HIDDEN_NAV` into the navigation, and give new learners first-use guidance. Done when: users see vocabulary, Writing and Speaking summaries, and a new learner sees how to start
- [ ] P12.5 Activity history: recent learning and practice in time order. Done when: the list shows real events from saves, reviews and attempts
- [ ] P12.6 One small trend: at most one small trend on Progress, as token-styled SVG with no charting library, shown only when it has 3 or more data points; no streaks. Done when: unit tests show it is hidden below 3 points, and it never presents self-assessment as an official score
- [ ] P12.7 Continue your draft on Home: inside the existing overview, one "Continue your draft" entry linking to the learner's most recent unfinished attempt (a Writing attempt still in `draft`, or a Speaking attempt saved without its self-assessment), shown only if that attempt was last updated in the past 14 days; no quick-action buttons (decision #94). Done when: integration tests show it appears only for an unfinished attempt from the last 14 days, picks the most recent one, and Home's p95 stays within its 50 ms budget
- [ ] P12.8 Isolation tests: one user's attempts and metrics never appear for another user. Done when: integration tests prove it for every Progress query and the Home entry
- [ ] P12.9 Close the phase: update docs, sync `/design-system`, complete the content review checklist, and open the phase PR with its runbook. Done when: CI passes and the PR is open for the owner

## Phase 13: Production QA, Polish and Portfolio Release

Goal: Lexora becomes a stable, polished and demonstrable portfolio project with reliable core flows and clear documentation.

- [ ] P13.1 Routes and placeholders: check every public, authentication and signed-in route for broken links and leftover placeholder content, and fix what is found. Done when: no route shows a placeholder or a broken link
- [ ] P13.2 Responsive pass: check critical routes at 390, 430, 768, 1024, 1280 and 1440px and fix overflow. Done when: no unintended horizontal overflow remains
- [ ] P13.3 Keyboard and accessibility pass: navigation, forms, dialogs, editor, timers and recorder with a keyboard, contrast and reduced motion. Done when: every control is reachable and labelled, and found issues are fixed
- [ ] P13.4 Failure handling: loading, error and empty states, interrupted saves and unavailable recordings. Done when: each failure is handled without silent data loss
- [ ] P13.5 Security pass: session, ownership, same-origin, Zod validation and rate limits on every learner-owned operation, including oversized and repeated requests, plus a Content-Security-Policy. Done when: integration tests cover each endpoint's refusals, and every page works under the policy with the public pages still static
- [ ] P13.6 Indexes and performance: indexes and pagination for the common Writing, Speaking and Progress queries. Done when: query plans use the indexes and page loads meet the project's budgets
- [ ] P13.7 Dependency review: review production dependency advisories. Done when: actionable findings are fixed or documented
- [ ] P13.8 Full suite: unit, integration, database, HTTP e2e and Playwright checks in CI. Done when: CI passes, with any local-only Windows failures explained
- [ ] P13.9 Landing page: present the complete product, not only the original vocabulary features. Done when: the landing page shows Writing, Speaking and Progress accurately
- [ ] P13.10 Documentation: README, ARCHITECTURE.md, setup, environment variables, testing and release procedures. Done when: a new developer can set up and run everything from the docs
- [ ] P13.11 Portfolio material: screenshots, feature descriptions, an architecture diagram and a short case study. Done when: the material is ready to share
- [ ] P13.12 Release: complete the content review checklist and open the phase PR with a release runbook that includes the production smoke test (discovery, saving, practice, Writing, Speaking) and a learner-data integrity check. Done when: CI passes and the PR is open; the owner merges, tags and runs the smoke test
