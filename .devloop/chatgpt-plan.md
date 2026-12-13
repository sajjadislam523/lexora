<!--
Extracted from the ChatGPT chat "IELTS SaaS Website Plan (3)" on 2026-12-14.
Note added after extraction: this plan was written before PR #68 (Zod 4.6.7) was merged.
PR #68 is now merged into main. Treat P1.2 as done and use the current main as the baseline.
-->

# SPEC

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
- No paid AI APIs in the MVP.
- Existing Next.js, React, PostgreSQL, Drizzle and Better Auth architecture remains the foundation.
- Deterministic, testable functionality takes priority over AI-generated feedback.
- Mobile-responsive, accessible and polished UI.
- Do not rebuild features that already work.
- Keep the product deployable at the end of every phase.

**Current baseline clarification:** The Git history you supplied shows `main` at `b3288a3`, containing PR #69. It does not show a PR #68 merge commit. Therefore, treat the Zod 4.6.7 update as a pending maintenance prerequisite unless you have since merged it. The deployed Next.js security update is 16.4.6, not the older 16.3.8 in the pasted stack summary.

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
2. See due and recommended learning items.
3. Complete an exercise.
4. Submit an answer.
5. Receive deterministic feedback.
6. Update review state and mistake evidence.
7. Return to the Bank or Home.

(exists) The scheduler, review pipeline, practice selection and mistake-focused practice are already implemented.

**3. IELTS Writing**

1. Open Writing Lab.
2. Select Academic Task 1 or Task 2.
3. Choose a prompt.
4. Start a timed or untimed attempt.
5. Write and autosave a draft.
6. Check word count, linking words and repeated vocabulary.
7. Optionally request grammar checking through LanguageTool.
8. Complete band-descriptor self-assessment.
9. Compare with an authored model answer.
10. Save the attempt and view previous attempts.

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

| Feature                           | What it does                                            | Acceptance criteria                                             |
| --------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| Public landing page (exists)      | Introduces Lexora and its value.                        | Responsive, accessible and links to Explore and authentication. |
| Explore (exists)                  | Public discovery of curated language.                   | Search results, filters and pagination work.                    |
| Language pages (exists)           | Explain meanings, examples and usage.                   | Correct content, related expressions and useful navigation.     |
| Finder (exists)                   | Helps users find expressions based on intended meaning. | Deterministic retrieval and useful alternatives.                |
| Language Bank (exists)            | Stores personally saved meanings.                       | Save, unsave, filters and learning states work.                 |
| Practice (exists)                 | Provides vocabulary exercises.                          | Exercise submission updates learning evidence correctly.        |
| Review scheduler (exists)         | Determines what needs review.                           | Due-state and scheduling behaviour are deterministic.           |
| Mistake-focused practice (exists) | Focuses on recurring mistakes.                          | Repeated mistakes influence practice and resolution rules work. |
| Home (exists)                     | Summarizes learning activity.                           | Shows saved, learning, due and ready items accurately.          |
| Settings (exists)                 | Manages user preferences and profile.                   | Protected and functional.                                       |
| Authentication (exists)           | Provides email/password authentication.                 | Sign-up, verification, sign-in, reset and sign-out work.        |

### B. Writing Lab — full MVP

**W1. Writing workspace**

- Task 1 and Task 2 sections.
- IELTS Academic prompt selection.
- Prompt instructions, topic, recommended duration and word minimum.
- Responsive editor.
- Clear writing and attempt navigation.

Acceptance criteria:

- Users can select either task type.
- Prompts are categorized and have valid instructions.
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
- Concurrent saves do not overwrite newer content with older content.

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
- Minimums are configurable rather than hardcoded throughout the interface.
- Timer expiration does not automatically submit or delete a draft.

**W4. Linking-word analysis**

- Identify linking words and phrases.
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
- Suggest relevant alternatives from the language bank and content system.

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
- Descriptor explanations are available.
- Self-assessment is explicitly presented as an estimate, not an official IELTS band score.
- Previous assessments can be revisited.

**W7. Model answers**

- Curated model answers for selected prompts.
- Clear answer structure and organization.
- Highlight useful vocabulary and expressions.
- Explain why an expression works in context.

Acceptance criteria:

- Model answers are linked to their prompts.
- Users can compare their attempt with a model answer without losing their draft.
- All model answers have editorially reviewed content.
- No copyrighted IELTS test answers are copied without permission.

**W8. Saved attempts and history**

- Save writing attempts.
- Associate attempts with users and prompts.
- Store draft, final submission, timestamps and assessment.
- Show attempt history.
- Reopen previous attempts.

Acceptance criteria:

- Each attempt belongs to the authenticated user.
- Users cannot access another user's attempts.
- A saved attempt retains its assessment and draft.
- Editing an old attempt does not accidentally overwrite a different attempt.

**W9. Optional grammar checking**

- Integrate the free LanguageTool public API behind a feature flag.
- Send text only when the user explicitly requests checking.
- Show grammar and spelling suggestions.
- Allow users to accept or ignore individual suggestions.

Acceptance criteria:

- Disabled by default until verified and enabled.
- No grammar API call occurs while typing.
- API failures do not block writing or autosave.
- Text is not sent without user action.
- Requests are bounded in size and rate.
- Clearly disclose that text is sent to an external service.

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

- Timers work reliably when a user switches tabs.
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
- Group by function, such as giving opinions, explaining reasons, comparing and describing experiences.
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

- Vocabulary learning statistics.
- Writing attempts and assessment history.
- Speaking attempts and assessment history.
- Activity history and recent practice.

