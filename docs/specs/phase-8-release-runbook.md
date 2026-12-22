# Phase 8 — Production release runbook

Written: 14 December 2026 · For: the owner, releasing `phase/8-labs-foundation` to `main` (`v0.8.0`)

**This runbook is authoritative for the Phase 8 release.** Every command in it is owner-run. Claude Code never runs them against production, never connects to Neon and never labels the phase PR. Follow the sections in order.

Phase 8 (Foundation and Content Preparation) prepares the Writing and Speaking Labs. **Learners see no difference:** there is no new screen or endpoint. (The public `/design-system` page gains a sample of the "Draft" badge.) It adds two migrations and needs one content import:

- **Migration 0009** adds the Writing tables: `writing_prompts`, `writing_model_answers`, `writing_attempts` and `writing_assessments`.
- **Migration 0010** adds `speaking_questions` and `speaking_attempts`, and four new values for the `limited_action` enum.
- **The content import** loads 20 Writing prompts, 8 model answers and 35 Speaking questions. Unless the owner has published some, all 63 are drafts. They are stored as drafts and no page reads them. The language content is the same as `v0.7.1`'s.

**Why this order is safe.** Both migrations only add things, and `v0.7.1` uses none of them, so it keeps working after the migrations and after the import. This was rehearsed on 14 December 2026 on a local database: set up as `v0.7.1`, upgraded with the commands below, then tested with `v0.7.1`'s own integration tests for saving, review and practice, which all passed.

Merging the phase PR deploys production (`vercel.json`), so sections 2–4 come **before** you add `owner-approved`. Nothing in Phase 8 reads the new tables, so deploying first wouldn't break a page, but keep the order: it is the one every later phase depends on.

**Content review** doesn't block this release (owner decision, 14 December 2026). It happens during Phase 9, before that release (P9.2b; moved on 15 December 2026): see [phase-8-content-review.md](phase-8-content-review.md).

## 1. What you need

- `v0.7.1` deployed and Ready in Vercel.
- The Neon console for the Lexora project.
- The **direct** connection string (`DATABASE_URL_UNPOOLED`, host without `-pooler`) and the **pooled** one (`DATABASE_URL`). Paste them only into the one shell command that needs them; never into `.env.local`, a file or a chat.
- Git Bash on Windows, or any Bash shell.

`LEXORA_ALLOW_REMOTE_DB` must equal the direct URL's host exactly (README → Local-database guard). Without it, the commands below refuse to run.

## 2. Check the branches and production (read-only)

1. Branches:

   ```bash
   git fetch origin --tags
   git log --oneline origin/phase/8-labs-foundation..origin/main   # must print nothing
   git rev-parse origin/phase/8-labs-foundation                    # must equal the head commit on the phase PR
   ```

   If the first command prints anything, stop: `main` has commits the phase lacks. Bring them into the phase branch through a `chore/` PR first (docs/WORKFLOW.md).

2. Production database. In the Neon SQL editor, on the **production** branch:

   ```sql
   -- Expect 9 rows in total, the newest 0008.
   select count(*) from drizzle.__drizzle_migrations;
   select hash, created_at from drizzle.__drizzle_migrations order by created_at desc limit 1;
   --   a561a39578dfb43992f40e2bb726f8b2e3f6e728df41c0b763c62298b715bed5  1796237700262  (0008)

   -- The new tables don't exist yet: expect two nulls.
   select to_regclass('public.writing_prompts'), to_regclass('public.speaking_questions');

   -- The Phase 7 import ran: expect 0.
   select count(*) from senses where has_exercise is null;

   -- Note the latest content release, for comparison later.
   select id, git_sha, imported_at from content_releases order by id desc limit 1;
   ```

   **Stop** if the newest migration isn't 0008, or if the new tables already exist. Find out why before going further, and never edit `drizzle.__drizzle_migrations` by hand.

   If the `has_exercise` count isn't 0, the Phase 7 import never ran. You can carry on: the import in section 4 sets it.

## 3. Apply migrations 0009 and 0010 (owner-run)

Use a separate, clean checkout of the phase PR's head. `core.autocrlf=false` keeps the files exactly as committed. Without it, Git on Windows changes the line endings, and the recorded hashes don't match the ones below.

