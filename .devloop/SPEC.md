# SPEC

Imported from `.devloop/chatgpt-plan.md` on 2026-12-14 and checked against `main` at `afde838` (tag `v0.7.0`). Fixes to the plan are marked `<!-- changed: reason -->`; every change is also logged in `.devloop/DECISIONS.md`. The project's own rules in `CLAUDE.md` and `docs/` win where this file is silent or conflicts.

## Overview

**Lexora** is an English-learning platform designed primarily for IELTS Academic candidates. It helps learners discover useful English expressions, understand how to use them naturally, practise them in context, and improve their Writing and Speaking performance over time.

The product should feel like a polished language-learning workspace rather than a traditional LMS or an AI chatbot.

### Product vision

Lexora should help learners move through this cycle:

- **Discover**: find useful language
- **Understand**: learn meaning and usage
- **Save**: build a personal bank
- **Review**: remember expressions
- **Practise**: use language actively
- **Improve**: track development

### Product priorities

1. **Writing Lab — primary priority.** A substantial IELTS Academic Task 1 and Task 2 workspace with writing tools, saved attempts and self-assessment.
2. **Speaking Lab — secondary priority.** A practical question and recording workspace with timers, cue cards and self-assessment.
3. **Language learning foundation — already implemented.** Preserve and extend the existing Explore, Finder, Bank, Practice and review systems.
4. **Progress — supporting feature.** Connect learning activity, Writing attempts and Speaking attempts into one understandable progress overview.

### Constraints and principles

- Solo developer; implementation must be manageable with Claude Code and incremental code reviews.
- Target a portfolio-ready MVP in approximately 4–6 weeks.
- Use free-tier hosting and services.
- No paid AI APIs in the MVP, and no feature may depend on an AI or LLM API (CLAUDE.md → No AI dependency). <!-- changed: aligned with the project's non-negotiable rule -->
- Existing Next.js, React, PostgreSQL, Drizzle and Better Auth architecture remains the foundation.
- Deterministic, testable functionality takes priority over AI-generated feedback.
- Mobile-responsive, accessible and polished UI, built from the existing tokens, type roles and components (CLAUDE.md → Tokens only; docs/DESIGN.md). <!-- changed: the project forbids hard-coded visual values -->
- Do not rebuild features that already work.
- Keep the product releasable at the end of every phase. Releases follow the existing process: a phase PR into `main` that the owner approves with the `owner-approved` label (docs/WORKFLOW.md). <!-- changed: Claude can't deploy or merge to main; only the owner releases -->

**Current baseline** <!-- changed: the plan's baseline note predates PR #68 and the v0.6.0/v0.7.0 releases -->: `main` is at `afde838` (PR #70) and tagged up to `v0.7.0`, so Phases 6 and 7 are released. Next.js is 16.4.6 (PR #66), Zod is 4.6.7 (PR #68), and the unused social sign-in routes are disabled (PR #69). `phase/7.1-release-closure` (a CI change that gates PRs into `main` on the owner's label) exists but isn't merged into `main`; it is finished first, as roadmap step P8.0. <!-- changed: owner decision 2026-12-14 -->

## Users and core user flows

### Primary users

**IELTS Academic candidates**

- Want to improve Writing Task 1 and Task 2.
- Struggle to find natural vocabulary and expressions.
- Repeat grammatical and vocabulary mistakes.
- Need structured Speaking practice.
- Want to monitor improvement without depending on an AI tutor.

**Secondary users**

- General English learners who want to improve vocabulary and sentence construction.
- Learners preparing for other English proficiency exams in the future.

### Core user flows

**1. Discover and learn language**

1. Visit Explore or Finder.
2. Search for an expression, synonym, linker, preposition or language pattern.
3. Open its language page.
4. Understand meaning, examples, collocations, mistakes and usage.
5. Save a useful meaning to the personal Bank.
6. Review and practise it later.

(exists) The discovery, language pages, saving and learning-bank foundation are already implemented.

**2. Practise and review**