Acceptance criteria:

- All statistics are derived from existing and new persisted records.
- No duplicate scoring engine is introduced.
- Empty states are useful for new learners.

**P2. Progress insights**

- Show activity trends.
- Display Writing and Speaking assessment changes.
- Highlight practice consistency.
- Show the most commonly repeated vocabulary or mistakes where evidence supports it.

Acceptance criteria:

- Trends use actual stored data.
- Small sample sizes are labelled.
- Self-assessment is never represented as an official IELTS score.

### E. Product quality

**Q1. Responsive and accessible experience**

Acceptance criteria:

- No horizontal overflow at 390, 430, 768, 1024, 1280 and 1440px.
- Keyboard navigation and visible focus.
- Proper labels and accessible dialogs.
- Reduced-motion support.

**Q2. Error, loading and empty states**

Acceptance criteria:

- Every asynchronous feature has loading, success and failure feedback.
- Empty states explain what the user can do next.
- API errors do not cause data loss.

**Q3. Security and data integrity**

Acceptance criteria:

- All learner-specific APIs authenticate users.
- User ownership is enforced server-side.
- Input validation uses Zod.
- Rate limits protect expensive operations.
- No secrets are exposed in client bundles.
- Database migrations are tested and reversible where practical.

**Q4. Production quality**

Acceptance criteria:

- CI passes.
- Production build succeeds.
- Critical flows are covered by E2E tests.
- Deployment and production smoke tests succeed.
- No learner data is unintentionally modified.

## Not in MVP (later)

These features are intentionally excluded from the 4–6 week target.

| Feature                                     | Future direction                                                                       |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| AI Writing feedback                         | AI-powered band estimates, detailed feedback and personalized improvement suggestions. |
| AI Speaking feedback                        | Pronunciation, fluency, grammar and vocabulary analysis.                               |
| AI conversation practice                    | Interactive speaking partner.                                                          |
| Live speaking transcription on all browsers | Cross-browser transcription and more robust speech processing.                         |
| Cloud audio storage                         | Persistent audio across devices, with storage limits and deletion controls.            |
| Advanced Writing editor                     | Rich formatting, document comparison and version history.                              |
| Automatic essay scoring                     | Carefully evaluated scoring model with clear limitations.                              |
| IELTS mock examination                      | Full timed Listening, Reading, Writing and Speaking simulations.                       |
| Listening Lab                               | Audio-based exercises and comprehension tests.                                         |
| Reading Lab                                 | Passage-based questions and timed practice.                                            |
| More exercise types                         | Sentence construction, cloze tests, transformation and contextual usage.               |
| Personalized learning recommendations       | Recommendations based on learner performance and recurring mistakes.                   |
| Teacher/admin content management            | Editorial dashboard for prompts, questions, model answers and language content.        |
| Advanced analytics                          | Long-term trends and detailed learning insights.                                       |
| Mobile application                          | Dedicated mobile experience if demand justifies it.                                    |
| Payments and subscriptions                  | Only when there is a validated business case.                                          |
| Social/community learning                   | Sharing answers and peer review.                                                       |

## Data model

The database should extend the existing Drizzle/PostgreSQL architecture. Do not duplicate current language or learner tables.

The types below describe the logical schema and proposed additions. Match naming and conventions to the actual repository before implementing migrations.

### 1. Existing authentication tables (exists)

| Table           | Important fields                                                 | Purpose                      |
| --------------- | ---------------------------------------------------------------- | ---------------------------- |
| `users`         | `id`, `name`, `email`, `emailVerified`, `createdAt`, `updatedAt` | User accounts                |
| `sessions`      | `id`, `userId`, `token`, `expiresAt`                             | Authentication sessions      |
| `accounts`      | `id`, `userId`, provider fields                                  | Account credentials          |
| `verifications` | verification identifiers and expiry                              | Email verification and reset |
| `rate_limits`   | key, count, expiry                                               | Auth-related rate limiting   |

Better Auth owns the authentication schema. Do not manually duplicate its responsibilities.

### 2. Existing language content tables (exists)

| Table                  | Important fields                               | Purpose                  |
| ---------------------- | ---------------------------------------------- | ------------------------ |
| `content_sources`      | source metadata                                | Content provenance       |
| `content_releases`     | release version, status, timestamps            | Content versioning       |
| `language_items`       | id, slug, type, title and status               | Canonical language items |
| `item_forms`           | itemId, form, formType                         | Alternative forms        |
| `item_slug_history`    | itemId, slug                                   | Slug history             |
| `senses`               | itemId, definition, level and related metadata | Individual meanings      |
| `examples`             | senseId, sentence and explanation              | Example sentences        |
| `collocations`         | senseId, phrase and explanation                | Common combinations      |
| `preposition_patterns` | senseId and pattern fields                     | Preposition usage        |
| `frames`               | structural language patterns                   | Sentence frames          |
| `relations`            | source/target language relationships           | Related vocabulary       |
| `linker_details`       | linker metadata                                | Linking expressions      |
| `mistakes`             | mistake content and explanations               | Common errors            |
| `intents`              | intent metadata                                | Intended meaning         |
| `intent_triggers`      | intent and trigger terms                       | Search matching          |
| `intent_entries`       | intent and linked content                      | Retrieval relationships  |

These remain the source of truth for useful expressions in Writing and Speaking.

### 3. Existing learner tables (exists)