```bash
git -c core.autocrlf=false worktree add --detach ../lexora-release origin/phase/8-labs-foundation
cd ../lexora-release
git rev-parse HEAD   # must equal the head commit on the phase PR
pnpm install --frozen-lockfile

sha256sum drizzle/0009_writing_tables.sql drizzle/0010_speaking_tables_and_limits.sql
#   8792eb00f1d00ca9664575e14f13382f6c2a0fe9c7d26cd5a6140928ab5eeb12  0009
#   42ab17ace9e182363bd7d591a06d3264c15fa9b53c35e93173afaf17c5cf7092  0010

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="<neon direct url>" \
DATABASE_URL="<neon pooled url>" \
pnpm db:migrate
```

Both migrations run in one transaction, so a failure applies neither. Adding the foreign keys blocks writes to `users` and `content_sources` for a moment.

Then confirm, read-only:

```sql
select count(*) from drizzle.__drizzle_migrations;   -- 11
select hash, created_at from drizzle.__drizzle_migrations order by created_at desc limit 2;
--   42ab17ace9e182363bd7d591a06d3264c15fa9b53c35e93173afaf17c5cf7092  1797230398386  (0010)
--   8792eb00f1d00ca9664575e14f13382f6c2a0fe9c7d26cd5a6140928ab5eeb12  1797227938078  (0009)

select count(*) from information_schema.tables
 where table_schema = 'public' and table_name ~ '^(writing|speaking)_';   -- 6
select enum_range(null::limited_action);
--   {bank_write,review_answer,writing_attempt_write,writing_draft_save,writing_analyze,speaking_attempt_write}
```

## 4. Import the content (owner-run)

From the same checkout, still before labelling:

```bash
git status --short content   # must print nothing

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="<neon direct url>" \
DATABASE_URL="<neon pooled url>" \
pnpm content:import
```

Expect `✓ imported release <n>: 420 items, 420 published, 0 draft, …`, ending in `20 writingPrompts, 8 writingModelAnswers, 35 speakingQuestions`. The published and draft counts in that line cover language items only.

The import validates first and writes in one transaction, so it either succeeds completely or changes nothing. If it reports a missing table, section 3 didn't apply: go back to it. If it prints `nothing to import`, this content is already there: check the counts below.

Then confirm, read-only:

```sql
select count(*) filter (where status = 'published') from language_items;   -- 420
select count(*) filter (where status = 'published'),
       count(*) filter (where has_exercise)
  from senses;                                                              -- 442 | 442

select 'prompts' as content, status, count(*) from writing_prompts group by status
union all select 'model answers', status, count(*) from writing_model_answers group by status
union all select 'speaking questions', status, count(*) from speaking_questions group by status;
--   prompts | draft | 20      model answers | draft | 8      speaking questions | draft | 35

select id, git_sha, imported_at from content_releases order by id desc limit 1;   -- the phase PR's head commit
```

### If the phase PR's head changes after this

This happens when something is fixed or published before you approve. The checkout above stays on the old commit until you move it:

```bash
cd ../lexora-release   # if you aren't already there
git fetch origin
git -c core.autocrlf=false checkout --detach origin/phase/8-labs-foundation
git rev-parse HEAD     # must equal the phase PR's new head commit
pnpm install --frozen-lockfile
```

Then repeat section 3 from `sha256sum`, and section 4. `pnpm db:migrate` and `pnpm content:import` are both safe to run again.

- **Content changed:** the import records a new release, and the checks show the new counts by status.
- **Only code or documents changed:** `nothing to import` is correct, and the latest release keeps the earlier commit's SHA.

## 5. Approve and deploy

