# Lexora Roadmap

> Incremental phases. **Each phase ends with a review and explicit approval from the product owner before the next begins.** Claude Code must not start a later phase on its own.

**Current release: `v0.17.0` — Phase 17, Polish Follow-ups** · Phase 0 `v0.0.0` · Phase 1 `v0.1.0` · Phase 2 `v0.2.0` · Phase 2.1 `v0.2.1` · Phase 3 `v0.3.0` · Phase 4 `v0.4.0` · Phase 5 `v0.5.0` · Phase 6 `v0.6.0` · Phase 7 `v0.7.0` · Phase 7.1 `v0.7.1` · Phase 8 `v0.8.0` · Phase 9 `v0.9.0` · Phase 10 `v0.10.0` · Phase 11 `v0.11.0` · Phase 12 `v0.12.0` · Phase 13 `v0.13.0` · Phase 14 `v0.14.0` · Phase 15 `v0.15.0` · Phase 16 `v0.16.0`

_Status as of 24 December 2026._

Legend: ✅ done · 🔜 next · ⬜ not started

---

## Current release

**v0.17.0 — Phase 17: Polish Follow-ups**

Phase 17 was released on 24 December 2026 through PR #201 (head `3e66618`): the owner added `owner-approved`, and CI verified the PR, merged it (`6fa506c`) and tagged `v0.17.0`. Vercel's production deployment of the merge was Ready at 05:00 UTC. It fixes the three faults Phase 16 logged ([Phase 17](#phase-17--polish-follow-ups--approved-pr-201-v0170)). There was no migration and no content import. The smoke tests of Phases 16 and 17 passed, except that five pages report a harmless blocked `eval`; the [release record](specs/phase-17-release-runbook.md#6-release-record-24-december-2026) has the details.

**Open for the owner after this release:**

- the parts of the smoke test that need a real phone, and the recording player;
- the review of the [Phase 15 worksheet](specs/phase-15-worksheet.md). A rejection becomes a small content PR (`practice.exclude`, or an edit to the mistake or relation) and a content import.

Before it, Phase 16 was released on 23 December 2026 through PR #195 (head `7ef4302`): the owner added `owner-approved`, and CI verified the PR, merged it (`6eae256`) and tagged `v0.16.0`. Vercel's production deployment of the merge was Ready at 18:19 UTC. Every page has a dark theme, chosen by the device or in Settings and the public footer ([Phase 16](#phase-16--dark-mode--approved-pr-195-v0160)). There was no migration and no content import. `scripts/production-db.sh` (PR #187) reached `main` with it. The [release record](specs/phase-16-release-runbook.md#7-release-record-23-december-2026) has the details.

Before it, Phases 14 and 15 were released together on 23 December 2026. The owner added `owner-approved` to both phase PRs, and CI verified, merged and tagged each in order: #170 (head `ba6869d`, merge `4c13952`, `v0.14.0`) and #186 (head `8698508`, merge `05b8bb6`, `v0.15.0`). Phase 14 makes the tests refuse every remote database ([Phase 14](#phase-14--test-database-safety--approved-pr-170-v0140)); Phase 15 adds four exercise types and two drills ([Phase 15](#phase-15--practice-types--approved-pr-186-v0150)).

The release didn't follow Phase 15's runbook: the label came before migration 0011 and before the owner's worksheet review. Vercel deployed `v0.15.0` at 14:48 UTC, and the owner applied the migration afterwards; between the two, answering one of the four new exercise types would have failed. The [release record](specs/phase-15-release-runbook.md#9-release-record-23-december-2026) has the details, and [WORKFLOW.md → Merge checkpoint](WORKFLOW.md#merge-checkpoint) now says what to finish before the label.

Before them, Phase 13 was released on 22 December 2026 through PR #162 (head `550e885`): the owner added `owner-approved`, and CI verified the PR, merged it (`2914b0a`) and tagged `v0.13.0`. It checks and hardens what is there ([Phase 13](#phase-13--production-qa-polish-and-portfolio-release--approved-pr-162-v0130)).

Before it, Phases 10, 11 and 12 were released together on 22 December 2026, through PRs #142 (head `217875b`, merge `50b0b7e`, `v0.10.0`), #152 (head `fc72669`, merge `2cef923`, `v0.11.0`) and #157 (head `098e5c8`, merge `6e615ce`, `v0.12.0`). The owner added `owner-approved` to all three, and CI verified, merged and tagged each in order. None has a migration or a content import. They give learners the writing check, model answers and self-assessment ([Phase 10](#phase-10--writing-intelligence-and-assessment--approved-pr-142-v0100)), the Speaking Lab ([Phase 11](#phase-11--speaking-lab--approved-pr-152-v0110)) and the Progress page ([Phase 12](#phase-12--unified-progress-and-learning-integration--approved-pr-157-v0120)).

Before them, Phase 9 was released on 22 December 2026 through PR #122 (head `9e92258`): the owner added `owner-approved`, and CI verified the PR, merged it (`61d2df0`) and tagged `v0.9.0`. It gives learners the first Writing Lab screens: prompt libraries, the writing workspace with autosave and a timer, and attempt history. It has no migration; its [release runbook](specs/phase-9-release-runbook.md) has the owner import the reviewed content first.

Before it, Phase 8 was released on 15 December 2026 through PR #91 (head `b5c019a`): the owner added `owner-approved`, and CI verified the PR, merged it (`cc31884`) and tagged `v0.8.0`. That release left production with 11 migrations (0009 and 0010 added the Writing and Speaking tables) and content release 6, imported from `cc31884`: 20 Writing prompts, 8 model answers and 35 Speaking questions, all `status: draft`. Learners saw no difference.