| Table              | Important fields                       | Purpose           |
| ------------------ | -------------------------------------- | ----------------- |
| `saved_senses`     | userId, senseId, createdAt             | Saved language    |
| `review_cards`     | userId, senseId, stage, dueAt          | Review scheduling |
| `review_log`       | userId, senseId, answer and timestamps | Learning evidence |
| `learner_profiles` | userId and preferences                 | Learner profile   |
| `request_limits`   | userId/key and limits                  | API protection    |

### 4. New Writing tables

`writing_prompts`: stores curated IELTS Academic prompts.

| Field              | Type      | Description                      |
| ------------------ | --------- | -------------------------------- |
| `id`               | UUID      | Primary key                      |
| `taskType`         | enum      | `task_1` or `task_2`             |
| `title`            | varchar   | Display title                    |
| `prompt`           | text      | Full question                    |
| `topic`            | varchar   | Topic category                   |
| `instructions`     | text      | Candidate instructions           |
| `minimumWords`     | integer   | Minimum recommended words        |
| `suggestedMinutes` | integer   | Suggested duration               |
| `difficulty`       | enum      | Beginner, intermediate, advanced |
| `isPublished`      | boolean   | Publication status               |
| `createdAt`        | timestamp | Creation time                    |
| `updatedAt`        | timestamp | Last update                      |

Task 1 prompts should also support question-specific metadata, such as chart type, process, map or comparison. Use a validated JSON field or a dedicated typed metadata structure.

`writing_model_answers`

| Field                | Type              | Description                          |
| -------------------- | ----------------- | ------------------------------------ |
| `id`                 | UUID              | Primary key                          |
| `promptId`           | UUID              | Related prompt                       |
| `content`            | text              | Model answer                         |
| `intro`              | text, nullable    | Optional editorial introduction      |
| `annotations`        | JSONB             | Useful phrases and explanations      |
| `editorialBandLabel` | varchar, nullable | Editorially assigned reference label |
| `isPublished`        | boolean           | Publication status                   |
| `createdAt`          | timestamp         | Creation time                        |

Do not represent model-answer band labels as guaranteed IELTS scores.

`writing_attempts`

| Field            | Type                | Description                      |
| ---------------- | ------------------- | -------------------------------- |
| `id`             | UUID                | Primary key                      |
| `userId`         | UUID                | Owner                            |
| `promptId`       | UUID                | Related prompt                   |
| `title`          | varchar, nullable   | User-defined title               |
| `draft`          | text                | Current draft                    |
| `status`         | enum                | `draft`, `completed`, `archived` |
| `startedAt`      | timestamp           | Start time                       |
| `completedAt`    | timestamp, nullable | Completion time                  |
| `elapsedSeconds` | integer             | Recorded writing duration        |
| `wordCount`      | integer             | Last calculated count            |
| `createdAt`      | timestamp           | Creation time                    |
| `updatedAt`      | timestamp           | Last save                        |

`writing_assessments`

| Field                     | Type           | Description                           |
| ------------------------- | -------------- | ------------------------------------- |
| `id`                      | UUID           | Primary key                           |
| `attemptId`               | UUID           | Related attempt                       |
| `userId`                  | UUID           | Owner, for authorization and querying |
| `taskAchievementResponse` | integer        | Self-assessment rating                |
| `coherenceCohesion`       | integer        | Self-assessment rating                |
| `lexicalResource`         | integer        | Self-assessment rating                |
| `grammarAccuracy`         | integer        | Self-assessment rating                |
| `notes`                   | text, nullable | Personal observations                 |
| `createdAt`               | timestamp      | Assessment time                       |

Use an explicit scale, for example 1–9. Preserve previous assessments rather than silently replacing them if the user reassesses an attempt.

### 5. New Speaking tables

`speaking_questions`

| Field                | Type      | Description                  |
| -------------------- | --------- | ---------------------------- |
| `id`                 | UUID      | Primary key                  |
| `part`               | enum      | `part_1`, `part_2`, `part_3` |
| `topic`              | varchar   | Topic                        |
| `question`           | text      | Question or cue card         |
| `followUpQuestions`  | JSONB     | Optional follow-ups          |
| `preparationSeconds` | integer   | Default 60 for Part 2        |
| `speakingSeconds`    | integer   | Default 120 for Part 2       |
| `difficulty`         | enum      | Difficulty                   |
| `isPublished`        | boolean   | Publication status           |
| `createdAt`          | timestamp | Creation time                |

`speaking_attempts`

| Field                 | Type              | Description                            |
| --------------------- | ----------------- | -------------------------------------- |
| `id`                  | UUID              | Primary key                            |
| `userId`              | UUID              | Owner                                  |
| `questionId`          | UUID              | Related question                       |
| `transcript`          | text, nullable    | Optional browser-generated transcript  |
| `audioStorageType`    | enum, nullable    | `indexeddb` or future storage provider |
| `audioStorageKey`     | varchar, nullable | Local recording identifier             |
| `durationSeconds`     | integer           | Recording duration                     |
| `fluencyRating`       | integer, nullable | Self-assessment                        |
| `vocabularyRating`    | integer, nullable | Self-assessment                        |
| `grammarRating`       | integer, nullable | Self-assessment                        |
| `pronunciationRating` | integer, nullable | Self-assessment                        |
| `notes`               | text, nullable    | Personal notes                         |
| `createdAt`           | timestamp         | Creation time                          |
| `updatedAt`           | timestamp         | Last update                            |

**Important audio design decision:** Keep recorded audio in browser IndexedDB for the MVP. Store only metadata and the local recording identifier in PostgreSQL. This avoids relying on temporary Vercel filesystem storage or introducing a paid storage dependency.