Add `owner-approved` to the phase PR `phase/8-labs-foundation` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.8.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, follow "If the phase PR's head changes after this" in section 4, then label again.
- `e2e/practice.e2e.ts` ("limits a learner to 30 answers a minute") fails now and then when the test crosses a minute boundary. If it is the only failure, re-run the failed job. (Fixed after this release, in P9.0.)
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.8.0`) and that Vercel's production deployment of the merge commit is Ready.

Remove the extra checkout when you are done, from the main one: `git -c core.longpaths=true worktree remove ../lexora-release`.

## 6. Smoke test after the deploy

Phase 8 changes nothing a learner can see, so this checks that everything still works as it did. Use a real account on the production site.

- [ ] The landing page, `/explore` (an ordinary search and a gap query) and a language page load for a visitor.
- [ ] Signing in works, and _Save_ on a language page says the meaning is ready to review.
- [ ] `/home`, `/bank` and `/practice` load, and answering one due exercise works.
- [ ] `/writing` and `/speaking` are still placeholders, with no prompt or question text. Their copy still says "Planned for Phase 7" and "Planned for Phase 8"; P9.1 corrects it.
- [ ] `LEXORA_SHOW_DRAFTS` isn't set in Vercel → Settings → Environment Variables. A production build ignores it, but it has no business there.
- [ ] Signed out, in the browser console on the production site: `fetch("/api/review/answers", { method: "POST", body: "{}" }).then((r) => r.status)` gives `401`.
- [ ] In the Neon SQL editor, no learner data in the new tables: `select (select count(*) from writing_attempts), (select count(*) from writing_assessments), (select count(*) from speaking_attempts);` gives `0 | 0 | 0`.

## 7. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.7.1` deployment. It ignores the new tables, so no schema rollback is needed. After a rollback, Vercel stops putting new production deployments on the domain until you undo the rollback or promote a deployment.
- **Content:** nothing to roll back. The language content is unchanged, and `v0.7.1` doesn't read the rest.
- **Learner data:** Phase 8 stores nothing new for learners.
- **Never** drop the new tables or edit `drizzle.__drizzle_migrations` to roll back. The migration history would still say 0009 and 0010 are applied, so `pnpm db:migrate` wouldn't create the tables again, and the next release would fail. Postgres can't remove the new `limited_action` values either; they are harmless while unused.

## 8. Release record (15 December 2026)

What actually happened, for the next runbook to learn from.

- **Order.** The owner added `owner-approved` to PR #91 (head `b5c019a`). CI verified it, merged it (`cc31884`) and tagged `v0.8.0`, and Vercel deployed it. The migrations and the import ran afterwards, on the same day, the reverse of sections 3–5. Production ran Phase 8 code on the 0008 schema for a short time. Nothing broke, because no Phase 8 code reads the new tables yet. From Phase 9 on, the code reads them, so the order in this runbook matters.
- **Pre-check (section 2).** Production's `neondb` had migrations 0000–0008 (0008's hash matched), no Writing or Speaking tables, 420 language items and content release 5.
- **Migrations (section 3).** Applied from the `v0.8.0` tag (`cc31884`, the same content as `b5c019a`). Production now has 11 migrations; the newest hash is `42ab17ac…` (0010). The six Writing and Speaking tables and the six `limited_action` values exist, and no sense has a null `has_exercise`.
- **Content (section 4).** Imported as release 6 from `cc31884`: 420 items (all published), 442 senses, 986 examples, 20 Writing prompts, 8 model answers and 35 Speaking questions, all `status: draft`. The new tables hold no learner data.

### Lessons for the next runbook

- **Pick the database in Neon's Connect dialog.** The production branch holds `neondb` and leftover test databases, and the dialog may preselect one of those. The first migration attempt in this release ran against a leftover test database (harmlessly) before the owner pointed the string at `neondb`.
- **Read the guard's warning.** `db:migrate` and `content:import` print `host (database "<name>")` before they connect. Check that it says `neondb`, and press Ctrl+C if it doesn't.
- **Remove `channel_binding=require`** from the Neon string. postgres.js passes unknown URL parameters to Postgres as settings, and Postgres refuses this one (`unrecognized configuration parameter "channel_binding"`).
- **Read the string without echoing it** (`read -rs DB_URL` in Git Bash), so it stays out of the shell history and the terminal output.
- **A plain checkout is enough.** Since P9.0, `.gitattributes` checks files out with LF, so the migration hashes match without `-c core.autocrlf=false`. Commits before it, such as `v0.8.0`, still need the option.
- **Check production before the release.** The section 2 queries showed which database production used and that it was on 0008. Run them before merging.

**Owner note:** the production branch also holds 27 leftover `lexora_it_*` databases. `test/temp-database.ts` names its temporary databases this way, so integration tests once ran against Neon. They hold no production data and can be dropped; nothing in the app uses them.