The release didn't follow the runbook's order: the PR merged, and Vercel deployed it, before the owner ran the migrations and the import. Nothing broke, because no Phase 8 code reads the new tables yet. The [release runbook](specs/phase-8-release-runbook.md#8-release-record-15-december-2026) records what happened and the lessons for the next release.

Delivered in Phase 8: content schemas, original draft content, tables, the importer and ownership-checked attempt repositories for the Writing and Speaking Labs ([Phase 8](#phase-8--foundation-and-content-preparation--approved-pr-91-v080) below). The owner reviews the draft content during Phase 9, before its release (P9.2b).

**Still open:** the ruleset on `main` ([WORKFLOW.md → Ruleset on `main`](WORKFLOW.md#ruleset-on-main)) isn't turned on yet. Until the owner turns it on, GitHub doesn't enforce `verify` and `release-gate`; the label is still the only way releases are made.

Before it, Phase 7.1 (PR #72, `v0.7.1`) was released on 13 December 2026, the first release made through the label since decision #97. It had no migrations and no content import, and carried the fixes `main` received after `v0.7.0`. Phase 6 (PR #61, `v0.6.0`) and Phase 7 (PR #64, `v0.7.0`) were released to `main` on 5 December 2026, in that order. Both were merged with GitHub's Merge button rather than the `owner-approved` label, so CI created no tags; the owner tagged both on 8 December 2026. Production also deployed Phase 7 before its migration 0008 (decision #97; the [release runbook](specs/phase-7-release-runbook.md) gives the safe order). Phase 7.1 closed that gap.

**After the release:** Phase 9's content import hadn't been run when `v0.13.0` was released, so the live Writing and Speaking Labs had no questions. It was run on 22 December 2026 from `main` at `fc75193`, after the last two Speaking questions were published (PR #164): content release 7, with 20 prompts, 8 model answers and 35 Speaking questions, all published.

**Latest release.** `v0.31.0`, Phase 31 (Reading Lab), on 30 December 2026 ([release record](specs/phase-31-release-runbook.md#8-release-record-30-december-2026)). Before it, `v0.30.0`, Phase 30 (The Last Speaking Model Answers), on 29 December 2026 ([release record](specs/phase-30-release-runbook.md#7-release-record-29-december-2026)), `v0.29.0`, Phase 29 (More Speaking Model Answers), on 29 December 2026 ([release record](specs/phase-29-release-runbook.md#7-release-record-29-december-2026)), `v0.28.0`, Phase 28 (Speaking Model Answers), on 28 December 2026 ([release record](specs/phase-28-release-runbook.md#8-release-record-28-december-2026)), `v0.27.0`, Phase 27 (Preposition Check), on 28 December 2026 ([release record](specs/phase-27-release-runbook.md#7-release-record-28-december-2026)), and `v0.25.0`, Phase 25 (More Model Answers), on 27 December 2026 ([release record](specs/phase-25-release-runbook.md#7-release-record-28-december-2026)). It came out after `v0.26.0`, Phase 26 (Expressions You Used), on the same day ([release record](specs/phase-26-release-runbook.md#6-release-record-27-december-2026)), and contains it. Before them, `v0.24.0`, Phase 24 (Compare Your Essays), on 27 December 2026 ([release record](specs/phase-24-release-runbook.md#6-release-record-27-december-2026)), `v0.23.0`, Phase 23 (Compare Your Answers), on 27 December 2026 ([release record](specs/phase-23-release-runbook.md#6-release-record-27-december-2026)), `v0.22.0`, Phase 22 (Transcript Check), on 26 December 2026 ([release record](specs/phase-22-release-runbook.md#6-release-record-26-december-2026)), `v0.21.0`, Phase 21 (Common Mistakes in the Writing Check), on 25 December 2026 ([release record](specs/phase-21-release-runbook.md#7-release-record-25-december-2026)), and `v0.20.0`, Phase 20 (Task 1 Maps), on 24 December 2026 ([release record](specs/phase-20-release-runbook.md#7-release-record-25-december-2026)), a few hours after `v0.19.0`, Phase 19 (Word Order; [release record](specs/phase-19-release-runbook.md#7-release-record-25-december-2026)). Phase 27 (Preposition Check) is released.

---

## Phase 0 — Foundation ✅

**Goal:** a maintainable base with documentation, design tokens, and a component foundation.

- [x] Next.js 16 + React 19 + TypeScript (strict) project with pnpm
- [x] Tailwind CSS 4 with CSS-first configuration
- [x] shadcn/ui (Radix) primitives installed and restyled to Lexora tokens
- [x] Design tokens (`src/styles/tokens.css`) with colour, radius, shadow, motion, layout, and WCAG AA-verified contrast
- [x] Type roles (`src/styles/typography.css`) and self-hosted fonts (Inter, Newsreader, JetBrains Mono)
- [x] Lexora components: SearchField, LanguageResultCard, CategoryBadge, TagBadge, Kbd, EmptyState, Callout, PageHeader, NavItem
- [x] `/design-system` visual playground (static sample data, clearly labelled)
- [x] Placeholder home page
- [x] ESLint, Prettier (+ Tailwind class sorting), `typecheck` script
- [x] Docs: CLAUDE.md, DESIGN.md, UX_PRINCIPLES.md, ARCHITECTURE.md, ROADMAP.md

**Exit criteria:** lint, typecheck, and build pass; the playground renders at desktop and mobile widths; docs reviewed by the owner.

---

## Phase 1 — Visual Prototype ✅ (approved, `v0.1.0`)

**Goal:** see and feel the product end-to-end with static data, before building any backend.

- [x] Design language v0.2 from the reference study: principles translated, tokens and type roles revised (serif = language only), new components (FilterChip, StatusBadge, SearchTrigger, Tile, Table), `/design-system` rebuilt for review
- [x] App shell: sidebar (collapsible to an icon rail; a sheet on mobile), top bar, global command palette, skip link
- [x] Navigation between pages under an `(app)` route group, with honest placeholders that name the delivering phase
- [x] Dashboard: today's focus, needs attention, continue learning, recent mistakes, quick actions (sample learner data)
- [x] Language Finder: intent search with modes, example searches, fit guide, result cards, context tool, writing vs speaking, honest no-match state
- [x] Language detail (`/language/[slug]`, 22 sample items): meaning, context, warnings, collocations, examples, skills, mistakes, related language
- [x] Practice: five retrieval modes (complete the sentence, natural expression, typed preposition, replace repetition, collocation) with immediate feedback and a summary
- [x] Responsive behaviour verified at 375 / 768 / 1024 / 1440 px
- [x] Every prototype screen marked as such; saving is session-only and labelled; no persistence, backend or AI

**Out of scope:** database, auth, real search, real practice logic.
**Exit criteria:** owner approves the look, the flow, and the information architecture.

---

## Phase 2 — Application Foundation ✅ (approved, PR #6 and #7, `v0.2.0`)

**Goal:** real users, real persistence, real routing — without changing the product experience.

- [x] Better Auth with email + password (Google OAuth deliberately deferred; the schema already supports it)
- [x] PostgreSQL 17 (Docker locally, Neon in production) + Drizzle ORM: client, schema, SQL migrations, `db:*` scripts
- [x] Zod-validated server environment (`src/server/env.ts`) with an optional, unused AI boundary
- [x] Users, sessions, accounts, verifications, rate limits (Better Auth) + `learner_profiles` (target band, test date, focus skill)
- [x] Sign-in and sign-up screens: validation, pending, invalid-credentials, rate-limit, session-expired and signed-out states
- [x] Protected `(app)` routes: cookie-presence `proxy.ts` + database-validated `requireSession()`; open-redirect-safe return paths
- [x] Auth-aware shell: user menu with sign-out; personal greeting; `/settings` with name and learning profile
- [x] Security: hashed passwords, HttpOnly/SameSite/Secure cookies, origin checks, rate limiting, hidden session token, security headers
- [x] Layer boundaries enforced by ESLint
- [x] Error and not-found pages with correct HTTP status (pending states live in forms; route-level loading boundaries are added per page when data loading needs them, since a shell-wide one would turn real 404s into soft 404s)
- [x] Vitest unit + Postgres integration tests; CI runs migrations on a fresh database, checks schema drift, tests and builds
- Deferred: preferred register (moves to the Phase 5 preferences table)

**Exit criteria:** a user can sign up, sign in, sign out and edit their profile; sessions persist and expire correctly; unauthenticated users cannot reach app areas; all checks pass from a fresh database.

Follow-up: the auth response hardening (session tokens removed from every auth JSON body) landed on the phase branch after PR #6 was merged and reaches `main` through PR #7.

---

## Phase 2.1 — Public Discovery Layer ✅ (approved, PR #8, `v0.2.1`)

**Goal:** let visitors experience Lexora before creating an account. Prerequisite for Phase 3: the language engine is built for public pages as well as personal learning.

- [x] Route boundary: public discovery (`/`, `/explore`, `/language/[slug]`, auth pages, `/design-system`) vs authenticated personal learning (`/home`, `/finder`, `/bank`, `/practice`, `/writing`, `/speaking`, `/progress`, `/settings`)
- [x] Landing page that leads with a working search ("Find the English you mean.") and real results
- [x] `/explore`: the public Language Finder, sharing the Finder's view and search
- [x] Public, server-rendered language pages with titles, descriptions, canonical URLs, structured data, `robots.txt` and a sitemap
- [x] Shared language engine (`src/language`): `LanguageSearchService` over a `LanguageRepository` (`PrototypeLanguageRepository` today) — deterministic, no AI
- [x] Save gate: visitors who save are invited to create an account and are returned to the same page with the save completed
- [x] Save endpoint (`PUT`/`DELETE /api/bank/items/[slug]`) that authenticates every request, ignores client identity and rejects cross-site requests; nothing is stored until the language bank (Phase 5)
- [x] Public site header and footer; authenticated shell unchanged
- [x] Lint-enforced boundary: public routes can't import server code or prototype content
- [x] Tests: search service, return paths, proxy matcher, save endpoint (Postgres), and HTTP end-to-end route checks against a production build
- Not included: database-backed content (Phase 3), real retrieval (Phase 4), persistent saving (Phase 5)

**Exit criteria:** a visitor can search, read a language page and see the save gate without an account; personal areas still redirect to sign-in; saving is rejected server-side without a session; a new account returns to where it started.

---

## Phase 3 — Language Engine ✅ (approved, PR #11, `v0.3.0`)

**Goal:** a curated, structured language dataset, the domain model around it, and real search on real data (the scope approved in the Phase 3 specification on 7 October 2026, which moved real search here from Phase 4).

- [x] Content model: one YAML file per item in `content/`, senses with stable authored IDs, Zod validation (`pnpm content:check`)
- [x] Deterministic, rerunnable import (`pnpm content:import`): one transaction, release records, retire-not-delete
- [x] Wave 1: 40 published items, 42 senses, reviewed in content PRs #9 and #10
- [x] PostgreSQL language repository and the AI-free `LanguageSearchService`: query classification, full-text and trigram matching, conservative typo correction, deterministic ranking with explained results, a 23-case golden suite
- [x] Explore, Finder, landing-page search and command palette on the real engine; database-backed, sense-aware language pages
- [x] Persistent, sense-level saving (`saved_senses`), owned by the learner
- [x] Email verification and password reset (Better Auth, Resend, local outbox)
- [x] Responsive and accessibility quality pass
- Not included: AI, the Language Bank screen, practice, Wave 2 content (see Phase 4 and later)

**Exit criteria (met):** the dataset is validated in CI and imported deterministically, browsable by detail page with relationships visible, searchable through one engine on every surface, and learners' saves persist.

---

## Phase 4 — Search Depth ✅ (approved, PR #38, `v0.4.0`)

**Status:** Specification approved by the owner on 17 October 2026; **re-scoped by the owner on 21 October 2026** after the [final audit](specs/phase-4-final-audit.md) · Integration branch `phase/4-search-depth` · Steps 0–3, 4.0–4.6, the F3 content correction and the two audit closure fixes merged; the phase PR (#38) was approved and released as `v0.4.0` on 21 October 2026; the items below under _Deferred from Phase 4_ were never built and move to later work
**Specification:** [docs/specs/phase-4-search-depth.md](specs/phase-4-search-depth.md) — the reference for every step, with the readiness audit, worked examples and the decision register (§17)
**Release:** `v0.4.0` (21 October 2026)

### Re-scope (owner decision, 21 October 2026)

Phase 4 closes around the **Search Depth** feature that was built, audited and found coherent: deterministic, explained, isolated from ordinary search and honest about what it can't decide. The rest of the originally approved scope was **not built**. It is deferred, not done, and isn't part of an unfinished Phase 4.

**Completed in Phase 4:**

- Regression baseline: a 71-case golden suite and a ranking snapshot (Step 1).
- The topics and functions content model (Step 2).
- Search filters and browse, on Explore and the Finder (Steps 3a/3b).
- The context-gap reader with an honest fallback (4.1); candidates (4.2); context-fit verdicts (4.3); context coverage (4.4); two-gap structures and "It is ___ that" (4.5); the context-tool UI (4.6).
- The F3 countability content correction.
- The two final-audit closure fixes:
  - verb-group headings in the context tool that never contradict their verdicts;
  - a collocation hedged when the learner's next word differs from its authored continuation.
- **Ranking review:** audited, with no ordinary-search failures found (the parent spec's Step 9); nothing needed changing.

**Deferred from Phase 4, never built:**

- **Infrastructure and observability:**
  - search rate limiting (Step 6);
  - privacy-first logging of searches that find nothing (Step 7);
  - latency measured against the p95 budget on a deployed environment (Step 8; Previews are off, so where to measure is an open decision).
- **Content expansion:**
  - Wave 2 language items (at least 140 published; there are 40);
  - topic tagging (no sense has a topic yet);
  - linkers for comparison and cause, and more concession, example and result;
  - more verb patterns ("pay attention to", infinitive and -ing frames).
- **Future engine and model work:**
  - the whole-sentence check;
  - word roles (noun vs verb use of a pattern's base, F4);
  - noun-or-person complements and names;
  - mistakes in the learner's surrounding text (F3's remaining limit);
  - sentence-final linkers.

Phase 4 deepens Lexora's retrieval system rather than introducing new learning surfaces: helping learners **browse, filter, contextualise and discover language**, learning which searches the content doesn't satisfy, and protecting search, while keeping every result deterministic and explained.

Phase 4 remains **AI-free**.

### Scope (approved 17 October 2026; re-scoped above)

#### 1. Browse and filters

- Four dimensions: **kind** (the seven item kinds), **function** (the discourse functions), **IELTS use** (writing, Writing Task 1/2, speaking, Speaking Part 1/2/3 — skill and task in one control) and **topic**.
- One value per dimension initially; dimensions combine with AND.
- With a query, filters restrict the results without changing their ranking. Without a query, matching language is listed in a fixed order (IELTS relevance, then A–Z).
- Filters are dropdowns, not another row of chips.
- State lives in query parameters on `/explore` and `/finder` in one canonical order; non-canonical forms redirect to it.
- Filtered and paginated views are `noindex, follow` with a self-referencing canonical and stay out of the sitemap. Indexable topic or kind pages are deferred.

#### 2. Richer context-gap analysis

Deterministic matching against authored structures only (patterns, collocations, frames, linker details) — no parser, tagger or model:

- preposition gaps
- collocation gaps: adjective, noun and verb
- verb-frame gaps (the Phase 3 behaviour, kept)
- linker gaps
- at most two gaps in one sentence
- an honest message when a gap can't be read
- a sentence-level check for sentences without a gap, labelled as **not a grammar check**

#### 3. Unmatched-query feedback

Searches that find nothing (or only a full-text fallback) are counted to plan content, without tracking anyone:

- stored: the cleaned query (at most 80 characters), the outcome, the ISO week and a count
- never stored: IP address, user, session, user agent or which surface it came from
- not recorded at all: long sentences, gap queries, digit runs, `@` and URLs
- retention: 13 weeks
- a report command for the owner; no admin screen

#### 4. Search performance

Caching is **deferred**. Search is measured first, against a target of **p95 ≤ 150 ms on a warm Preview deployment**. Any cache needs a separate owner decision.

#### 5. Search rate limiting

A light limit on public search, proposed at **120 requests per minute per IP** with a Vercel Firewall rule. Firewall availability on the project's plan is verified first. If it isn't available, the step stops and reports the constraint; no alternative is built without a new owner decision.

#### 6. Ranking review

- The golden suite is expanded first (from 23 to about 65–70 cases) and a ranking snapshot is added, before any search behaviour changes.
- Ranking changes only to fix demonstrated failures.
- No popularity, click or personal signals.

#### 7. Topics and Wave 2 content

- Topics: **1–3 optional topics per meaning**, from a closed initial list of 10 (education, environment, health, technology, work, economy, government, cities, transport, society). General language has no topic. The topic model lands before Wave 2.
- Wave 2: about **110 more items** in **five batches of roughly 20–25**, one owner-reviewed content PR each, separate from feature work. The exit criterion is coverage (every topic, function, IELTS task and kind adequately covered), with **at least 140 published items**.

### Explicitly deferred

Phase 4 does **not** include:

- AI integration, AI semantic search or AI generation
- AI-generated explanations
- the Language Bank screen
- the Practice engine
- Writing Lab analysis
- Speaking Lab analysis
- result caching (unless the measured budget fails and the owner approves one)
- indexable topic or kind pages, multi-select filters

### Phase 4 sequence (approved)

| Step | Work                                                                                      |
| ---- | ----------------------------------------------------------------------------------------- |
| 0    | Approved specification, roadmap and architecture documentation brought up to date         |
| 1    | Regression baseline: expanded golden suite, ranking snapshot, the false-mistake-match fix |
| 2    | Content model: topics (and any newly approved discourse functions), validation, migration |
| 3    | Browse and filter queries in the language engine                                          |
| 4    | Filters and browse UI on Explore and the Finder                                           |
| 5a   | Context gaps I: preposition and collocation gaps                                          |
| 5b   | Context gaps II: linker gaps, two gaps, the sentence-level check                          |
| 6    | Search rate limiting (verify Vercel Firewall first)                                       |
| 7    | Privacy-first unmatched-query feedback                                                    |
| 8    | Performance measurement against the budget                                                |
| 9    | Ranking corrections for demonstrated failures                                             |
| 10   | Responsive, accessibility and product QA                                                  |
| 11   | Phase review and PR to `main`                                                             |

Wave 2 content runs in parallel from Step 2, in its own content PRs. Each step is built, reviewed and merged into the phase branch on its own; decisions the specification marks as _proposed_ are confirmed by the owner at the step that needs them.

### Phase 4 exit criteria

Phase 4 is complete when (measurable details in the specification, §16):

1. The 23 Phase 3 golden cases pass unchanged, and the expanded suite (at least 65 cases, none left pending) passes in memory and on PostgreSQL.
2. A ranking snapshot exists and every change to it since Step 1 is explained in its PR.
3. Browse and filters work across Explore and the Finder; filter state is shareable through canonical URLs and works with browser navigation; filtered pages are `noindex, follow`, self-canonical and outside the sitemap.
4. Context-gap analysis handles preposition, collocation, verb-frame and linker gaps and up to two gaps, explains every verdict, and says honestly when it can't read a gap.
5. The sentence-level check is labelled as not a grammar check.
6. Unmatched queries are recorded only as approved (no identifying data; exclusions applied) and are deleted after 13 weeks; the report command works.
7. Search latency is measured and meets p95 ≤ 150 ms on a warm Preview deployment, with no result cache unless the owner approved one.
8. Search traffic is protected by the approved rate limit, or the owner has decided how to proceed if the Firewall isn't available.
9. Topics exist in the authored content format and the database.
10. Wave 2 content is owner-reviewed and imported: at least 140 published items, meeting the specification's coverage targets.
11. Responsive (390–1440 px) and accessibility checks pass.
12. Preview stays isolated from Production, and production changes are expand-only migrations plus a reviewed import.
13. Unit/integration, golden-search, build and E2E checks pass.
14. Architecture, design and content documentation describe what was built.
15. Product review is complete and the owner approves the phase for merge to `main`.

**After the re-scope (21 October 2026):**

- **Met:** criteria 1–4, 9 (the topic model), and 11–14; the [final audit](specs/phase-4-final-audit.md) records the evidence.
- **Moved with the deferred work:** criteria 5 (sentence-level check), 6 (unmatched queries), 7 (latency on a deployment), 8 (rate limiting) and 10 (Wave 2).
- **Met (21 October 2026):** criterion 15. The owner approved the phase PR (#38).

---

## Phase 5 — Retrieval Loop ✅ (approved, PR #50, `v0.5.0`)

**Status:** Specification **approved** (PR #39): [docs/specs/phase-5-retrieval-loop.md](specs/phase-5-retrieval-loop.md) · Integration branch `phase/5-retrieval-loop` · Built one step at a time (spec §38): Step 0 (hardening, PR #40) and Step 1 (the scheduler and review data model, spec Steps 1–2, PR #41) merged; Step 3 (the exercise generator, spec Step 3a, PR #42) merged; Step 3b (the authored accept lists, PR #43) merged; Step 4 (the language bank, PR #44) merged; Step 5 (the review session, PR #45) merged; Step 6 (personal mistake evidence, PR #46) merged; Step 7 (an honest Home, PR #47) merged; Step 8 (save and review copy, PR #48) merged. Step 9: the [final audit](specs/phase-5-final-audit.md) found no release blockers, and the [release runbook](specs/phase-5-release-runbook.md) lists the owner's production steps (migrations 0005–0007 and the content import before the merge, email, Firewall, smoke test). The owner approved the phase PR (#50), and it was released as `v0.5.0` on 24 October 2026.

**Goal:** saved language comes back at the right time. This replaces the earlier "Personal Learning" outline, and takes from the Practice outline (now under [Planned, not yet scheduled](#planned-not-yet-scheduled)) only the three exercise types a review loop needs.

**Scope (as approved):**

- Step 0 hardening:
  - the "for example" false mistake;
  - bare intent phrasings such as "express contrast";
  - per-user write limits;
  - Firewall and email status checks;
  - stale docs.
- A real **language bank**: saved meanings with New / Due / Learning / Known status and the next review.
- **Review sessions** of 5, built only from authored content:
  - complete the sentence;
  - type the preposition;
  - which is correct?

  Optional authored `accept` lists cover blanks with more than one right answer.

- A pure **Leitner scheduler**: boxes 1 / 3 / 7 / 14 / 30 days; correct → up one box, wrong → back to box 1 (tomorrow).
- **Personal mistake evidence:** the same wrong answer on the same meaning, twice in 30 days.
- An **honest Home:** no sample data.
- **Save-flow copy** that tells the truth about what happens next.

**Not in Phase 5:**

- AI;
- "Which expression fits?";
- notes;
- decks;
- reminders;
- streaks;
- charts;
- a Progress screen;
- Writing and Speaking;
- Wave 2 content in feature PRs. Wave 2 is a parallel content stream, not an exit criterion.

**Exit criteria:** the definition of done in spec §39.

---

## Phase 6 — Content Coverage and Retrieval Intelligence ✅ (approved, PR #61, `v0.6.0`)

**Status:** No separate specification was written; the work is described in its PRs and in [ARCHITECTURE.md](ARCHITECTURE.md) (§7.1, decisions #89–#90). Integration branch `phase/6-content-coverage`, head `848c9d2`. Merged: Wave 2 content (PR #52), retrieval intelligence, Phase 6B (PR #53), and the synonym-fallback fix (PR #54). The phase PR (#61) was merged into `main` on 5 December 2026 and tagged `v0.6.0` by hand on 8 December 2026 (see [Current release](#current-release)). The release had no migrations, only the content import.

**Release:** `v0.6.0` (5 December 2026)

**Goal:** cover the IELTS Academic language learners look for, and make search answer what a learner means, not only the words they typed. Still deterministic, explained and AI-free.

**Delivered:**

- **Wave 2 content:** 420 published items, 442 meanings and 17 intents. They cover Task 1 trends, Task 2 argument, linkers, preposition patterns and the ten IELTS topics. Every meaning generates review exercises (1,364 in all); `pnpm content:check --stats` prints the counts.
- **Planner statistics after import** (decision #89): the importer runs `analyze` on the content tables it writes.
- **Retrieval intelligence, Phase 6B** (decision #90): request framing and IELTS task; size, speed and intensity descriptors; a looser intent pass; word classes in context gaps; ranking by word class and register first; a pattern in use leads in longer queries; results used in a named task come first. Four batched reads; no table, migration or index.
- **A retrieval benchmark** (`pnpm test:retrieval`), and the **synonym fallback**: a synonym request for a known word with no authored alternatives returns the word itself, and says so.

**Not in Phase 6:** AI; tables or migrations; changes to saving, review or the scheduler.

**Exit criteria** (recorded after the fact, from what the PRs measured):

- `pnpm content:check` passes for the 420 items;
- the retrieval benchmark passes 128/128;
- the golden search suite passes in memory and on PostgreSQL, within its 50 ms p95 check;
- the full CI suite passes on the phase head.

---

## Phase 7 — Learning Intelligence ✅ (approved, PR #64, `v0.7.0`)

**Status:** No single specification document: the owner approved each step as a brief. Its decisions are #91–#96 in [ARCHITECTURE.md → Decision log](ARCHITECTURE.md#12-decision-log), and the design is in ARCHITECTURE.md §9.1. Integration branch `phase/7-learning-intelligence`, cut from `main` before Phase 6 was released; Phase 6 was merged into it (PR #60). Merged steps:

- 7.1 learning state (PR #55);
- 7.2 language bank intelligence (PR #56);
- 7.3 intelligent practice (PR #57);
- 7.4 Home as a learning overview (PR #58), and its performance fix (PR #59);
- 7.5 mistake-focused practice (PR #62).

The production steps are in the [Phase 7 release runbook](specs/phase-7-release-runbook.md): migration 0008, then the content import, then `owner-approved`. Phase 7 was released on 5 December 2026 through PR #64 (head `afc316d`), right after Phase 6, and tagged `v0.7.0` by hand on 8 December 2026 (see [Current release](#current-release)).

**Release:** `v0.7.0` (5 December 2026)

**Goal:** turn what Lexora already records (saves, review cards, recorded answers) into what the learner sees: the state of each meaning, what to practise first and why, and the mistakes worth testing again. No new stored state, scoring system or AI.

**Delivered:**

- **7.1 Learning state** (decision #91): each saved meaning's stage (new, learning, known), whether it's due, its next review, the evidence in its recorded answers, and the reason in observed facts ("Missed the last 2 times."). Derived from the review card and `review_log` in one statement; nothing is stored.
- **7.2 Language bank** (decision #92): stage and due filters with counts; every row's state comes from the learning state; filtered in SQL, in pages of 50.
- **7.3 Practice selection** (decision #93): due meanings in three tiers (missed, due, new), ties in Review's order, with a reason on each item. Nothing that isn't due is ever offered.
- **7.4 Home** (decisions #94–#95): Home describes the session Practice will open, from one shared session plan; the bank line uses the bank's own filter counts; Quick actions removed. Senses store `has_exercise` (migration 0008), set by the content import.
- **7.5 Mistake-focused practice** (decision #96): a due meaning with an unresolved recurring mistake re-asks it, captioned "A mistake you’ve made more than once."; the server checks the exercise again when the answer arrives; two correct answers resolve it.

**Not in Phase 7:**

- early review or a practise-anything mode: spec §14's no-early-review rule stands;
- a new tier, score or priority for mistakes;
- stored learning state, or a mistake table;
- streaks, charts, stat tiles or Quick actions on Home;
- AI;
- Writing or Speaking.

**Exit criteria** (recorded after the fact, from the step briefs):

- the learning state, the bank, Practice and Home agree on stage, due and exercise availability (integration tests assert it);
- Practice never offers or accepts a review before it's due, and never for a retired or unsaved meaning;
- Home describes exactly the session Practice opens;
- a recurring mistake is re-asked and resolved as spec §16 defines it, without changing which meanings a session takes or their order;
- Home p95 ≤ 50 ms on the documented local benchmark (500-save banks, about 739,000 answers);
- the full CI suite passes on the phase head.

---

## Phase 7.1 — Release Closure ✅ (approved, PR #72, `v0.7.1`)

**Status:** No specification; a CI-only release recorded as decision #97 in [ARCHITECTURE.md](ARCHITECTURE.md#12-decision-log). Integration branch `phase/7.1-release-closure`, cut from `main` at the `v0.7.0` merge (`8d032e0`). Merged:

- the release gate (PR #65);
- `main` brought in with the Next.js 16.4.6 update (PR #67, carrying PR #66);
- `main` brought in again with Zod 4.6.7 (PR #68), the disabled social auth routes (PR #69) and the devloop workflow (PR #70), together with this roadmap update.

**Goal:** releases into `main` happen only through the owner's label, and GitHub can enforce it.

**Delivered:**

- a `release-gate` check (`.github/workflows/release-gate.yml`) on every PR into `main`. It passes only when the owner adds `owner-approved` to that commit, and it runs in its own workflow with no job conditions;
- `verify` with no job-level `if`, because GitHub counts a skipped job as passed;
- each push to `main` gets its own CI run;
- the merge job accepts a PR already merged at the approved commit, and its tag step is safe to re-run and never moves a tag;
- docs/WORKFLOW.md: use the label, not the Merge button; the ruleset on `main`; the hotfix steps;
- the fixes `main` received after `v0.7.0` (PRs #66, #68, #69, #70).

**Not in Phase 7.1:**

- product, schema, migration or content changes;
- turning on the ruleset (an owner action in GitHub after the release).

**Release:** `v0.7.1` (13 December 2026). No migrations and no content import. The owner added `owner-approved` to PR #72 (head `c779b63`); CI verified it, merged it (`8f34b43`) and tagged `v0.7.1`. The owner turns on the ruleset on `main` next.

**Exit criteria:**

- ✅ `verify` passes on the phase head;
- ✅ `release-gate` fails until the owner's label;
- ✅ the label merges the PR and tags `v0.7.1`;
- with the ruleset on, a PR into `main` can't merge without `verify` and `release-gate` (pending: the ruleset isn't on yet).

---

## Phase 8 — Foundation and Content Preparation ✅ (approved, PR #91, `v0.8.0`)

**Status:** released as `v0.8.0` on 15 December 2026. Approved by the owner on 14 December 2026 as the first of six phases (8–13) that build the Writing Lab and Speaking Lab. The specification is [.devloop/SPEC.md](../.devloop/SPEC.md); the steps, with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); every change to the plan is logged in [.devloop/DECISIONS.md](../.devloop/DECISIONS.md). Integration branch `phase/8-labs-foundation`, cut from `main` at the `v0.7.1` merge (`8f34b43`). Decisions: #98–#103 in [ARCHITECTURE.md](ARCHITECTURE.md#12-decision-log).

**Goal:** Writing and Speaking tables, validated original content and ownership-checked repositories exist; the released app is unchanged.

**Delivered:**

- content schemas and validation for Writing prompts (Task 1 with its chart, table or process data; Task 2), Speaking questions (Parts 1–3) and annotated model answers (PRs #74–#76);
- original draft content: 20 Writing prompts (8 Task 1, 12 Task 2), 35 Speaking questions (15 Part 1, 10 Part 2 cue cards, 10 Part 3) and 8 model answers (PRs #77–#82);
- tables for Writing prompts, model answers, attempts and assessments, and for Speaking questions and attempts, with four new rate-limited actions (migrations 0009 and 0010, PRs #83 and #84);
- the content importer extended to Writing and Speaking (PRs #85 and #86);
- a draft preview that works only locally (PR #87);
- attempt repositories in which each learner reaches only their own attempts (PRs #88 and #89).

**Content review:** all 63 Writing and Speaking files were released as `status: draft`. The review happened in Phase 9 (P9.2b, 22 December 2026): the owner delegated it to Claude Code, which published 61 and left two Speaking questions as drafts for the owner ([content review worksheet](specs/phase-8-content-review.md)).

**Not in Phase 8:** any learner-facing Writing or Speaking screen or endpoint (Phase 9 onward); grammar checking (LanguageTool) and map visuals for Task 1, which are out of the MVP.

**Release:** `v0.8.0` (15 December 2026). The owner added `owner-approved` to PR #91 (head `b5c019a`); CI verified it, merged it (`cc31884`) and tagged `v0.8.0`. The owner then ran migrations 0009 and 0010 and the content import (release 6) on production. The runbook's order is migrations first; the [release record](specs/phase-8-release-runbook.md#8-release-record-15-december-2026) explains why the reverse order did no harm this time.

**Exit criteria:**

- ✅ `pnpm content:check` validates every new content type;
- ✅ migrations apply to a fresh and a populated database;
- ✅ a repeated import changes nothing;
- ✅ one learner can't read or change another's attempts;
- ✅ CI passes on the phase head (the `verify` check on PR #91).

---

## Phase 9 — Writing Lab Core Workspace ✅ (approved, PR #122, `v0.9.0`)

**Status:** released on 22 December 2026. The second of Phases 8–13. The specification is [.devloop/SPEC.md](../.devloop/SPEC.md); the steps (P9.0–P9.13), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); every change to the plan is logged in [.devloop/DECISIONS.md](../.devloop/DECISIONS.md). Integration branch `phase/9-writing-lab`, cut from `main` at the `v0.8.0` merge (`cc31884`).

**Goal:** a learner can choose an IELTS Academic Writing task, open a prompt, write an answer, autosave it, use a timer and return to the saved attempt.

**Scope:**

- a Writing dashboard at `/writing`, replacing the placeholder;
- prompt libraries for Task 1 and Task 2 with a topic filter, and a prompt page with the question, instructions and recommended time;
- Task 1 visuals (line, bar and pie charts, tables and process diagrams) drawn from the prompt's data, each with a text alternative;
- creating and opening attempts, a responsive editor beside the prompt, a word count against the task's minimum, autosave with a revision check, and a timer that never submits or clears the draft;
- attempt history, with reopening and deleting one's own attempts;
- loading, empty and error states, HTTP tests, and browser tests with Playwright.

**Delivered** (PRs #92–#120, apart from the hotfix merge #107):

- the Writing dashboard at `/writing`, with the two tasks and the learner's recent attempts (P9.1);
- prompt libraries for Task 1 and Task 2 with a topic filter, and a prompt page with the question, instructions and suggested time (P9.2a, P9.3b);
- Task 1 visuals drawn from the prompt's data: line and bar charts, pie charts, tables and process diagrams, each with a text alternative (P9.3a, P9.3c);
- starting and reopening attempts, _Continue your attempt_ on a prompt with an unfinished one (P9.4b), and an editor beside the prompt with a word count against the task's minimum and an optional spell check (P9.4, P9.5, P9.7);
- autosave with a revision check, so newer text is never overwritten, and drafts kept in the tab until they are saved (P9.6a–c);
- a countdown timer that never submits or clears the answer, and the writing time saved with it (P9.8a–c);
- the attempt history, and deleting one's own attempts from it (P9.9a–c);
- page-not-found, error and loading states (P9.10a, P9.10b);
- the Writing journey over HTTP for both tasks, and Playwright browser tests for autosave, saving conflicts, the timer, starting and the word count (P9.11, P9.12a, P9.12b);
- the reviewed Phase 8 content: 61 of 63 files published, with two Speaking questions left for the owner (P9.2b).

**Content review:** the owner delegated the review of the Phase 8 drafts to Claude Code (P9.2b, 22 December 2026). The [content review worksheet](specs/phase-8-content-review.md) records it: all 20 prompts and 8 model answers are published, and 33 of 35 Speaking questions. The import that publishes them in production is a step of the [release runbook](specs/phase-9-release-runbook.md).

**Not in Phase 9:** Writing analysis, self-assessment and model answers (Phase 10); the Speaking Lab (Phase 11); grammar checking and map visuals for Task 1, which are out of the MVP.

**Release:** `v0.9.0` (22 December 2026, PR #122, merge `61d2df0`). No migration, and one content import, which the [release runbook](specs/phase-9-release-runbook.md) puts before the label.

**Exit criteria:** a signed-in learner can browse published prompts, write an answer, see it autosave, reload without losing it, and reopen or delete it later; nobody can read, change or delete another learner's attempt; CI passes on the phase head.

## Phase 10 — Writing Intelligence and Assessment ✅ (approved, PR #142, `v0.10.0`)

**Status:** complete on 22 December 2026, and released the same day. The third of Phases 8–13. The steps (P10.0–P10.12), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); every change to the plan is logged in [.devloop/DECISIONS.md](../.devloop/DECISIONS.md). Integration branch `phase/10-writing-assessment`, cut from `phase/9-writing-lab` at the P9.13 merge (`9e92258`) before Phase 9's release, at the owner's request.

**Goal:** Writing becomes a genuinely useful IELTS practice workspace with deterministic analysis, self-assessment and model answers.

**Scope:**

- the four assessment criteria for each task, explained in Lexora's own words;
- published model answers on the attempt page, with their annotations and links to the language they use;
- self-assessment: four whole-band ratings and notes, kept as a history, and the latest estimate in the attempt history, always labelled the learner's own estimate;
- finishing an attempt, after which it can't be edited;
- analysis on request: linking words grouped by function, repeated words and phrases, and alternatives from Lexora's published language, all deterministic and stored nowhere;
- an HTTP journey test for the whole flow.

**Delivered** (PRs #123–#140):

- the four criteria for each task, with what each looks at and four band groups, in Lexora's own words (P10.6);
- published model answers on the attempt page, closed at first, with their notes and language links (P10.8a, P10.8b);
- self-assessment with four whole-band ratings and notes, kept as a history, and the latest estimate in the attempt history (P10.7a–c);
- finishing an attempt: the text is saved first, and nothing is finished while any of it is unsaved (P10.9a–c);
- _Check my writing_: linking words by function, repeated words and phrases, up to three published alternatives for each, _Show in draft_ and _Dismiss_ (P10.1–P10.5b);
- the whole journey over HTTP, for both tasks (P10.10).

**Not in Phase 10:** any AI or external service, automatic band scores, grammar checking, storing dismissed findings, and filters in the history (P13.6).

**Release:** `v0.10.0` (22 December 2026, PR #142, merge `50b0b7e`). No migration and no content import ([release runbook](specs/phase-10-release-runbook.md)).

**Exit criteria:** a learner can open a model answer without losing their draft, rate their attempt and see earlier ratings, finish it, and check their writing for linkers and repetition with links to alternatives; nobody can read or change another learner's assessments; nothing calls a rating an official band; CI passes on the phase head.

## Phase 11 — Speaking Lab ✅ (approved, PR #152, `v0.11.0`)

**Status:** complete on 22 December 2026, and released the same day. The fourth of Phases 8–13. The steps (P11.1–P11.11), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); every change to the plan is logged in [.devloop/DECISIONS.md](../.devloop/DECISIONS.md). Integration branch `phase/11-speaking-lab`, cut from `phase/10-writing-assessment` before Phase 10's release, at the owner's request.

**Goal:** a learner can practise every part of the Speaking test, keep their answers and judge them, with nothing recorded leaving their browser.

**Delivered** (from PR #143):

- the Speaking Lab's start page, and a question library for each part, filtered by topic (P11.1, P11.2);
- a page for each question: the cue card, what the examiner may ask next, and published expressions for its topic and part (P11.3);
- optional timers for preparing and speaking (P11.4);
- recording, playback and discarding, with a message for each reason the microphone can't be used (P11.5);
- saved attempts with a recording kept only in the browser, four self-ratings and notes, a page for each attempt, and a history where attempts can be deleted (P11.6–P11.8);
- optional transcription by the browser, which can be edited (P11.9);
- the whole journey over HTTP and in a real browser (P11.10).

**Not in Phase 11:** uploading or sharing audio, automatic scores or pronunciation feedback, any AI service of ours, and a simulated examiner.

**Release:** `v0.11.0` (22 December 2026, PR #152, merge `2cef923`). No migration and no content import ([release runbook](specs/phase-11-release-runbook.md)).

**Exit criteria:** a learner can answer a question from each part, record and replay it after a reload, rate it, change it and delete it; everything but the recorder and transcription works without a microphone; nobody can read or change another learner's attempts; no audio reaches the server; nothing calls a rating an official band; CI passes on the phase head.

## Phase 12 — Unified Progress and Learning Integration ✅ (approved, PR #157, `v0.12.0`)

**Status:** complete on 22 December 2026, and released the same day. The fifth of Phases 8–13. The steps (P12.1–P12.9), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); every change to the plan is logged in [.devloop/DECISIONS.md](../.devloop/DECISIONS.md). Integration branch `phase/12-progress`, cut from `phase/11-speaking-lab` before its release, at the owner's request.

**Goal:** one picture of vocabulary, Writing and Speaking, with no second learning or scoring engine.

**Delivered:**

- the definition and source of every number ([ARCHITECTURE.md §9.2](ARCHITECTURE.md#92-progress-phase-12)), and the queries for them (P12.1–P12.3);
- the Progress page in the navigation, with first-use guidance (P12.4);
- recent activity, with a review session as one event (P12.5);
- one small trend, recall in reviews, hidden until there is enough to show (P12.6);
- _Continue your draft_ on Home (P12.7);
- tests that no learner's numbers include another's (P12.8).

**Not in Phase 12:** streaks, points, percentages, combined or predicted band scores, goals, and an API for Progress.

**Release:** `v0.12.0` (22 December 2026, PR #157, merge `6e615ce`). No migration and no content import ([release runbook](specs/phase-12-release-runbook.md)).

**Exit criteria:** every number on Progress is counted from the learner's own records and agrees with Home and the bank; a new learner sees how to start; self-ratings are never shown as an official band; Home's p95 stays within 50 ms; CI passes on the phase head.

## Phase 13 — Production QA, Polish and Portfolio Release ✅ (approved, PR #162, `v0.13.0`)

**Status:** complete on 22 December 2026, and released the same day. The last of Phases 8–13. The steps (P13.1–P13.12), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); every change to the plan is logged in [.devloop/DECISIONS.md](../.devloop/DECISIONS.md). Integration branch `phase/13-release`, cut from `phase/12-progress` before its release, at the owner's request.

**Goal:** a stable, polished product that can be shown to others, with reliable core flows and clear documentation.

**Delivered:**

- a browser check of every page: errors, broken links, six widths and visible keyboard focus (P13.1–P13.3);
- honest pages and answers when the database can't be reached (P13.4);
- a Content-Security-Policy, and a check that every endpoint refuses what it must (P13.5);
- attempt histories in pages of 20, with every learner query on an index (P13.6);
- a review of dependency advisories (P13.7), and all suites in CI (P13.8);
- a landing page that shows the whole product (P13.9), updated documentation (P13.10) and [portfolio material](PORTFOLIO.md) (P13.11).

**Not in Phase 13:** dark mode, error monitoring by an outside service, a manual screen-reader audit, and tests in Safari or Firefox.

**Release:** `v0.13.0` (22 December 2026, PR #162, merge `2914b0a`). No migration and no content import ([release runbook](specs/phase-13-release-runbook.md)).

**Exit criteria:** CI passes on the phase head, the documents match the product, and the owner's production smoke test passes with learners' data unchanged.

---

## Phase 14 — Test-Database Safety ✅ (approved, PR #170, `v0.14.0`)

**Status:** complete on 23 December 2026, and released the same day. Integration branch `phase/14-test-db-safety`. The steps (P14.0–P14.4, PRs #165–#169) are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md).

**Why:** 27 temporary test databases were found on the production Neon server on 22 December and dropped. They held no learner data, but they show the test suite ran against production at least once: the override that lets `content:import` reach production also unlocks the tests, and a test run leaves its temporary databases behind when cleanup times out.

**Goal:** the test suite refuses every remote database, the temporary-database helper does too, a run cleans up what an interrupted run left, and the cleanup hooks that time out on a slow local database finish.

**What it does:**

- `pnpm test`, `pnpm test:e2e` and `pnpm test:browser` refuse every remote database, with no override (P14.1).
- The guard reads the host the way postgres.js does, so `PGHOST`, `?host=` and multi-host URLs can't slip a remote server past it (P14.2).
- Temporary test databases are made only on a local server and carry their creation time; each run first drops those an interrupted run left behind (P14.2).
- Setup and teardown hooks get 60 s, a database whose migrations fail is dropped, and old test-learner mail is pruned from the outbox, which made the account-email teardown time out (P14.3).

**Release:** `v0.14.0` (23 December 2026, PR #170, merge `4c13952`). No migration and no content import ([release runbook](specs/phase-14-release-runbook.md)).

**Not in Phase 14:** product features, and whether a later release is `v1.0.0`, which is the owner's decision. (Decided on 23 December 2026: the next release is `v0.16.0`.)

---

## Phase 15 — Practice Types ✅ (approved, PR #186, `v0.15.0`)

**Status:** complete on 23 December 2026, and released the same day. Integration branch `phase/15-practice-types`, cut from `phase/14-test-db-safety` before its release. The owner chose it from the outline "Practice: more exercise types". The owner's review of the worksheet ([phase-15-worksheet.md](specs/phase-15-worksheet.md)) is still open. The steps (P15.0–P15.14) are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); the specification is [specs/phase-15-practice-types.md](specs/phase-15-practice-types.md).

**Goal:** deterministic exercises generated from the language data, beyond the three review exercises Phase 5 built (typed sentence completion, typed preposition, authored mistake choice):

- **Choose the word** for a blank, from the expected answer and the learner mistakes already authored for that word.
- **Correct the sentence:** fix an authored mistake by typing.
- **Which is more formal?** from the authored `more_formal` relations, in a writing context.
- **Preposition and collocation drills** over the meanings that are due.

Every answer is checked on the server and recorded on the existing review card, so it moves the schedule and feeds mistake evidence.

**What it does:**

- Each card rotates through the exercise types its content supports, seven in all, in a fixed order, with no randomness: the published content gives 1,889 exercises, up from 1,364 (decisions #116, #117).
- Choice options are the expected answer and the authored mistakes for that blank; a wrong option counts as that mistake. A wrong "which is more formal?" is never mistake evidence (#118).
- A recurring mistake is re-asked where it was last made, else as its correction, else as its "which is correct?".
- `/practice?focus=prepositions` and `?focus=collocations` drill the due meanings that have such exercises; the answer carries the focus, and the server checks it within the same list (#119).
- Each new type has its own heading, keyboard hint and accessible feedback, tested over HTTP and by keyboard in a browser at 390 px.

**Owner's decisions (23 December 2026):** migration `0011` adds enum values only (no new table); drills offer only due meanings (decision #93 stands); no typed collocate recall and no hand-written distractors; the register exercise asks only the authored formal direction; the owner reviews a worksheet of every generated option set before release.

**Release:** `v0.15.0` (23 December 2026, PR #186, merge `05b8bb6`). Migration 0011 was applied after the deploy instead of before the label; there was no content import ([release runbook](specs/phase-15-release-runbook.md)).

**Exit criteria:** practice sessions run end-to-end with every type and update personal learning data; CI passes; the owner has reviewed the worksheet (still open).

---

## Phase 16 — Dark Mode ✅ (approved, PR #195, `v0.16.0`)

**Status:** built on `phase/16-dark-mode` (23 December 2026), cut from `main`. The owner chose it from the replan after Phase 15. The steps (P16.0–P16.6), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md); the specification is [.devloop/SPEC.md](../.devloop/SPEC.md) → F. Dark mode.

**Goal:** Lexora is as calm and readable at night as it is by day, on every page, without a second set of components.

**Scope:**

- a dark value for every colour token, with the same roles and the same contrast minimums as the light one;
- an Appearance choice: match the device (the default), light or dark, kept in the browser;
- no flash of the wrong theme when a page loads, and no weaker Content-Security-Policy;
- a check of every page in both themes;
- a read-only `counts` command in `scripts/production-db.sh`, for the owner's check of learners' data after a release.

**Not in Phase 16:** saving the choice to the account, other themes or custom colours, dark account emails, and any change to features, content or the database.

**Release:** `v0.16.0` (23 December 2026, PR #195, merge `6eae256`). No migration and no content import ([release runbook](specs/phase-16-release-runbook.md)).

**Exit criteria:** every page passes its contrast minimums in both themes; the choice survives a reload and is applied before the first paint; CI passes on the phase head.

---

## Phase 17 — Polish Follow-ups ✅ (approved, PR #201, `v0.17.0`)

**Status:** built on `phase/17-polish` (24 December 2026), cut from `main`. The owner chose it from the replan after Phase 16. The steps (P17.0–P17.4), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md).

**Goal:** close the three faults Phase 16 found and logged, so that Lexora keeps its own rules on every page: colour is never the only signal, no page scrolls sideways from 320px, and no page shows the wrong theme for an instant.

**Scope:**

- every control that can be selected or switched on shows its state with something besides colour; first the segmented tabs and the Focus choice in Settings, then whatever an audit of the others finds;
- the signed-out header fits a 320px screen, and a browser test checks every page for sideways scroll at 320px;
- the signed-in "page not found" and the page shown when the whole app fails start in the chosen theme.

**Not in Phase 17:** new features, content, the database, and the later outlines below.

**Release:** `v0.17.0` (24 December 2026, PR #201, merge `6fa506c`). No migration and no content import ([release runbook](specs/phase-17-release-runbook.md)).

**Exit criteria:** the three faults are fixed and each has a test that would catch it again; CI passes on the phase head.

---

## Phase 18 — More Task 2 Practice ✅ (approved, PR #208, `v0.18.0`)

**Status:** built on `phase/18-task-2-practice` (24 December 2026), cut from `main`. The owner chose it from the replan after Phase 17. The steps (P18.0–P18.7), with checkboxes, are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md).

**Goal:** a learner who writes regularly doesn't run out of Task 2 questions, and can practise one essay type at a time.

**Scope:**

- 18 new Task 2 prompts, written by Lexora. The owner approved 12, so learners have 24; six stay drafts until the owner reads them ([worksheet](specs/phase-18-content-review.md));
- a filter by essay type on `/writing/task-2`, beside the topic filter; it needs a new column on `writing_prompts`;
- Zod's blocked `eval` in the browser, found by Phase 17's smoke test, with a test that would catch it again.

**Not in Phase 18:** new model answers, Task 1 maps, new topics, AI feedback, and the later outlines below.

**Release:** `v0.18.0` (24 December 2026, PR #208, merge `5f2cb54`). Migration `0012` and a content import ([release runbook](specs/phase-18-release-runbook.md)).

**Exit criteria:** the owner has approved every new prompt that is published, learners can filter Task 2 by essay type, no page triggers a policy violation, and CI passes on the phase head.

---

## Phase 19 — Word Order ✅ (approved, PR #212, `v0.19.0`)

**Status:** built on `phase/19-word-order`, cut from `main` on 24 December 2026. The owner chose it, together with Task 1 maps (Phase 20), after Phase 18. The steps are in [.devloop/ROADMAP.md](../.devloop/ROADMAP.md) and the specification is [phase-19-word-order.md](specs/phase-19-word-order.md).

**Goal:** learners practise building a sentence: they put the words of a published example back in order.

**Scope:** one new exercise in the review rotation, only for examples marked as having a single natural order; one migration and one content import.

**Release:** `v0.19.0` (24 December 2026, PR #212, merge `878876b`). Migration `0013` and a content import ([release runbook](specs/phase-19-release-runbook.md)).

**Not in Phase 19:** rewriting sentences, several accepted orders, new example sentences.

**Exit criteria:** every sentence asked has one natural order, the exercise works by keyboard and at 320px, answers are checked and recorded on the server like every other type, and CI passes on the phase head.

---

## Phase 20 — Task 1 Maps ✅ (approved, PR #215, `v0.20.0`)

**Status:** built on `phase/20-task-1-maps`, cut from Phase 19's, so Phase 19 was released first ([specification](specs/phase-20-task-1-maps.md)). The owner approved its four prompts ([worksheet](specs/phase-20-content-review.md)). Release: `v0.20.0` (24 December 2026, PR #215, merge `9746f7e`), with a content import after the deploy and no migration ([release runbook](specs/phase-20-release-runbook.md)).

**Goal:** learners can practise the Task 1 question type Lexora doesn't have: describing how a place changed, from two maps.

**Scope:** a map visual drawn from data with a text version, and four new original prompts, published on the owner's approval. No migration.

**Exit criteria:** every name on a map can be read at 320px in both themes, the table says what the maps show, the owner has approved every published prompt, and CI passes on the phase head.

---

## Phase 21 — Common Mistakes in the Writing Check ✅ (approved, PR #220, `v0.21.0`)

**Status:** built on `phase/21-common-mistakes`; the owner chose it on 25 December 2026 ([specification](specs/phase-21-common-mistakes.md)). Release: `v0.21.0` (25 December 2026, PR #220, merge `957a816`), with migration `0014` and a content import ([release runbook](specs/phase-21-release-runbook.md)).

**Goal:** a learner who checks an essay sees the common mistakes Lexora knows in their own text, with the correction and the reason.

**In Phase 21:** patterns written by hand for published mistakes, their content check, and the first list in _Check my writing_.

**Not in Phase 21:** punctuation and register mistakes, rewriting sentences, grammar rules, review cards from findings.

**Exit criteria:** no pattern matches published correct text, a second reader found no correct sentence for any of them, the list works by keyboard and at 320px, and CI passes on the phase head.

---

## Phase 22 — Transcript Check ✅ (approved, PR #226, `v0.22.0`)

**Status:** built on `phase/22-transcript-check`; the owner chose it on 26 December 2026. Release: `v0.22.0` (26 December 2026, PR #226, merge `6cb30e5`), with no migration and no content import ([specification](specs/phase-22-transcript-check.md), [release runbook](specs/phase-22-release-runbook.md)).

**Goal:** a learner who speaks an answer can check its transcript as they check an essay.

**In Phase 22:** the writing check on Speaking transcripts, before and after saving. It covers "Language analysis of the transcript" from the Speaking Lab outline below.

**Not in Phase 22:** pronunciation, fluency, filler words, guessing punctuation, comparing attempts.

**Exit criteria:** the check works on both Speaking pages by keyboard and at 320px, the writing check behaves as before, the page says when the text is sent, and CI passes on the phase head.

---

## Phase 23 — Compare Your Answers ✅ (approved, PR #230, `v0.23.0`)

**Status:** built on `phase/23-compare-answers`. On 27 December 2026 the owner asked to go on to the next phases without naming one; Claude Code chose this one. Release: `v0.23.0` (27 December 2026, PR #230, merge `f8f1fb3`), with no migration and no content import ([specification](specs/phase-23-compare-answers.md), [release runbook](specs/phase-23-release-runbook.md)).

**Goal:** a learner who answers a Speaking question again sees their answers side by side.

**In Phase 23:** a table of the learner's answers to one question on a saved attempt's page, and the transcript of the answer before. It covers "compare attempts" from the Speaking Lab outline below.

**Not in Phase 23:** Writing attempts, recordings side by side, marked differences, target expressions, any verdict on which answer is better.

**Exit criteria:** the comparison works by keyboard and at 320px, shows only the learner's own answers, the attempt's page works without it, and CI passes on the phase head.

---

## Phase 24 — Compare Your Essays ✅ (approved, PR #233, `v0.24.0`)

**Status:** built on `phase/24-compare-writing`. On 27 December 2026 the owner chose "Smaller phases first" over a Reading Lab; Claude Code picked this one. Release: `v0.24.0` (27 December 2026, PR #233, merge `36eaa8f`), with no migration and no content import ([specification](specs/phase-24-compare-writing.md), [release runbook](specs/phase-24-release-runbook.md)).

**Goal:** a learner who answers a Writing prompt again sees their finished answers side by side.

**In Phase 24:** a table of the learner's finished answers to one prompt on a completed attempt's page, and the text of the answer before.

**Not in Phase 24:** marked differences between texts, anything beside the editor while writing, any verdict on which answer is better.

**Exit criteria:** the comparison works by keyboard and at 320px, shows only the learner's own finished answers, the attempt's page works without it, and CI passes on the phase head.

---

## Phase 25 — More Model Answers ✅ (approved, PR #240, `v0.25.0`)

**Status:** built on `phase/25-model-answers`. The owner said "Yes, model answers" on 27 December 2026 ([specification](specs/phase-25-model-answers.md), [review worksheet](specs/phase-25-content-review.md), [release runbook](specs/phase-25-release-runbook.md)). The owner approved all nine answers the same day. Release: `v0.25.0` (27 December 2026, PR #240, merge `0032822`), after `v0.26.0`, with a content import after the merge and no migration. The import finished on 28 December 2026.

**Goal:** a learner can compare their writing with a model answer for every kind of Task 1 question and on more Task 2 topics.

**In Phase 25:** nine model answers, four for Task 1 and five for Task 2.

**Not in Phase 25:** the other 19 published prompts without an answer, and any code change.

**Exit criteria:** every published answer was approved by the owner, `pnpm content:check` passes, and CI passes on the phase head.

---

## Phase 26 — Expressions You Used ✅ (approved, PR #237, `v0.26.0`)

**Status:** built on `phase/26-expressions-used`. On 27 December 2026 the owner said "you can start building that" while Phase 25 (more model answers, on `phase/25-model-answers`) waits for their review; Claude Code picked this one. Release: `v0.26.0` (27 December 2026, PR #237, merge `9e42700`), with no migration and no content import ([specification](specs/phase-26-expressions-used.md), [release runbook](specs/phase-26-release-runbook.md)). It was released before Phase 25.

**Goal:** a learner sees which of a Speaking question's useful expressions they used in a saved answer.

**In Phase 26:** a section on a saved attempt's page with each expression, its meaning, how often it was said and the learner's own words around it.

**Not in Phase 26:** the same for Writing, any score or list of what was missed, telling meanings apart, anything stored.

**Exit criteria:** the section follows the saved transcript, works at 320px, the attempt's page works without it, and CI passes on the phase head.

---

## Phase 27 — Preposition Check ✅ (approved, PR #244, `v0.27.0`)

**Status:** released on 28 December 2026. The owner chose "Preposition check" on 28 December 2026 ([specification](specs/phase-27-preposition-check.md), [review worksheet](specs/phase-27-content-review.md), [release runbook](specs/phase-27-release-runbook.md)). The owner approved all 19 new mistakes the same day. Release: `v0.27.0` (28 December 2026, PR #244, merge `2e783d4`), with a content import after the merge and no migration. The import finished the same day.

**Goal:** the check of essays and transcripts finds more wrong prepositions, and shows the right one.

**In Phase 27:** 25 published mistakes the check didn't look for, 19 new ones, and a line on how the word is used.

**Not in Phase 27:** mistakes whose words are often right, any guess at prepositions no author wrote about, any change to the learner's text.

**Exit criteria:** the owner has reviewed the new mistakes, no published correct text is flagged, and CI passes on the phase head.

---

## Phase 28 — Speaking Model Answers ✅ (approved, PR #249, `v0.28.0`)

**Status:** released on 28 December 2026. The owner chose "Speaking model answers" on 28 December 2026 ([specification](specs/phase-28-speaking-model-answers.md), [review worksheet](specs/phase-28-content-review.md)), and agreed to the new table the same day. The owner approved all ten answers the same day. Release: `v0.28.0` (28 December 2026, PR #249, merge `f730d8e`; [runbook](specs/phase-28-release-runbook.md)), with a migration before the label and a content import after the merge. Both finished the same day.

**Goal:** after answering a Speaking question, a learner can compare their answer with a good one.

**In Phase 28:** ten model answers across the three parts, and a section for them on a saved attempt's page.

**Not in Phase 28:** audio, a band estimate, answers for the other 25 questions.

**Exit criteria:** the owner has reviewed every published answer, a draft never shows in production, the page works without the section, and CI passes on the phase head.

---

## Phase 29 — More Speaking Model Answers ✅ (approved, PR #253, `v0.29.0`)

**Status:** released on 29 December 2026. The owner chose "More Speaking answers" on 29 December 2026 ([specification](specs/phase-29-more-speaking-answers.md), [review worksheet](specs/phase-29-content-review.md)). The owner approved all ten answers the same day. Release: `v0.29.0` (29 December 2026, PR #253, merge `81687c0`; [runbook](specs/phase-29-release-runbook.md)), with a content import after the merge and no migration. The import finished the same day.

**Goal:** more learners find a model answer after answering a Speaking question.

**In Phase 29:** ten more model answers, so 20 of the 35 questions have one.

**Not in Phase 29:** audio, a band estimate, answers for the other 15 questions.

**Exit criteria:** the owner has reviewed every published answer, a draft never shows in production, and CI passes on the phase head.

---

## Phase 30 — The Last Speaking Model Answers ✅ (approved, PR #257, `v0.30.0`)

**Status:** released on 29 December 2026. The owner chose "The last 15 answers" on 29 December 2026 ([specification](specs/phase-30-last-speaking-answers.md), [review worksheet](specs/phase-30-content-review.md)). The owner approved all 15 answers the same day. Release: `v0.30.0` (29 December 2026, PR #257, merge `2eed53b`; [runbook](specs/phase-30-release-runbook.md)), with a content import after the merge and no migration. The import finished the same day.

**Goal:** every Speaking question has a model answer to read after answering it.

**In Phase 30:** the last 15 model answers, so all 35 questions have one.

**Not in Phase 30:** second answers, audio, a band estimate, any change to the page.

**Exit criteria:** the owner has reviewed every published answer, a draft never shows in production, and CI passes on the phase head.

---

## Phase 31 — Reading Lab ✅ (approved, PR #268, `v0.31.0`)

**Status:** released on 30 December 2026. The owner answered "Yes, start Phase 31" on 29 December 2026 ([plan](specs/phase-31-reading-lab.md)), and approved all three passages on 30 December 2026 ([review worksheet](specs/phase-31-content-review.md)). Release: `v0.31.0` (30 December 2026, PR #268, merge `5666adb`; [runbook](specs/phase-31-release-runbook.md)), with a migration before the label and a content import after the merge. Both finished the same day.

**Goal:** the learner reads a passage, answers IELTS-style questions, and sees which answers were right and why.

**In Phase 31:** the lab's pages, three passages, three question types, saved answers, checking, history and deleting.

**Not in Phase 31:** a timer, links to language pages, Progress and Home, other question types, a full test, a band.

**Exit criteria:** the owner has reviewed every published passage, no answer reaches the browser before checking, and CI passes on the phase head.

## Phase 32 — Language from the Passage 🚧

**Status:** in progress on `phase/32-passage-language`. The owner accepted the [plan](specs/phase-32-passage-language.md) and approved all 24 links on 31 December 2026 ([review worksheet](specs/phase-32-content-review.md)). Release: `v0.32.0` ([runbook](specs/phase-32-release-runbook.md)), with a migration before the label and a content import after the merge.

**Goal:** a learner takes language from what they read: after checking a passage, they open its useful expressions and save them.

**In Phase 32:** eight chosen expressions for each passage, shown after checking with their meaning and sentence, linked to their language pages and savable.

**Not in Phase 32:** anything before checking, new language pages, links from a language page back to a passage, Progress and Home.

**Exit criteria:** the owner has reviewed every link, the list never reaches the browser before checking, and CI passes on the phase head.

---

## Planned, not yet scheduled

These outlines were numbered Phases 6–10 before Phases 6 and 7 were given the scope above. They keep their content and have no phase number or order yet: the owner numbers the next phase when its specification is approved. Practice types is Phase 15 and dark mode is Phase 16. Writing Lab, Speaking Lab and Production QA are now scheduled as Phases 9–13 (see [Phase 9](#phase-9--writing-lab-core-workspace--approved-pr-122-v090) and [Phase 13](#phase-13--production-qa-polish-and-portfolio-release--approved-pr-162-v0130)); their outlines below are kept for history.

### Reading Lab, after Phase 32 ⬜

Phases 33 to 35 of the [plan](specs/phase-31-reading-lab.md): timer and Progress, more question types, and a full practice. Each needs the owner's own yes.

Phase 33 has a [detailed plan](specs/phase-33-reading-progress.md), written on 31 December 2026. The owner accepted it the same day, and it is built on `phase/33-reading-progress`. Its release waits for Phase 32's ([runbook](specs/phase-33-release-runbook.md)).

Phase 34 has a [detailed plan](specs/phase-34-question-types.md), written on 31 December 2026. The owner accepted it the same day, and approved its two passages ([worksheet](specs/phase-34-content-review.md)). It is built on `phase/34-question-types` and waits for the releases of Phases 32 and 33 ([runbook](specs/phase-34-release-runbook.md)). Phases 32 to 34 can be released together with [one migration run and one import](specs/release-phases-32-34.md).

Phase 35 has a [detailed plan](specs/phase-35-full-reading-practice.md), written on 31 December 2026. The owner accepted it the same day, and approved its three passages ([worksheet](specs/phase-35-content-review.md)). It is built on `phase/35-full-reading-practice` and waits for the releases of Phases 32 to 34 ([runbook](specs/phase-35-release-runbook.md)). All four can be released together with [one migration run and one import](specs/release-phases-32-35.md).

### Writing Lab ⬜

**Goal:** audit the learner's own writing with rules, not AI.

- Editor with inline annotations
- Repetition detection, preposition checks, collocation checks, linker variety, register mismatches
- Structured suggestions linked to language items and one-click save
- Findings feed the mistakes log

**Exit criteria:** a pasted Task 2 essay produces accurate, actionable findings.

### Speaking Lab ⬜

**Goal:** speaking practice with a transcript-based language analysis.

- Recording (MediaRecorder), browser transcription where supported, manual transcript fallback
- Language analysis of the transcript (shared with the Writing Lab)
- Retry workflow: compare attempts and target expressions
- Privacy notes for browser speech services

**Exit criteria:** a learner can record, review the transcript and findings, and retry.

### Optional AI ⬜

**Only after the non-AI product is useful on its own.**

- `AiProvider` adapter behind the existing intelligence interfaces, off by default
- Candidates: semantic search, contextual sentence interpretation, richer writing and speaking feedback, personalised explanations, generated practice
- Time-boxed calls with deterministic fallback; AI output labelled in the UI
- Cost controls and per-user limits

**Exit criteria:** with AI disabled, nothing degrades; with AI enabled, measurable improvements.

### Production QA ⬜

- Accessibility audit (WCAG 2.1 AA, keyboard, screen readers, zoom)
- Performance budgets and profiling
- Responsive testing across devices
- Security review (auth, authorisation, rate limits, CSP, dependency audit)
- Test coverage: unit (domain), integration (repositories), e2e (critical flows)
- Error handling and observability
- Dark mode: now [Phase 16](#phase-16--dark-mode--approved-pr-195-v0160)
- UX polish pass

---

## Open decisions (tracked)

| Decision                      | Needed by                     | Status / options                                                                                                                         |
| ----------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Typography pairing            | —                             | ✅ Inter + Newsreader (serif for language only)                                                                                          |
| Ink accent hue                | —                             | ✅ Muted indigo `#4450A8`                                                                                                                |
| Interface spelling            | —                             | ✅ British English; American spellings recognised as variants                                                                            |
| Auth library                  | —                             | ✅ Better Auth, email + password                                                                                                         |
| ORM                           | —                             | ✅ Drizzle                                                                                                                               |
| Hosting & DB provider         | —                             | ✅ Vercel + Neon (Docker Postgres locally)                                                                                               |
| Email provider                | Phase 3                       | ✅ Resend, behind an `EmailSender` abstraction                                                                                           |
| Google OAuth                  | When wanted                   | Configure `socialProviders.google` and remove the social routes from `DISABLED_AUTH_PATHS` (`src/server/auth/auth.ts`); no schema change |
| Vercel preview deployments    | Before Phase 4 implementation | ✅ Separate Neon `preview` branch and auth secret; sign-in uses Vercel's preview addresses (`app-url.ts`)                                |
| Unmatched-query privacy model | Phase 4 specification         | ✅ Cleaned query, outcome, week, count; nothing identifying; 13 weeks (Phase 4 spec D1)                                                  |
| Topic taxonomy                | Phase 4 step 2                | ✅ 1–3 optional topics per meaning, closed list of 10 (Phase 4 spec D4, §6)                                                              |
| Browse URLs and indexing      | Phase 4 step 4                | ✅ Canonical params; filtered views noindex, self-canonical, not in sitemap (D2)                                                         |
| Search caching                | Phase 4 step 8                | ✅ Deferred; measure first, p95 ≤ 150 ms on warm Preview (D6)                                                                            |
| Search rate limiting          | Phase 4 step 6                | Approved: 120 req/min/IP via Vercel Firewall, if available; else stop and report (D7)                                                    |
| Ranking changes               | Phase 4 step 1                | ✅ Golden suite and snapshot first; fix demonstrated failures only (D8)                                                                  |
| New discourse functions       | Phase 4 step 2                | ✅ comparison, decrease, opinion, hedging (owner, 17 October 2026; D11)                                                                  |
| Content sourcing & licensing  | Phase 3                       | ✅ Mixed: Lexora's curated data is the source of truth; provenance kept                                                                  |
| SRS algorithm                 | Phase 5                       | ✅ Leitner, five boxes (Phase 5 spec D1, built in Phase 5); FSRS and SM-2 considered and not chosen                                      |
| Dark mode timing              | Phase 16                      | ✅ Phase 16 (owner, 23 December 2026)                                                                                                    |