Users must be told that local recordings are device/browser-specific and may be lost if browser data is cleared. Cloud recording storage can be added later.

### 6. Future-proof AI data design

Do not build an AI feedback system now. However, avoid designing the Writing and Speaking tables in ways that prevent it.

Future extension: `feedback_reports`

| Field         | Type      | Description                |
| ------------- | --------- | -------------------------- |
| `id`          | UUID      | Primary key                |
| `userId`      | UUID      | Owner                      |
| `attemptType` | enum      | Writing or Speaking        |
| `attemptId`   | UUID      | Related attempt            |
| `provider`    | varchar   | AI provider                |
| `model`       | varchar   | Model identifier           |
| `feedback`    | JSONB     | Structured response        |
| `status`      | enum      | Pending, completed, failed |
| `createdAt`   | timestamp | Creation time              |

This table is a later addition, not an MVP migration.

### 7. Important database relationships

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

Follow the existing route-handler and repository patterns. Use Better Auth session validation and Zod request validation.

All user-owned endpoints must enforce ownership server-side.

### Existing APIs (exists)

| Method | Path                        | Purpose                 |
| ------ | --------------------------- | ----------------------- |
| GET    | `/api/auth/[...all]`        | Better Auth handler     |
| POST   | `/api/auth/[...all]`        | Better Auth handler     |
| GET    | `/api/bank/saved`           | Retrieve saved language |
| POST   | `/api/bank/saved`           | Save a meaning          |
| DELETE | `/api/bank/saved/[senseId]` | Unsave a meaning        |
| POST   | `/api/review/answers`       | Submit practice answers |

### Writing API

| Method | Path                                      | Purpose                | Request / response                                                                |
| ------ | ----------------------------------------- | ---------------------- | --------------------------------------------------------------------------------- |
| GET    | `/api/writing/prompts`                    | List prompts           | Query: `taskType`, `topic`, `page`. Response: paginated prompts.                  |
| GET    | `/api/writing/prompts/[id]`               | Get prompt             | Response: prompt and published model-answer metadata.                             |
| GET    | `/api/writing/attempts`                   | List attempts          | Query: `status`, `taskType`, `page`. Response: user's attempts.                   |
| POST   | `/api/writing/attempts`                   | Create attempt         | Body: `{ promptId, title? }`. Response: created attempt.                          |
| GET    | `/api/writing/attempts/[id]`              | Retrieve attempt       | Response: draft, prompt and latest assessment.                                    |
| PATCH  | `/api/writing/attempts/[id]`              | Save draft             | Body: `{ draft, elapsedSeconds? }`. Response: updated attempt and save timestamp. |
| POST   | `/api/writing/attempts/[id]/complete`     | Complete attempt       | Body: `{ elapsedSeconds }`. Response: completed attempt.                          |
| POST   | `/api/writing/attempts/[id]/assessments`  | Save self-assessment   | Body: four criterion ratings and optional notes. Response: assessment.            |
| GET    | `/api/writing/attempts/[id]/assessments`  | Assessment history     | Response: assessment list.                                                        |
| GET    | `/api/writing/prompts/[id]/model-answers` | Retrieve model answers | Response: published answers and annotations.                                      |
| POST   | `/api/writing/analyze`                    | Analyze draft          | Body: `{ text }`. Response: linker and repetition findings.                       |

For `/api/writing/analyze`, use deterministic server-side analysis and strict input limits. Do not persist draft text through this endpoint.

### Optional LanguageTool API

| Method | Path                         | Purpose                | Request / response                                              |
| ------ | ---------------------------- | ---------------------- | --------------------------------------------------------------- |
| POST   | `/api/writing/grammar-check` | Optional grammar check | Body: `{ text }`. Response: normalized suggestions and offsets. |

Requirements:

- Feature flag disabled by default.
- Server-side proxy only.
- Input size and request rate limits.
- Timeout and graceful failure.
- Never expose the LanguageTool API endpoint as an unrestricted public proxy.
- Disclose external processing.

### Speaking API

| Method | Path                           | Purpose          | Request / response                                                                                 |
| ------ | ------------------------------ | ---------------- | -------------------------------------------------------------------------------------------------- |
| GET    | `/api/speaking/questions`      | List questions   | Query: `part`, `topic`, `page`. Response: question list.                                           |
| GET    | `/api/speaking/questions/[id]` | Get question     | Response: question and related prompts.                                                            |
| GET    | `/api/speaking/attempts`       | List attempts    | Response: user's saved attempts.                                                                   |
| POST   | `/api/speaking/attempts`       | Save attempt     | Body: `{ questionId, transcript?, durationSeconds, ratings?, notes? }`. Response: created attempt. |
| GET    | `/api/speaking/attempts/[id]`  | Retrieve attempt | Response: attempt metadata and assessment.                                                         |
| PATCH  | `/api/speaking/attempts/[id]`  | Update attempt   | Body: `{ transcript?, ratings?, notes? }`. Response: updated attempt.                              |
| DELETE | `/api/speaking/attempts/[id]`  | Delete attempt   | Response: `{ success: true }`.                                                                     |

Audio blobs remain in IndexedDB and are not uploaded through these APIs.

### Progress API

| Method | Path                     | Purpose           | Response                                           |
| ------ | ------------------------ | ----------------- | -------------------------------------------------- |
| GET    | `/api/progress/overview` | Overall summary   | Vocabulary, Writing, Speaking and activity counts. |
| GET    | `/api/progress/writing`  | Writing progress  | Attempts, assessment history and task breakdown.   |
| GET    | `/api/progress/speaking` | Speaking progress | Attempts, assessment history and part breakdown.   |