1. Open Home or Practice.
2. See due learning items, ordered by the Phase 7 practice selection (missed, due, new). <!-- changed: Practice offers only due items (decision #93, no early review) -->
3. Complete an exercise.
4. Submit an answer.
5. Receive deterministic feedback.
6. Update review state and mistake evidence.
7. Return to the Bank or Home.

(exists) The scheduler, review pipeline, practice selection and mistake-focused practice are already implemented.

**3. IELTS Writing**

1. Open Writing Lab.
2. Select Academic Task 1 or Task 2.
3. Choose a prompt. A Task 1 prompt shows its chart, table, process or diagram. <!-- changed: Academic Task 1 can't be attempted without its visual; the plan had no step that renders it -->
4. Start a timed or untimed attempt.
5. Write and autosave a draft.
6. Check word count, linking words and repeated vocabulary.
7. Complete band-descriptor self-assessment.
8. Compare with an authored model answer.
9. Save the attempt and view previous attempts.

<!-- changed: owner decision 2026-12-14: grammar checking through LanguageTool moved to "Not in MVP" -->

**4. IELTS Speaking**

1. Open Speaking Lab.
2. Select Part 1, Part 2 or Part 3.
3. Choose a question or cue card.
4. Prepare and speak using the timers.
5. Record and play back the answer.
6. Review useful expressions.
7. Complete self-assessment.
8. Save the attempt and revisit it later.

**5. Track progress**

1. Open Progress.
2. Review language-learning statistics.
3. See Writing and Speaking activity.
4. Compare previous attempts.
5. Identify areas that need improvement.
6. Return to the relevant practice area.

## Features (MVP)

Features marked `(exists)` are already implemented. Existing functionality should be audited and reused, not rewritten.

### A. Existing language-learning platform

| Feature                           | What it does                                            | Acceptance criteria                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public landing page (exists)      | Introduces Lexora and its value.                        | Responsive, accessible and links to Explore and authentication.                                                                                                                                                                                                                                                                                                                                                                             |
| Explore (exists)                  | Public discovery of curated language.                   | Search results, filters and pagination work.                                                                                                                                                                                                                                                                                                                                                                                                |
| Language pages (exists)           | Explain meanings, examples and usage.                   | Correct content, related expressions and useful navigation.                                                                                                                                                                                                                                                                                                                                                                                 |
| Finder (exists)                   | Helps users find expressions based on intended meaning. | Deterministic retrieval and useful alternatives.                                                                                                                                                                                                                                                                                                                                                                                            |
| Language Bank (exists)            | Stores personally saved meanings.                       | Save, unsave, filters and learning states work.                                                                                                                                                                                                                                                                                                                                                                                             |
| Practice (exists)                 | Provides vocabulary exercises.                          | Exercise submission updates learning evidence correctly.                                                                                                                                                                                                                                                                                                                                                                                    |
| Review scheduler (exists)         | Determines what needs review.                           | Due-state and scheduling behaviour are deterministic.                                                                                                                                                                                                                                                                                                                                                                                       |
| Mistake-focused practice (exists) | Focuses on recurring mistakes.                          | Repeated mistakes influence practice and resolution rules work.                                                                                                                                                                                                                                                                                                                                                                             |
| Home (exists)                     | Describes the next Practice session and the bank.       | Shows what Practice will open and the bank's own filter counts (decision #94). <!-- changed: Home's actual Phase 7.4 behaviour; it has no stat tiles --> Phase 12 adds only a "Continue your draft" entry inside the existing overview, linking to the learner's most recent unfinished Writing or Speaking attempt, shown only if it was updated in the last 14 days; no quick-action buttons. <!-- changed: owner decision 2026-12-14 --> |
| Settings (exists)                 | Manages the learner profile and account.                | Protected and functional; stores target band, test date and focus skill in `learner_profiles`. <!-- changed: the profile's real fields -->                                                                                                                                                                                                                                                                                                  |
| Authentication (exists)           | Provides email/password authentication.                 | Sign-up, verification, sign-in, reset and sign-out work.                                                                                                                                                                                                                                                                                                                                                                                    |

### B. Writing Lab — full MVP

**W1. Writing workspace**

- Task 1 and Task 2 sections.
- IELTS Academic prompt selection.
- Prompt instructions, topic, recommended duration and word minimum.
- Task 1 visuals (line, bar and pie charts, tables and process diagrams) rendered from authored data as accessible, token-styled SVG with a text alternative. Maps come later. <!-- changed: added; Task 1 needs its visual, and authored data avoids copied images -->
- Responsive editor.
- Clear writing and attempt navigation.

Acceptance criteria:

- Users can select either task type.
- Prompts are categorized and have valid instructions.
- Every Task 1 prompt shows its visual, and screen-reader users get the same data as text. <!-- changed: added with the visual -->
- Editor works on mobile and desktop.
- Users can return to an existing draft.

**W2. Draft editor and autosave**

- Text editor with reliable draft persistence.
- Autosave after a short debounce.
- Explicit save state: Saving, Saved, Unsaved changes and Save failed.
- Restore drafts after refresh or navigation.
- Prevent accidental loss of unsaved changes.

Acceptance criteria:

- Drafts persist across reloads and sessions.
- Multiple attempts for the same prompt are independent.
- Failed saves do not silently discard user text.
- Concurrent saves do not overwrite newer content with older content: each save carries the revision it was based on, and the server refuses a stale one. <!-- changed: named the mechanism so it can be tested on the server -->

**W3. Timer and word count**

- Configurable writing timer.
- Default suggested durations: Task 1 approximately 20 minutes, Task 2 approximately 40 minutes.
- Word count.
- Task-specific minimum word indicators.
- Visual warning when below the recommended minimum.

Acceptance criteria:

- Timer can start, pause, resume and reset.
- Timer state is not confused with saved writing time.
- Word count updates as the user types.
- Minimums come from the prompt's content rather than being hard-coded in the interface.
- Timer expiration does not automatically submit or delete a draft.

**W4. Linking-word analysis**

- Identify linking words and phrases, using the published `linker` items and their senses' `discourse_function` (for example addition, cause, comparison, concession). <!-- changed: the linker data and categories already exist (linker_details, discourse_function) -->
- Show their occurrence and category.
- Detect excessive repetition of the same linker.
- Suggest alternatives from Lexora's existing language content.

Acceptance criteria:

- Analysis is deterministic.
- Matches respect word boundaries and phrase boundaries.
- Results identify the actual text used.
- Suggestions come from curated content where possible.
- No automatic rewriting of the user's draft.

**W5. Repetition analysis**

- Detect repeated words and phrases.
- Ignore common function words and configurable stop words.
- Highlight repeated vocabulary.
- Suggest relevant alternatives from the language bank and content system (sense `relations`). <!-- changed: named the existing source of alternatives -->

Acceptance criteria:

- Repetition counts are explainable.
- Common words do not overwhelm results.
- Suggestions preserve intended meaning as much as possible.
- Users can ignore suggestions.

**W6. Band-descriptor self-assessment**

- Separate Task 1 and Task 2 assessment.
- IELTS Writing assessment dimensions:
  - Task Achievement / Task Response
  - Coherence and Cohesion
  - Lexical Resource
  - Grammatical Range and Accuracy
- Allow a self-assessment rating for each criterion.
- Save optional notes.

Acceptance criteria:

- Correct task-specific terminology is displayed.
- Descriptor explanations are available, written in Lexora's own words rather than copied from the published IELTS band descriptors. <!-- changed: copyright; the public descriptors are IELTS's text -->
- Self-assessment is explicitly presented as an estimate, not an official IELTS band score.
- Previous assessments can be revisited.

**W7. Model answers**

- Curated model answers for selected prompts.
- Clear answer structure and organization.
- Highlight useful vocabulary and expressions, linked to existing senses by ID.
- Explain why an expression works in context.

Acceptance criteria:

- Model answers are linked to their prompts.
- Users can compare their attempt with a model answer without losing their draft.
- All model answers are reviewed by the owner before they are published; content drafted by AI stays `status: draft` until then. <!-- changed: devloop rule and the content pipeline's draft/published status -->
- No copyrighted IELTS test answers are copied without permission.

**W8. Saved attempts and history**

- Save writing attempts.
- Associate attempts with users and prompts.
- Store draft, final submission, timestamps and assessment.
- Show attempt history.
- Reopen previous attempts, and delete them.

Acceptance criteria:

- Each attempt belongs to the authenticated user.
- Users cannot access another user's attempts.
- A saved attempt retains its assessment and draft.
- A completed attempt is read-only: it can be read, assessed and deleted, and the learner starts a new attempt to write more. <!-- changed: added, owner decision 2026-12-14 -->
- A learner can delete their own attempt, after a confirmation. <!-- changed: added, as Speaking has, owner decision 2026-12-14 -->
- Editing an old attempt does not accidentally overwrite a different attempt.

### C. Speaking Lab — lighter MVP

**S1. Question bank**

- Part 1 short questions.
- Part 2 cue cards.
- Part 3 discussion questions.
- Topic categories and difficulty levels.
- Curated question sets.

Acceptance criteria:

- Questions are organized by part and topic.
- Part 2 cards include a topic and prompts.
- Part 3 questions can be associated with related Part 2 topics.

**S2. Cue cards and timers**

- Part 2 one-minute preparation timer.
- Part 2 two-minute speaking timer.
- Part 1 and Part 3 flexible practice.
- Start, pause and reset controls.

Acceptance criteria:

- Timers work reliably when a user switches tabs: they are computed from wall-clock timestamps, not from counted ticks. <!-- changed: named the mechanism that survives background throttling -->
- Browser background throttling does not cause major timer inaccuracies.
- Users can practise without a timer.

**S3. Browser audio recording**

- Record answers with `MediaRecorder`.
- Playback and replay.
- Start, stop and discard.
- Microphone permission handling.
- Supported-browser and unsupported-browser states.

Acceptance criteria:

- Users explicitly grant microphone permission.
- Recording works in supported browsers.
- Playback works after recording.
- Permission denial and unavailable microphones have clear messages.
- Recording can be discarded without saving.
- No recording is uploaded to a server in the MVP.

**S4. Useful expressions**

- Show relevant phrases from Lexora's existing content.
- Group by function, using the existing `discourse_function` values (for example opinion, cause, comparison) and the question's `topic`. <!-- changed: reuse the existing taxonomy instead of a new grouping -->
- Allow users to open and save expressions.

Acceptance criteria:

- Expressions are contextually relevant to the question topic.
- Existing language pages and saving behaviour are reused.

**S5. Self-assessment and saved attempts**

- Assess fluency, vocabulary, grammar and pronunciation through self-assessment.
- Optional notes.
- Save speaking attempts and recording references.

Acceptance criteria:

- Users can revisit their saved attempts.
- Assessment is explicitly self-reported.
- Recording playback remains available locally when the browser retains the associated data.
- Missing or deleted local recordings are handled gracefully.

**S6. Optional live transcription**

- Use Web Speech API where available.
- Chrome/Edge progressive enhancement.
- Never make transcription a prerequisite for recording or saving.

Acceptance criteria:

- Unsupported browsers can use the rest of Speaking Lab.
- Users see a clear transcription availability indicator.
- Transcription can be stopped and edited.
- Users understand that browser speech recognition may use external processing.

### D. Progress

**P1. Unified progress dashboard**

- Vocabulary learning statistics, read from the Phase 7 learning state. <!-- changed: decision #91; one learning state, nothing recomputed -->
- Writing attempts and assessment history.
- Speaking attempts and assessment history.
- Activity history and recent practice.

Acceptance criteria:

- All statistics are derived from existing and new persisted records.
- No duplicate scoring engine is introduced.
- Empty states are useful for new learners.
- Follows docs/UX_PRINCIPLES.md: no streaks, points or guilt mechanics, and a few actionable numbers rather than dashboard clutter. <!-- changed: the project's UX rules apply to Progress -->

**P2. Progress insights**

- Mostly numbers and lists. <!-- changed: owner decision 2026-12-14, following decision #94 and UX_PRINCIPLES -->
- At most one small trend on the page, shown only when it has 3 or more data points, drawn as token-styled SVG with no charting library. <!-- changed: owner decision 2026-12-14 -->
- Display Writing and Speaking assessment changes as lists.
- Highlight practice consistency, without streaks. <!-- changed: UX_PRINCIPLES forbids streak mechanics -->
- Show the most commonly repeated vocabulary or mistakes where evidence supports it.

Acceptance criteria:

- Trends use actual stored data.
- Small sample sizes are labelled, and the trend is hidden below 3 data points.
- Self-assessment is never represented as an official IELTS score.

### E. Product quality

**Q1. Responsive and accessible experience**

Acceptance criteria:

- No horizontal overflow at 390, 430, 768, 1024, 1280 and 1440px.
- Keyboard navigation and visible focus.
- Proper labels and accessible dialogs.
- Reduced-motion support.
- WCAG AA contrast, and colour is never the only signal. <!-- changed: CLAUDE.md → Accessibility is part of done -->

**Q2. Error, loading and empty states**

Acceptance criteria:

- Every asynchronous feature has loading, success and failure feedback.
- Empty states explain what the user can do next.
- API errors do not cause data loss.

**Q3. Security and data integrity**

Acceptance criteria:

- All learner-specific APIs authenticate users (`requireSession()` in pages and server actions, `getRequestSession()` and `isSameOrigin()` in route handlers). <!-- changed: the project's required helpers -->
- User ownership is enforced server-side; the user id comes from the session only.
- Input validation uses Zod.
- Rate limits protect expensive operations.
- No secrets are exposed in client bundles.
- Database migrations are generated with `pnpm db:generate`, committed, and tested on a fresh database and on a database with existing learner data. Drizzle migrations are forward-only, so a migration that can't be undone needs a written recovery note. <!-- changed: Drizzle has no down migrations -->

**Q4. Production quality**

Acceptance criteria:

- CI passes.
- Production build succeeds.
- Critical flows are covered by end-to-end tests: the existing Vitest suite over HTTP against a production build (`e2e/`), plus 3–5 Playwright browser tests for the journeys only a browser can prove (Writing autosave and reload, save races, the timer not losing the draft, Speaking record and save with Chrome's fake media stream). Both run in CI. <!-- changed: owner decision 2026-12-14; the existing E2E tooling has no browser -->
- After the owner's release, the production smoke test in the phase's release runbook succeeds. <!-- changed: only the owner deploys -->
- No learner data is unintentionally modified.

### F. Dark mode (Phase 16)

<!-- changed: owner decision 2026-12-23; added after the MVP, from the Production QA outline -->

Every page has a dark theme with the same layout, components and meaning of colour as the light one.

Acceptance criteria:

- Every colour token has a dark value in `src/styles/tokens.css`; components read semantic tokens and carry no theme colours of their own.
- Both themes meet WCAG AA: 4.5:1 for text, 3:1 for form edges, focus rings and chart marks. A test checks the token pairs.
- The learner chooses _Match device_ (the default), _Light_ or _Dark_ in Settings; visitors choose in the public footer. The choice is kept in the browser (`localStorage`), not in the account, so there is no migration and it applies signed out too.
- The theme is applied before the first paint. It follows the device while set to _Match device_, and other open tabs at once.
- Public pages stay static, and signed-in pages keep a Content-Security-Policy without `'unsafe-inline'` scripts.
- Printing uses the light theme. Account emails stay light.

### G. Reading Lab (from Phase 31)

The learner reads an original passage, answers IELTS Academic style questions, and sees which answers were right and why. Added on 29 December 2026 with the owner's approval. The plan, its five phases and its decisions are in `docs/specs/phase-31-reading-lab.md`.

Acceptance criteria:

- There are seven question types: True / False / Not Given, multiple choice, sentence completion, and from Phase 34 matching headings, matching information, summary completion and Yes / No / Not Given.
- Every question has a fixed answer. Marking is deterministic, happens on the server and uses no AI.
- No answer, reason or evidence reaches the browser before the learner checks the attempt.
- Answers save themselves, and a checked attempt can't be changed.
- After checking, every question shows the learner's answer, the right answer, a reason and its evidence in the passage.
- The result is the number correct, never a band.
- After checking, the passage's useful expressions are listed with links to their language pages and can be saved to the language bank (Phase 32).
- The learner can use a timer, which never submits anything, and the time taken shows beside the score (Phase 33).
- Reading attempts count in Progress, without averages or bands, and Home leads back to an unfinished one (Phase 33).
- A full practice is three passages and 40 questions in one sitting of 60 minutes, handed in together. Nothing locks when the time is up: the result shows the score within the time and the score at the end (Phase 35).
- Passages are original text on true subjects, with their facts checked and the sources listed for the owner's review.

## Not in MVP (later)

These features are intentionally excluded from the 4–6 week target.

| Feature                                     | Future direction                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI Writing feedback                         | AI-powered band estimates, detailed feedback and personalized improvement suggestions.                                                                                                                                                                                          |
| AI Speaking feedback                        | Pronunciation, fluency, grammar and vocabulary analysis.                                                                                                                                                                                                                        |
| AI conversation practice                    | Interactive speaking partner.                                                                                                                                                                                                                                                   |
| Live speaking transcription on all browsers | Cross-browser transcription and more robust speech processing.                                                                                                                                                                                                                  |
| Cloud audio storage                         | Persistent audio across devices, with storage limits and deletion controls.                                                                                                                                                                                                     |
| Advanced Writing editor                     | Rich formatting, document comparison and version history.                                                                                                                                                                                                                       |
| Automatic essay scoring                     | Carefully evaluated scoring model with clear limitations.                                                                                                                                                                                                                       |
| IELTS mock examination                      | Full timed Listening, Reading, Writing and Speaking simulations.                                                                                                                                                                                                                |
| Listening Lab                               | Audio-based exercises and comprehension tests.                                                                                                                                                                                                                                  |
| More exercise types                         | Phase 15 added word and preposition choice, correction and register. Still later: sentence construction and transformation.                                                                                                                                                     |
| Personalized learning recommendations       | Recommendations based on learner performance and recurring mistakes.                                                                                                                                                                                                            |
| Teacher/admin content management            | Editorial dashboard for prompts, questions, model answers and language content.                                                                                                                                                                                                 |
| Advanced analytics                          | Long-term trends and detailed learning insights.                                                                                                                                                                                                                                |
| Mobile application                          | Dedicated mobile experience if demand justifies it.                                                                                                                                                                                                                             |
| Payments and subscriptions                  | Only when there is a validated business case.                                                                                                                                                                                                                                   |
| Social/community learning                   | Sharing answers and peer review.                                                                                                                                                                                                                                                |
| Task 1 map visuals                          | Map prompts need a dedicated renderer. <!-- changed: added; MVP visuals are charts, tables and processes -->                                                                                                                                                                    |
| Grammar checking (LanguageTool)             | User-triggered grammar and spelling suggestions through a server-side proxy behind a flag that defaults off, with size, rate and time limits and a disclosure that text goes to an external service. <!-- changed: owner decision 2026-12-14; moved out of the MVP (was W9) --> |
| Essay types for Task 2 prompts              | A field to filter prompts by essay type. Needs a migration. <!-- changed: added, owner decision 2026-12-14 -->                                                                                                                                                                  |
| More topics, such as daily life             | Everyday Part 1 subjects use the nearest of the ten topics until then. Needs a migration. <!-- changed: added, owner decision 2026-12-14 -->                                                                                                                                    |

## Data model

The database should extend the existing Drizzle/PostgreSQL architecture. Do not duplicate current language or learner tables.

The types below describe the logical schema and proposed additions. Match naming and conventions to the actual repository before implementing migrations.

**Conventions from the existing schema** <!-- changed: added so the new tables match the repository -->:

- `users.id` is `text` (Better Auth), so every `userId` is `text` referencing `users.id` with `onDelete: "cascade"` (CLAUDE.md).
- Authored content uses permanent, human-readable `text` IDs from the content files (as `language_items` and `senses` do), not UUIDs. Learner-created rows (attempts, assessments) use `uuid().primaryKey().defaultRandom()`, as `review_cards` does.
- Content carries the existing `content_status` enum (`draft`, `published`, `retired`) instead of an `isPublished` boolean. Published content is never deleted, only retired.
- Topics reuse the existing `topic` enum (education, environment, health, technology, work, economy, government, cities, transport, society). Adding a topic is an enum migration that needs the owner's approval.
- Enumerations are `pgEnum`s; ranges are `check` constraints, as in `review_cards` and `learner_profiles`.
- Timestamps are `timestamp({ withTimezone: true })`; `updatedAt` uses `$onUpdate`.
- References from learner rows to content use `onDelete: "restrict"`, as `saved_senses` → `senses` does.

### 1. Existing authentication tables (exists)

| Table           | Important fields                                                        | Purpose                      |
| --------------- | ----------------------------------------------------------------------- | ---------------------------- |
| `users`         | `id` (text), `name`, `email`, `emailVerified`, `createdAt`, `updatedAt` | User accounts                |
| `sessions`      | `id`, `userId`, `token`, `expiresAt`                                    | Authentication sessions      |
| `accounts`      | `id`, `userId`, provider fields                                         | Account credentials          |
| `verifications` | verification identifiers and expiry                                     | Email verification and reset |
| `rate_limits`   | key, count, expiry                                                      | Auth-related rate limiting   |

Better Auth owns the authentication schema (`src/server/db/schema/auth.ts` is generated). Do not manually duplicate its responsibilities.

### 2. Existing language content tables (exists)

| Table                  | Important fields                                      | Purpose                  |
| ---------------------- | ----------------------------------------------------- | ------------------------ |
| `content_sources`      | source metadata                                       | Content provenance       |
| `content_releases`     | release version, status, timestamps                   | Content versioning       |
| `language_items`       | id, slug, kind, headword and status                   | Canonical language items |
| `item_forms`           | itemId, form, formType                                | Alternative forms        |
| `item_slug_history`    | itemId, slug                                          | Slug history             |
| `senses`               | itemId, definition, functions, topics, `has_exercise` | Individual meanings      |
| `examples`             | senseId, sentence and explanation                     | Example sentences        |
| `collocations`         | senseId, phrase and explanation                       | Common combinations      |
| `preposition_patterns` | senseId and pattern fields                            | Preposition usage        |
| `frames`               | structural language patterns                          | Sentence frames          |
| `relations`            | source/target sense relationships                     | Related vocabulary       |
| `linker_details`       | senseId, connects, positions                          | Linking expressions      |
| `mistakes`             | mistake content and explanations                      | Common errors            |
| `intents`              | intent metadata                                       | Intended meaning         |
| `intent_triggers`      | intent and trigger terms                              | Search matching          |
| `intent_entries`       | intent and linked content                             | Retrieval relationships  |

These remain the source of truth for useful expressions in Writing and Speaking. Read language only through `src/language/` (CLAUDE.md). <!-- changed: added the project's access rule -->

### 3. Existing learner tables (exists)

| Table              | Important fields                                                      | Purpose           |
| ------------------ | --------------------------------------------------------------------- | ----------------- |
| `saved_senses`     | userId, senseId, createdAt                                            | Saved language    |
| `review_cards`     | userId, senseId, box (0–5), due time, reviews, lapses                 | Review scheduling |
| `review_log`       | userId, cardId, senseId, review number, exercise, outcome, timestamps | Learning evidence |
| `learner_profiles` | userId, targetBand, testDate, focusSkill                              | Learner profile   |
| `request_limits`   | userId, action (`limited_action` enum), window, count                 | API protection    |

<!-- changed: field lists corrected to the real schema -->

### 4. New Writing tables

`writing_prompts`: stores curated IELTS Academic prompts, imported from `content/writing/prompts/`.

| Field              | Type                  | Description                                                                                  |
| ------------------ | --------------------- | -------------------------------------------------------------------------------------------- |
| `id`               | text                  | Permanent content ID (= file name) <!-- changed: content uses authored text IDs -->          |
| `taskType`         | enum                  | `task_1` or `task_2`                                                                         |
| `title`            | varchar               | Display title                                                                                |
| `prompt`           | text                  | Full question                                                                                |
| `topic`            | `topic` enum          | Topic category <!-- changed: reuse the existing topic enum -->                               |
| `instructions`     | text                  | Candidate instructions                                                                       |
| `minimumWords`     | integer               | Minimum recommended words                                                                    |
| `suggestedMinutes` | integer               | Suggested duration                                                                           |
| `difficulty`       | enum                  | Beginner, intermediate, advanced                                                             |
| `status`           | `content_status` enum | Draft, published or retired <!-- changed: replaces isPublished, as language content does --> |
| `createdAt`        | timestamp             | Creation time                                                                                |
| `updatedAt`        | timestamp             | Last update                                                                                  |

Task 1 prompts also store their visual as validated JSONB: its kind (line, bar, pie, table or process), axis labels and units, series and values, or process stages, plus a text alternative. The content validator checks it before import. <!-- changed: the visual's data is what the renderer draws -->

`writing_model_answers`

| Field                | Type                  | Description                                                                              |
| -------------------- | --------------------- | ---------------------------------------------------------------------------------------- |
| `id`                 | text                  | Permanent content ID <!-- changed: content uses authored text IDs -->                    |
| `promptId`           | text                  | Related prompt                                                                           |
| `content`            | text                  | Model answer                                                                             |
| `intro`              | text, nullable        | Optional editorial introduction                                                          |
| `annotations`        | JSONB                 | Useful phrases, explanations and optional sense IDs (validated against published senses) |
| `editorialBandLabel` | varchar, nullable     | Editorially assigned reference label                                                     |
| `status`             | `content_status` enum | Draft, published or retired <!-- changed: replaces isPublished -->                       |
| `createdAt`          | timestamp             | Creation time                                                                            |

Do not represent model-answer band labels as guaranteed IELTS scores.

`writing_attempts`

| Field            | Type                | Description                                                                                                        |
| ---------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `id`             | UUID                | Primary key                                                                                                        |
| `userId`         | text                | Owner (`users.id`, cascade) <!-- changed: users.id is text -->                                                     |
| `promptId`       | text                | Related prompt (restrict)                                                                                          |
| `title`          | varchar, nullable   | User-defined title                                                                                                 |
| `draft`          | text                | Current draft (bounded length, checked on the server)                                                              |
| `revision`       | integer             | Incremented on every save; a save based on an older revision is refused <!-- changed: added for W2's race rule --> |
| `status`         | enum                | `draft`, `completed`, `archived`                                                                                   |
| `startedAt`      | timestamp           | Start time                                                                                                         |
| `completedAt`    | timestamp, nullable | Completion time                                                                                                    |
| `elapsedSeconds` | integer             | Recorded writing duration                                                                                          |
| `wordCount`      | integer             | Last calculated count                                                                                              |
| `createdAt`      | timestamp           | Creation time                                                                                                      |
| `updatedAt`      | timestamp           | Last save                                                                                                          |

`writing_assessments`

| Field                     | Type           | Description                                                              |
| ------------------------- | -------------- | ------------------------------------------------------------------------ |
| `id`                      | UUID           | Primary key                                                              |
| `attemptId`               | UUID           | Related attempt                                                          |
| `userId`                  | text           | Owner, for authorization and querying <!-- changed: users.id is text --> |
| `taskAchievementResponse` | integer        | Self-assessment rating                                                   |
| `coherenceCohesion`       | integer        | Self-assessment rating                                                   |
| `lexicalResource`         | integer        | Self-assessment rating                                                   |
| `grammarAccuracy`         | integer        | Self-assessment rating                                                   |
| `notes`                   | text, nullable | Personal observations                                                    |
| `createdAt`               | timestamp      | Assessment time                                                          |

Use an explicit scale, for example 1–9, enforced with a `check` constraint. Preserve previous assessments rather than silently replacing them if the user reassesses an attempt.

### 5. New Speaking tables

`speaking_questions`, imported from `content/speaking/`.

| Field                | Type                  | Description                                                                                         |
| -------------------- | --------------------- | --------------------------------------------------------------------------------------------------- |
| `id`                 | text                  | Permanent content ID <!-- changed: content uses authored text IDs -->                               |
| `part`               | enum                  | `part_1`, `part_2`, `part_3`                                                                        |
| `topic`              | `topic` enum          | Topic <!-- changed: reuse the existing topic enum -->                                               |
| `question`           | text                  | Question or cue card                                                                                |
| `cueCardPoints`      | JSONB, nullable       | Part 2 bullet points <!-- changed: S1 requires cue-card prompts; the plan had no field for them --> |
| `relatedQuestionId`  | text, nullable        | For Part 3: the related Part 2 card <!-- changed: S1 requires the link; the plan had no field -->   |
| `followUpQuestions`  | JSONB                 | Optional follow-ups                                                                                 |
| `preparationSeconds` | integer               | Default 60 for Part 2                                                                               |
| `speakingSeconds`    | integer               | Default 120 for Part 2                                                                              |
| `difficulty`         | enum                  | Difficulty                                                                                          |
| `status`             | `content_status` enum | Draft, published or retired <!-- changed: replaces isPublished -->                                  |
| `createdAt`          | timestamp             | Creation time                                                                                       |

`speaking_attempts`

| Field                 | Type              | Description                                                    |
| --------------------- | ----------------- | -------------------------------------------------------------- |
| `id`                  | UUID              | Primary key                                                    |
| `userId`              | text              | Owner (`users.id`, cascade) <!-- changed: users.id is text --> |
| `questionId`          | text              | Related question (restrict)                                    |
| `transcript`          | text, nullable    | Optional browser-generated transcript                          |
| `audioStorageType`    | enum, nullable    | `indexeddb` or future storage provider                         |
| `audioStorageKey`     | varchar, nullable | Local recording identifier                                     |
| `durationSeconds`     | integer           | Recording duration                                             |
| `fluencyRating`       | integer, nullable | Self-assessment                                                |
| `vocabularyRating`    | integer, nullable | Self-assessment                                                |
| `grammarRating`       | integer, nullable | Self-assessment                                                |
| `pronunciationRating` | integer, nullable | Self-assessment                                                |
| `notes`               | text, nullable    | Personal notes                                                 |
| `createdAt`           | timestamp         | Creation time                                                  |
| `updatedAt`           | timestamp         | Last update                                                    |

**Important audio design decision:** Keep recorded audio in browser IndexedDB for the MVP. Store only metadata and the local recording identifier in PostgreSQL. This avoids relying on temporary Vercel filesystem storage or introducing a paid storage dependency.

Users must be told that local recordings are device/browser-specific and may be lost if browser data is cleared. Cloud recording storage can be added later.

### 6. Rate-limited actions

New signed-in write endpoints add values to the existing `limited_action` enum (a migration) and call `enforceRateLimit()` from `src/server/http/rate-limit.ts`, with their per-minute limit in `RATE_LIMITS`. <!-- changed: added; rate limiting already exists and new actions need enum values -->

### 7. Future-proof AI data design

Do not build an AI feedback system now. However, avoid designing the Writing and Speaking tables in ways that prevent it.

Future extension: `feedback_reports`

| Field         | Type      | Description                |
| ------------- | --------- | -------------------------- |
| `id`          | UUID      | Primary key                |
| `userId`      | text      | Owner                      |
| `attemptType` | enum      | Writing or Speaking        |
| `attemptId`   | UUID      | Related attempt            |
| `provider`    | varchar   | AI provider                |
| `model`       | varchar   | Model identifier           |
| `feedback`    | JSONB     | Structured response        |
| `status`      | enum      | Pending, completed, failed |
| `createdAt`   | timestamp | Creation time              |

This table is a later addition, not an MVP migration.

### 8. Important database relationships

- `users` 1 → many `writing_attempts`.
- `writing_prompts` 1 → many `writing_attempts`.
- `writing_prompts` 1 → many `writing_model_answers`.
- `writing_attempts` 1 → many `writing_assessments`.
- `users` 1 → many `speaking_attempts`.
- `speaking_questions` 1 → many `speaking_attempts`.
- `users` 1 → many `saved_senses`.
- `users` 1 → many `review_cards`.
- `users` 1 → many `review_log`.

Add indexes for user ownership, prompt/question lookup, attempt timestamps and frequently queried filters.

Use foreign keys and appropriate delete behaviour. Do not cascade-delete shared content when a user deletes an attempt.

## API

Follow the existing patterns <!-- changed: the plan's GET endpoints don't match how the app reads data -->:

- **Reads** happen in server components that call `requireSession()` and a repository with `session.user.id`, as `/bank`, `/practice` and `/home` do. They need no API route. A GET route handler is added only when a client component must fetch data after the page has loaded.
- **Writes** from client components are route handlers (autosave and recording saves are fetch-driven), in this order: `isSameOrigin()` (403) → `getRequestSession()` (401) → `enforceRateLimit()` (429) → body size limit and Zod (400) → repository with the session's user id. Simple form submissions may be server actions that call `requireSession()` and validate with Zod.
- Responses use `json()` and `guarded()` from `src/server/http/responses.ts`.

All user-owned operations enforce ownership server-side.

### Existing APIs (exists)

| Method | Path                        | Purpose                 |
| ------ | --------------------------- | ----------------------- |
| GET    | `/api/auth/[...all]`        | Better Auth handler     |
| POST   | `/api/auth/[...all]`        | Better Auth handler     |
| GET    | `/api/bank/saved`           | Retrieve saved state    |
| PUT    | `/api/bank/saved/[senseId]` | Save a meaning          |
| DELETE | `/api/bank/saved/[senseId]` | Unsave a meaning        |
| POST   | `/api/review/answers`       | Submit practice answers |

### Writing API

Reads (server components and repositories, no route): prompt lists by task and topic, prompt detail with published model answers, the learner's attempts, one attempt with its prompt and latest assessment, and assessment history. <!-- changed: these were GET endpoints -->

| Method | Path                                     | Purpose              | Request / response                                                                                                                                                                             |
| ------ | ---------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/writing/attempts`                  | Create attempt       | Body: `{ promptId, title? }`. Response: created attempt.                                                                                                                                       |
| PATCH  | `/api/writing/attempts/[id]`             | Save draft           | Body: `{ draft, revision, elapsedSeconds? }`. Response: new revision and save time; 409 if `revision` is stale or the attempt is completed. <!-- changed: revision added for the race rule --> |
| DELETE | `/api/writing/attempts/[id]`             | Delete attempt       | Response: `{ deleted: true }`. Its assessments are deleted with it. <!-- changed: added, owner decision 2026-12-14 -->                                                                         |
| POST   | `/api/writing/attempts/[id]/complete`    | Complete attempt     | Body: `{ elapsedSeconds }`. Response: completed attempt.                                                                                                                                       |
| POST   | `/api/writing/attempts/[id]/assessments` | Save self-assessment | Body: four criterion ratings and optional notes. Response: assessment.                                                                                                                         |
| POST   | `/api/writing/analyze`                   | Analyze draft        | Body: `{ text }`. Response: linker and repetition findings.                                                                                                                                    |

For `/api/writing/analyze`, use deterministic server-side analysis and strict input limits. Do not persist draft text through this endpoint.

### Speaking API

Reads (server components and repositories, no route): questions by part and topic, one question with its useful expressions, the learner's attempts, and one attempt. <!-- changed: these were GET endpoints -->

| Method | Path                          | Purpose        | Request / response                                                                                                                                                                                                                      |
| ------ | ----------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/speaking/attempts`      | Save attempt   | Body: `{ questionId, transcript?, durationSeconds, audio?, ratings?, notes? }`, where `audio` is `{ audioStorageType, audioStorageKey }`. Response: created attempt. <!-- changed: audio reference added, owner decision 2026-12-14 --> |
| PATCH  | `/api/speaking/attempts/[id]` | Update attempt | Body: `{ transcript?, ratings?, notes? }`. Response: updated attempt. The last save wins; there is no revision check. <!-- changed: made explicit, owner decision 2026-12-14 -->                                                        |
| DELETE | `/api/speaking/attempts/[id]` | Delete attempt | Response: `{ deleted: true }`.                                                                                                                                                                                                          |

Audio blobs remain in IndexedDB and are not uploaded through these APIs.

### Progress

Progress is read in the `/progress` server component from repositories; no API route is needed. <!-- changed: the three GET endpoints were reads -->

Progress should be derived from source records. Avoid storing duplicated aggregate counts unless performance later justifies it.

### Common API behaviour

- `401` — unauthenticated.
- `403` — cross-origin request (failed `isSameOrigin()`). <!-- changed: that is what 403 means in the existing handlers -->
- `404` — resource not found, or owned by another user (never reveal that it exists).
- `400` — invalid input.
- `409` — conflict, such as a stale draft revision. <!-- changed: added; the existing handlers use 409 for conflicts -->
- `429` — rate limit exceeded.
- `503` — the database is unavailable, or any other unexpected error: `guarded()` answers 503 with no details. <!-- changed: matches `guarded()`, owner decision 2026-12-14 -->

Use the existing error shape <!-- changed: the plan's nested shape differs from every existing handler -->:

```ts
{
  error: string; // a stable code such as "invalid_request", "not_found" or "stale_revision"
}
```

Never return stack traces or internal database errors to clients.

## Pages and components

### Existing routes

| Route              | Purpose                      | Main components                                                                                                                                       |
| ------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                | Landing page                 | Hero, feature overview, CTA                                                                                                                           |
| `/explore`         | Public discovery             | Search, filters, results                                                                                                                              |
| `/language/[slug]` | Language details             | Definition, examples, related content                                                                                                                 |
| `/sign-in`         | Sign in                      | Authentication form                                                                                                                                   |
| `/sign-up`         | Registration                 | Registration form                                                                                                                                     |
| `/verify-email`    | Email verification           | Verification state                                                                                                                                    |
| `/forgot-password` | Password reset request       | Email form                                                                                                                                            |
| `/reset-password`  | Password reset               | Password form                                                                                                                                         |
| `/home`            | Learning overview            | Next session, bank line                                                                                                                               |
| `/finder`          | Intent-based language search | Finder interface                                                                                                                                      |
| `/bank`            | Personal language bank       | Bank list, filters                                                                                                                                    |
| `/practice`        | Language exercises           | Exercise workspace                                                                                                                                    |
| `/settings`        | Profile and account          | Settings forms                                                                                                                                        |
| `/writing`         | Writing Lab                  | Currently `RoutePlaceholder`, listed in the sidebar                                                                                                   |
| `/speaking`        | Speaking Lab                 | Currently `RoutePlaceholder`, listed in the sidebar                                                                                                   |
| `/progress`        | Progress dashboard           | Currently `RoutePlaceholder`, in `HIDDEN_NAV` (reachable by URL only) <!-- changed: actual navigation state in src/components/shell/navigation.ts --> |
| `/design-system`   | Internal design reference    | Component showcase                                                                                                                                    |

New signed-in pages go in `src/app/(app)/`; their screens are composed in `src/features/<screen>/`, and their navigation entries and placeholder copy in `src/components/shell/navigation.ts` are updated when they become real. <!-- changed: added the project's placement rules -->

### New Writing pages and components

| Route                    | Purpose               | Main components                                                                                                             |
| ------------------------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `/writing`               | Writing Lab dashboard | Task selector, recent attempts, prompts                                                                                     |
| `/writing/task-1`        | Task 1 prompt library | Prompt cards, topic filters                                                                                                 |
| `/writing/task-2`        | Task 2 prompt library | Prompt cards, topic filters                                                                                                 |
| `/writing/prompts/[id]`  | Prompt detail         | Prompt instructions, Task 1 visual <!-- changed: no model-answer preview; model answers open from the workspace (P10.8) --> |
| `/writing/attempts/[id]` | Writing workspace     | Editor, timer, word count, analysis                                                                                         |
| `/writing/history`       | Attempt history       | Attempt list, filters, assessment summary                                                                                   |

Suggested reusable components:

- `WritingDashboard`
- `WritingTaskSelector`
- `WritingPromptCard`
- `WritingPromptDetail`
- `TaskOneVisual` <!-- changed: added with the Task 1 visual -->
- `WritingEditor`
- `WritingAutosaveIndicator`
- `WritingTimer`
- `WordCountIndicator`
- `LinkerAnalysisPanel`
- `RepetitionAnalysisPanel`
- `BandDescriptorAssessment`
- `ModelAnswerViewer`
- `WritingAttemptHistory`

### New Speaking pages and components

| Route                      | Purpose                     | Main components                                                                                                       |
| -------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `/speaking`                | Speaking Lab dashboard      | Part selector, recent attempts                                                                                        |
| `/speaking/part-1`         | Part 1 question library     | Question cards                                                                                                        |
| `/speaking/part-2`         | Part 2 cue cards            | Cue card, preparation timer                                                                                           |
| `/speaking/part-3`         | Part 3 discussion questions | Question groups                                                                                                       |
| `/speaking/questions/[id]` | Practise one question       | Question, useful expressions, timers, recorder <!-- changed: added; P11.3 had no route, owner decision 2026-12-14 --> |
| `/speaking/attempts/[id]`  | Attempt review              | Playback, transcript, assessment                                                                                      |
| `/speaking/history`        | Attempt history             | Saved attempts                                                                                                        |

Reusable components:

- `SpeakingPartSelector`
- `SpeakingQuestionCard`
- `CueCard`
- `PreparationTimer`
- `SpeakingTimer`
- `AudioRecorder`
- `AudioPlayback`
- `TranscriptionPanel`
- `UsefulExpressionsPanel`
- `SpeakingSelfAssessment`
- `SpeakingAttemptHistory`

### Progress page

| Route       | Purpose          | Main components                                                 |
| ----------- | ---------------- | --------------------------------------------------------------- |
| `/progress` | Unified progress | Overview numbers, activity list, Writing and Speaking summaries |

Reusable components:

- `ProgressOverview`
- `VocabularyProgress`
- `WritingProgress`
- `SpeakingProgress`
- `ActivityTimeline`
- `ProgressEmptyState`

The page is mostly numbers and lists. At most one small trend, shown only with 3 or more data points, as token-styled SVG with no charting dependency. <!-- changed: owner decision 2026-12-14; tokens-only rule, decision #94 and UX_PRINCIPLES -->

New visual patterns (editor, timers, recorder, Task 1 visuals, progress summaries) are documented in docs/DESIGN.md and shown in `/design-system` when they are built (CLAUDE.md). <!-- changed: added the project's design rule -->

## Tech decisions

### Framework and libraries

| Technology          | Decision                | Reason                                                                                                                                                                                                                 |
| ------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js 16.4.6      | Keep existing version   | App Router, server components, route handlers                                                                                                                                                                          |
| React 19.2.8        | Keep                    | Existing application foundation                                                                                                                                                                                        |
| TypeScript          | Keep strict             | Type safety and portfolio quality                                                                                                                                                                                      |
| Tailwind CSS 4      | Keep                    | Existing styling system, through tokens and type roles                                                                                                                                                                 |
| shadcn/ui and Radix | Keep                    | Accessible reusable components                                                                                                                                                                                         |
| Lucide              | Keep                    | Existing icon system                                                                                                                                                                                                   |
| PostgreSQL          | Keep                    | Relational data and ownership constraints                                                                                                                                                                              |
| Drizzle ORM         | Keep                    | Existing schema and migration patterns                                                                                                                                                                                 |
| Better Auth 1.7.7   | Keep                    | Existing authentication                                                                                                                                                                                                |
| Zod 4.6.7           | Keep                    | Runtime validation (PR #68 merged) <!-- changed: the update is done -->                                                                                                                                                |
| Vitest              | Keep                    | Unit, integration and HTTP end-to-end tests <!-- changed: Vitest also runs the e2e suite -->                                                                                                                           |
| Playwright          | Add (dev dependency)    | 3–5 browser tests for critical journeys only, run in CI with Chromium; logged in the ARCHITECTURE.md decision log when added. <!-- changed: owner decision 2026-12-14; the plan assumed Playwright already existed --> |
| IndexedDB           | Native browser API      | Local audio recording persistence                                                                                                                                                                                      |
| MediaRecorder       | Native browser API      | Speaking audio recording                                                                                                                                                                                               |
| Web Speech API      | Progressive enhancement | Optional Chrome/Edge transcription                                                                                                                                                                                     |

<!-- changed: owner decision 2026-12-14: LanguageTool removed from the MVP stack -->

Do not introduce Redux, a new backend, a separate auth provider, a paid AI API or a new database.

### Architecture

Continue the existing feature-oriented structure. Follow existing conventions rather than moving working files simply to match this diagram. <!-- changed: diagram corrected to the real layout -->

```text
src/
  app/
    (public)/
    (auth)/
    (app)/
      writing/
      speaking/
      progress/
    api/
      writing/
      speaking/
  components/
    ui/          # shadcn primitives, restyled to tokens
    lexora/      # Lexora product components
    shell/       # app shell and navigation (there is no layout/ folder)
  features/
    writing/     # screen composition; flat files, as in features/bank and features/practice
    speaking/
    progress/
  language/      # language engine; the only way to read language
  learning/      # pure learning logic (scheduler, selection, focus)
  writing/       # pure, unit-tested text analysis, word count and timer logic, as learning/ is
  speaking/      # pure timer and recording-state logic
  lib/
  server/
    auth/
    db/
    http/        # same-origin, responses, rate limits
    repositories/
    content/
    writing/     # server orchestration, as server/learning/ is
    speaking/
    progress/
```

Features don't import each other (CLAUDE.md).

### Content organization

Add curated content alongside the current content system:

```text
content/
  intents/
  items/
  sources.yaml
  writing/
    prompts/
    model-answers/
  speaking/
    part-1/
    part-2/
    part-3/
```

Content should be versioned, validated and imported through a controlled script, just like existing language content: `pnpm content:check` and `pnpm content:import` are extended, not duplicated. IDs are permanent, every file names its source in `sources.yaml`, and the importer refuses an import in which published content disappears (content/README.md). <!-- changed: named the existing pipeline's rules -->

### Local draft preview

Content drafted by Claude stays `status: draft`, and drafts never appear in production. A local-only "show drafts" mode lets pages be built and checked against draft content: <!-- changed: owner decision 2026-12-14 -->

- It is on only when all four hold: the app was built for development (`next dev`, never `next build`), `NODE_ENV` is `development` at run time, `LEXORA_SHOW_DRAFTS=1` is set, and `VERCEL` is unset. <!-- changed: a fourth condition, the build-time one, was added in P8.11, owner decision 2026-12-14 --> Any other combination ignores the flag, so a production build (`pnpm build`, Vercel) can never enable it. One server-only function decides it, read through `serverEnv()`, with unit tests for every combination.
- Draft content shown in this mode carries a visible "Draft" label.
- The owner reviews and publishes the content a phase uses before its phase PR; each phase's closing step has a checklist item for it.

### Releasing content

Publishing content is a content edit (`status: published`) followed by `pnpm content:import` in the release runbook. <!-- changed: added; ties the review checklist to the existing release process -->

### Environment variables

Reuse existing database, auth, email and deployment environment variables. Do not invent new values or commit secrets.

Potential new variables:

| Variable             | Purpose                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `LEXORA_SHOW_DRAFTS` | Local draft preview; works only under `next dev` with `VERCEL` unset. Never set in production. |

Keep it server-only, read through `serverEnv()` in `src/server/env.ts` and listed in `.env.example`. <!-- changed: owner decision 2026-12-14; LanguageTool variables removed with the feature, draft preview added; the project's env rule -->

No API keys are required for the MVP unless the chosen provider explicitly requires one.

### Free-tier deployment strategy

- Keep the existing Vercel and Neon arrangement.
- Use existing production PostgreSQL.
- Avoid storing audio files on Vercel's filesystem.
- Store Speaking audio in IndexedDB for the MVP.
- Do not introduce a service that requires a credit card or paid tier to operate the MVP.

### Quality standards

Every feature should have:

- Zod validation.
- Loading, empty, error and success states.
- Mobile-responsive UI.
- Authentication and ownership checks where appropriate.
- Unit tests for business logic.
- Integration tests for persistence.
- End-to-end tests over HTTP for important user journeys. Business logic, including autosave state, timers and recording state, is covered by unit tests; Playwright is kept to the 3–5 critical browser journeys listed under Q4. <!-- changed: owner decision 2026-12-14 -->
- Keyboard accessibility.
- No silent data loss.
- Clear privacy communication.
- Documentation kept current: docs/ROADMAP.md status, ARCHITECTURE.md decision log, DESIGN.md for new patterns. <!-- changed: CLAUDE.md requires it for significant changes -->