Progress should be derived from source records. Avoid storing duplicated aggregate counts unless performance later justifies it.

### Common API behaviour

- `401` — unauthenticated.
- `403` — authenticated but unauthorized.
- `404` — resource not found or inaccessible.
- `400` — invalid input.
- `429` — rate limit exceeded.
- `500` — unexpected server error.

Use a consistent error shape:

```ts
{
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  }
}
```

Never return stack traces or internal database errors to clients.

## Pages and components

### Existing routes

| Route              | Purpose                      | Main components                       |
| ------------------ | ---------------------------- | ------------------------------------- |
| `/`                | Landing page                 | Hero, feature overview, CTA           |
| `/explore`         | Public discovery             | Search, filters, results              |
| `/language/[slug]` | Language details             | Definition, examples, related content |
| `/sign-in`         | Sign in                      | Authentication form                   |
| `/sign-up`         | Registration                 | Registration form                     |
| `/verify-email`    | Email verification           | Verification state                    |
| `/forgot-password` | Password reset request       | Email form                            |
| `/reset-password`  | Password reset               | Password form                         |
| `/home`            | Learning overview            | Learning summary, due items           |
| `/finder`          | Intent-based language search | Finder interface                      |
| `/bank`            | Personal language bank       | Bank list, filters                    |
| `/practice`        | Language exercises           | Exercise workspace                    |
| `/settings`        | Profile and preferences      | Settings forms                        |
| `/writing`         | Writing Lab                  | Currently placeholder                 |
| `/speaking`        | Speaking Lab                 | Currently placeholder                 |
| `/progress`        | Progress dashboard           | Currently placeholder                 |
| `/design-system`   | Internal design reference    | Component showcase                    |

### New Writing pages and components

| Route                    | Purpose               | Main components                           |
| ------------------------ | --------------------- | ----------------------------------------- |
| `/writing`               | Writing Lab dashboard | Task selector, recent attempts, prompts   |
| `/writing/task-1`        | Task 1 prompt library | Prompt cards, topic filters               |
| `/writing/task-2`        | Task 2 prompt library | Prompt cards, topic filters               |
| `/writing/prompts/[id]`  | Prompt detail         | Prompt instructions, model-answer preview |
| `/writing/attempts/[id]` | Writing workspace     | Editor, timer, word count, analysis       |
| `/writing/history`       | Attempt history       | Attempt list, filters, assessment summary |

Suggested reusable components:

- `WritingDashboard`
- `WritingTaskSelector`
- `WritingPromptCard`
- `WritingPromptDetail`
- `WritingEditor`
- `WritingAutosaveIndicator`
- `WritingTimer`
- `WordCountIndicator`
- `LinkerAnalysisPanel`
- `RepetitionAnalysisPanel`
- `GrammarSuggestionsPanel`
- `BandDescriptorAssessment`
- `ModelAnswerViewer`
- `WritingAttemptHistory`

### New Speaking pages and components

| Route                     | Purpose                     | Main components                  |
| ------------------------- | --------------------------- | -------------------------------- |
| `/speaking`               | Speaking Lab dashboard      | Part selector, recent attempts   |
| `/speaking/part-1`        | Part 1 question library     | Question cards                   |
| `/speaking/part-2`        | Part 2 cue cards            | Cue card, preparation timer      |
| `/speaking/part-3`        | Part 3 discussion questions | Question groups                  |
| `/speaking/attempts/[id]` | Attempt review              | Playback, transcript, assessment |
| `/speaking/history`       | Attempt history             | Saved attempts                   |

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

| Route       | Purpose          | Main components                                                |
| ----------- | ---------------- | -------------------------------------------------------------- |
| `/progress` | Unified progress | Overview cards, activity chart, Writing and Speaking summaries |

Reusable components:

- `ProgressOverview`
- `VocabularyProgress`
- `WritingProgress`
- `SpeakingProgress`
- `ActivityTimeline`
- `ProgressEmptyState`

Keep charts lightweight. Do not introduce a heavy charting dependency if a small existing-compatible visualization is sufficient.

## Tech decisions

### Framework and libraries

| Technology                        | Decision                | Reason                                                                                       |
| --------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------- |
| Next.js 16.4.6                    | Keep existing version   | App Router, server components, API handlers                                                  |
| React 19.2.8                      | Keep                    | Existing application foundation                                                              |
| TypeScript                        | Keep strict             | Type safety and portfolio quality                                                            |
| Tailwind CSS 4                    | Keep                    | Existing styling system                                                                      |
| shadcn/ui and Radix               | Keep                    | Accessible reusable components                                                               |
| Lucide                            | Keep                    | Existing icon system                                                                         |
| PostgreSQL                        | Keep                    | Relational data and ownership constraints                                                    |
| Drizzle ORM                       | Keep                    | Existing schema and migration patterns                                                       |
| Better Auth 1.7.7                 | Keep                    | Existing authentication                                                                      |
| Zod                               | Keep                    | Runtime validation; complete the pending security update to 4.6.7 if PR #68 remains unmerged |
| Vitest                            | Keep                    | Unit and integration tests                                                                   |
| Playwright / existing E2E tooling | Keep                    | Browser-based verification                                                                   |
| IndexedDB                         | Native browser API      | Local audio recording persistence                                                            |
| MediaRecorder                     | Native browser API      | Speaking audio recording                                                                     |
| Web Speech API                    | Progressive enhancement | Optional Chrome/Edge transcription                                                           |
| LanguageTool                      | Optional external API   | Free grammar suggestions, behind a feature flag                                              |

Do not introduce Redux, a new backend, a separate auth provider, a paid AI API or a new database.

### Architecture

Continue the existing feature-oriented structure:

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
      progress/
  components/
    ui/
    layout/
  features/
    writing/
      components/
      hooks/
      schemas/
      services/
      types/
    speaking/
      components/
      hooks/
      schemas/
      services/
      types/
    progress/
      components/
      services/
  language/
  learning/
  lib/
  server/
    auth/
    db/
    repositories/
    content/
    writing/
    speaking/
    progress/
```

Follow existing conventions rather than moving working files simply to match this diagram.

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

Content should be versioned, validated and imported through a controlled script, just like existing language content.

### Environment variables

Reuse existing database, auth, email and deployment environment variables. Do not invent new values or commit secrets.

Potential new variables:

| Variable                       | Purpose                                                 |
| ------------------------------ | ------------------------------------------------------- |
| `LANGUAGETOOL_ENABLED`         | Enable/disable optional grammar checking; default false |
| `LANGUAGETOOL_API_URL`         | Server-side LanguageTool endpoint                       |
| `LANGUAGETOOL_TIMEOUT_MS`      | Request timeout                                         |
| `LANGUAGETOOL_MAX_TEXT_LENGTH` | Maximum submitted text size                             |

Keep all LanguageTool variables server-only.

No API keys are required for the MVP unless the chosen provider explicitly requires one.

### Free-tier deployment strategy

- Keep the existing Vercel and Neon arrangement.
- Use existing production PostgreSQL.
- Avoid storing audio files on Vercel's filesystem.
- Store Speaking audio in IndexedDB for the MVP.
- Keep grammar checking optional because public API availability and limits can change.
- Do not introduce a service that requires a credit card or paid tier to operate the MVP.

### Quality standards

Every feature should have:

- Zod validation.
- Loading, empty, error and success states.
- Mobile-responsive UI.
- Authentication and ownership checks where appropriate.
- Unit tests for business logic.
- Integration tests for persistence.
- E2E tests for important user journeys.
- Keyboard accessibility.
- No silent data loss.
- Clear privacy communication.

# ROADMAP

**Target:** 4–6 weeks, with one deployable result at the end of every phase.

The plan contains six phases. Phase 6 and Phase 7 are treated as completed foundation work, not repeated roadmap phases.

A reasonable time allocation:

| Phase | Focus                              | Estimated time |
| ----- | ---------------------------------- | -------------- |
| 1     | Foundation and content preparation | 3–4 days       |
| 2     | Writing Lab core workspace         | 5–7 days       |
| 3     | Writing analysis and assessment    | 4–5 days       |
| 4     | Speaking Lab                       | 4–5 days       |
| 5     | Progress integration               | 3–4 days       |
| 6     | Production QA and portfolio polish | 5–7 days       |

These are planning estimates, not commitments. Keep a small buffer for unexpected database, deployment and browser issues.

## Phase 1: Foundation and Content Preparation

Goal: The existing production application remains healthy, and the Writing/Speaking foundation is ready for implementation.

- [ ] P1.1 Verify the current main baseline: inspect the actual Git history, deployed version, existing Phase 6/7 functionality and current dependency versions. Done when: a short baseline report identifies completed features, outstanding changes and the exact starting commit.
- [ ] P1.2 Resolve pending security maintenance: if PR #68 is still open, review its current state and complete the separately authorized merge/deployment process. Done when: the Zod version and production deployment are verified, or the task is explicitly marked as pending.
- [ ] P1.3 Audit existing architecture: inspect authentication, repositories, route handlers, Drizzle schemas, content imports, UI conventions and tests. Done when: a brief implementation map identifies reusable code and conventions.
- [ ] P1.4 Inspect the three placeholder routes: `/writing`, `/speaking` and `/progress`. Done when: existing navigation and layout behaviour are documented and no duplicate route structure is planned.
- [ ] P1.5 Define Writing prompt content schema: create validated schemas for Task 1 and Task 2 prompts. Done when: sample prompts pass validation and invalid content fails.
- [ ] P1.6 Define Speaking question content schema: support Parts 1, 2 and 3, topics and follow-up questions. Done when: sample questions and cue cards pass validation.
- [ ] P1.7 Create initial Writing content: author at least 8 Task 1 and 12 Task 2 prompts with accurate instructions and topic metadata. Done when: all content passes the content checker.
- [ ] P1.8 Create initial Speaking content: author at least 15 Part 1 questions, 10 Part 2 cue cards and 10 Part 3 questions. Done when: all question records pass validation.
- [ ] P1.9 Create initial model answers: write at least 3 Task 1 and 5 Task 2 editorially reviewed model answers. Done when: every answer is linked to a published prompt and has useful annotations.
- [ ] P1.10 Add database schema for Writing and Speaking: introduce prompts, model answers, attempts, assessments and question tables as appropriate to the existing content architecture. Done when: migrations apply cleanly in a fresh local database.
- [ ] P1.11 Add content import and validation: extend the existing content-check/import workflow. Done when: repeated imports are safe and do not duplicate content.
- [ ] P1.12 Add initial authenticated API foundations: create repositories, Zod schemas and session/ownership helpers. Done when: protected test endpoints reject unauthenticated and unauthorized requests.
- [ ] P1.13 Run regression checks and deploy the foundation. Done when: CI passes, existing Home/Bank/Practice/Explore flows work, and production remains healthy.

## Phase 2: Writing Lab Core Workspace

Goal: A learner can choose an IELTS Academic Writing task, open a prompt, write an answer, autosave it, use a timer and return to the saved attempt.

- [ ] P2.1 Replace the Writing placeholder with a dashboard. Done when: the page displays Task 1, Task 2, recent attempts and useful empty states.
- [ ] P2.2 Build Task 1 prompt library. Done when: users can browse and filter published Task 1 prompts.
- [ ] P2.3 Build Task 2 prompt library. Done when: users can browse and filter published Task 2 prompts.
- [ ] P2.4 Build prompt detail view. Done when: the user sees the complete question, instructions, recommended duration and word minimum.
- [ ] P2.5 Implement attempt creation API. Done when: an authenticated user can create an attempt associated with a valid prompt.
- [ ] P2.6 Implement attempt retrieval API. Done when: users can retrieve only their own attempts.
- [ ] P2.7 Build the Writing editor UI. Done when: a learner can write, edit and navigate a draft comfortably on desktop and mobile.
- [ ] P2.8 Implement autosave with debounce. Done when: drafts survive reloads and failed saves are clearly communicated.
- [ ] P2.9 Handle save races and navigation. Done when: older pending saves cannot overwrite newer text, and unsaved changes are protected.
- [ ] P2.10 Implement word count. Done when: count updates while typing and minimum-word indicators reflect the selected task.
- [ ] P2.11 Implement Writing timer. Done when: start, pause, resume and reset work without losing the draft.
- [ ] P2.12 Add attempt history. Done when: users can view and reopen their previous attempts.
- [ ] P2.13 Add Writing empty, loading and error states. Done when: network failure, no prompts and no attempts all have useful UI.
- [ ] P2.14 Add Writing integration and E2E tests. Done when: a signed-in user can create, edit, save, reload and reopen an attempt.
- [ ] P2.15 Deploy the first Writing Lab version. Done when: production users can complete a basic writing session and recover their draft.

## Phase 3: Writing Intelligence and Assessment

Goal: Writing becomes a genuinely useful IELTS practice workspace with deterministic analysis, self-assessment and model answers.

- [ ] P3.1 Define a deterministic text-analysis service. Done when: pure unit-tested functions can analyze a draft without requiring a database.
- [ ] P3.2 Implement linking-word detection. Done when: known linkers are detected with correct phrase and word boundaries.
- [ ] P3.3 Categorize linking expressions. Done when: results distinguish functions such as contrast, addition, cause and example.
- [ ] P3.4 Detect repeated vocabulary. Done when: repeated content words are identified without flooding the results with common function words.
- [ ] P3.5 Connect analysis to existing language content. Done when: relevant alternatives can link to Lexora language pages.
- [ ] P3.6 Build the analysis panel. Done when: users can inspect detected expressions and repetitions alongside their draft.
- [ ] P3.7 Implement Task 1 and Task 2 band-descriptor definitions. Done when: the correct assessment criteria and explanations appear for each task.
- [ ] P3.8 Build the self-assessment interface. Done when: users can rate all four criteria and add personal notes.
- [ ] P3.9 Persist assessment history. Done when: multiple assessments can be stored and revisited without overwriting earlier ones.
- [ ] P3.10 Build model-answer viewer. Done when: users can open model answers, inspect annotations and return to their own draft.
- [ ] P3.11 Add attempt completion flow. Done when: users can mark an attempt completed without losing their draft or assessment.
- [ ] P3.12 Investigate LanguageTool feasibility. Done when: current free-tier API availability, request limits, privacy implications and browser/server requirements are documented.
- [ ] P3.13 Implement optional LanguageTool integration if feasible. Done when: the feature flag defaults off, user-triggered checks work, and failures never block writing.
- [ ] P3.14 Test the complete Writing journey. Done when: an E2E test creates an attempt, writes a draft, analyzes it, assesses it, views a model answer and revisits history.
- [ ] P3.15 Deploy the completed Writing MVP. Done when: Task 1 and Task 2 workflows are usable in production.

## Phase 4: Speaking Lab

Goal: A learner can practise all three Speaking parts, prepare with cue cards, record answers, replay them and save self-assessments.

- [ ] P4.1 Replace the Speaking placeholder with a dashboard. Done when: Part 1, Part 2 and Part 3 are visible with useful explanations and recent attempts.
- [ ] P4.2 Build Part 1 question library. Done when: questions can be browsed by topic.
- [ ] P4.3 Build Part 2 cue-card library. Done when: cue cards show their topic and bullet-point instructions.
- [ ] P4.4 Build Part 3 question library. Done when: questions are grouped into discussion topics and related follow-ups.
- [ ] P4.5 Build question detail views. Done when: a learner can open a question and see relevant useful expressions.
- [ ] P4.6 Implement preparation timer. Done when: Part 2 users can prepare for one minute, pause and reset.
- [ ] P4.7 Implement speaking timer. Done when: users can practise for two minutes and control the timer.
- [ ] P4.8 Implement MediaRecorder capability detection. Done when: supported and unsupported browser states are handled clearly.
- [ ] P4.9 Implement microphone permission and recording controls. Done when: users can start, stop, discard and replay a recording.
- [ ] P4.10 Implement IndexedDB recording storage. Done when: audio survives normal navigation and reloads in the same browser.
- [ ] P4.11 Handle recording lifecycle and storage errors. Done when: missing audio, quota errors and denied permissions produce clear recovery paths.
- [ ] P4.12 Implement speaking self-assessment. Done when: fluency, vocabulary, grammar and pronunciation ratings can be saved with notes.
- [ ] P4.13 Implement speaking attempt history. Done when: saved attempts can be opened, replayed where audio remains available, edited and deleted.
- [ ] P4.14 Add optional Web Speech API transcription. Done when: Chrome/Edge users can enable transcription and unsupported browsers retain full functionality.
- [ ] P4.15 Add Speaking integration and E2E tests. Done when: users can select a question, record, save, reload and revisit an attempt.
- [ ] P4.16 Deploy Speaking Lab. Done when: all three parts work in production without requiring transcription support.

## Phase 5: Unified Progress and Learning Integration

Goal: Lexora presents a unified picture of vocabulary, Writing and Speaking development without introducing a duplicate learning or scoring engine.

- [ ] P5.1 Audit existing learning statistics. Done when: available vocabulary, review and mistake metrics are documented.
- [ ] P5.2 Define progress metric calculations. Done when: each metric has a clear definition and source table.
- [ ] P5.3 Implement progress overview repository. Done when: authenticated queries return the user's real learning activity.
- [ ] P5.4 Implement Writing progress queries. Done when: attempts, task breakdown and self-assessment history can be retrieved.
- [ ] P5.5 Implement Speaking progress queries. Done when: saved attempts, question-part breakdown and self-assessment history can be retrieved.
- [ ] P5.6 Replace the Progress placeholder. Done when: users see a unified dashboard with vocabulary, Writing and Speaking summaries.
- [ ] P5.7 Add activity history. Done when: recent learning and practice activities are displayed chronologically.
- [ ] P5.8 Add empty states and first-use guidance. Done when: a new learner understands how to start building progress.
- [ ] P5.9 Add simple progress visualizations. Done when: charts or summaries communicate real trends without misleading users with small samples.
- [ ] P5.10 Connect Home to the new Labs. Done when: Home provides useful entry points to continue Writing or Speaking practice.
- [ ] P5.11 Test progress data isolation. Done when: one user's attempts and metrics cannot appear in another user's dashboard.
- [ ] P5.12 Deploy the unified Progress experience. Done when: vocabulary, Writing and Speaking statistics are available in production.

## Phase 6: Production QA, Polish and Portfolio Release

Goal: Lexora becomes a stable, polished and demonstrable portfolio project with reliable core flows and clear documentation.

- [ ] P6.1 Perform a complete route audit. Done when: all public, authentication and signed-in routes are checked for broken links and placeholder content.
- [ ] P6.2 Perform a responsive audit. Done when: critical routes are checked at 390, 430, 768, 1024, 1280 and 1440px with no unintended overflow.
- [ ] P6.3 Perform a keyboard and accessibility audit. Done when: navigation, forms, dialogs, editor controls and timers can be used with a keyboard.
- [ ] P6.4 Audit loading, error and empty states. Done when: all new features handle network and persistence failures clearly.
- [ ] P6.5 Audit authentication and authorization. Done when: all learner-owned API operations enforce session and resource ownership checks.
- [ ] P6.6 Audit API validation and rate limits. Done when: malformed, oversized and repeated requests are safely handled.
- [ ] P6.7 Audit database indexes and query performance. Done when: the most common Writing, Speaking and Progress queries have appropriate indexes and pagination.
- [ ] P6.8 Audit autosave and local audio reliability. Done when: interrupted saves and unavailable recordings are handled without silent data loss.
- [ ] P6.9 Run the complete test suite. Done when: unit, integration, database and E2E checks pass in CI, with pre-existing environmental failures independently explained.
- [ ] P6.10 Run a production smoke test. Done when: a real user can complete discovery, saving, vocabulary practice, Writing and Speaking journeys without errors.
- [ ] P6.11 Verify learner-data integrity. Done when: deployment and migrations have not unintentionally changed existing saved language, review cards or practice history.
- [ ] P6.12 Review production dependencies and security advisories. Done when: direct and production dependency findings are reviewed and actionable issues are resolved or documented.
- [ ] P6.13 Improve landing page and product presentation. Done when: the landing page accurately demonstrates the complete product rather than only its original vocabulary features.
- [ ] P6.14 Update project documentation. Done when: README, architecture documentation, setup instructions, environment variables, testing and deployment procedures are current.
- [ ] P6.15 Prepare portfolio presentation. Done when: screenshots, feature descriptions, architecture diagram and a concise project case study are ready.
- [ ] P6.16 Final release and deployment. Done when: the approved release is tagged, production is verified and the project can be demonstrated from a clean browser session.

## Final implementation guidance

The most important scope decision is to make Writing excellent before expanding Speaking or adding AI.

For the 4–6 week target, prioritize:

1. Reliable Writing autosave and editing.
2. Useful deterministic analysis connected to Lexora's existing vocabulary.
3. Proper self-assessment and model answers.
4. A working Speaking recorder and question library.
5. Unified progress.
6. Production polish and documentation.

Do not let optional LanguageTool integration, transcription compatibility or advanced charts delay the main experience.

### Portfolio-quality outcome

At the end of this roadmap, Lexora should demonstrate more than CRUD and authentication. It should show:

- A structured content architecture with versioned educational content.
- A deterministic language retrieval and learning system.
- A review scheduler and personalized practice selection.
- A full writing workspace with persistence and text analysis.
- Browser-based audio recording and progressive enhancement.
- User-specific progress analytics.
- Secure server-side data access and tested database relationships.
- A polished, responsive Next.js application deployed to production.
