# Phase 9 — Production release runbook

Written: 22 December 2026 · For: the owner, releasing `phase/9-writing-lab` to `main` (`v0.9.0`)

**This runbook is authoritative for the Phase 9 release.** Every command in it is owner-run. Claude Code never runs them against production, never connects to Neon and never labels the phase PR. Follow the sections in order.

Phase 9 (Writing Lab Core Workspace) gives learners the first Writing Lab screens:

- the Writing dashboard;
- the Task 1 and Task 2 prompt libraries and the prompt page;
- the writing workspace with autosave, a word count and a timer;
- the attempt history, with deleting.

It has **no migration**: it reads and writes the tables that migrations 0009 and 0010 added in Phase 8, and production already has them. It needs **one content import**, which publishes the reviewed content:

| Content                    | Published | Draft |
| -------------------------- | --------- | ----- |
| Writing prompts            | 20        | 0     |
| Model answers              | 8         | 0     |
| Speaking questions         | 33        | 2     |
| Language items (no change) | 420       | 0     |

The model answers and the Speaking questions are published, but no Phase 9 page shows them; Phase 10 and Phase 11 do. The two Speaking drafts wait for the owner's decision ([content review worksheet](phase-8-content-review.md)).

**Why this order is safe.** `v0.8.0` reads none of the Writing or Speaking tables, so it keeps working after the import. Phase 9's pages list only published prompts, so deploying them before the import would show empty libraries ("No Task 1 prompts yet", and the same for Task 2). Import first, then label.

**Publishing is one-way.** Once imported as published, the importer refuses to turn an item back into a draft or delete it. It can still be corrected, or retired with `status: retired`. The content review was delegated to Claude Code (`reviewer: claude-for-owner`); read the worksheet's review record before you import if you want to check its judgement first.

## 1. What you need

- `v0.8.0` deployed and Ready in Vercel.
- The Neon console for the Lexora project, on the **production** branch and the **`neondb`** database. The Connect dialog may preselect a leftover test database; choose `neondb`.
- The **direct** connection string (`DATABASE_URL_UNPOOLED`, host without `-pooler`) and the **pooled** one (`DATABASE_URL`), each **without** `channel_binding=require` (postgres.js passes it to Postgres, which refuses it). Read them with `read -rs` so they stay out of the shell history and the terminal; never put them in `.env.local`, a file or a chat.
- Git Bash on Windows, or any Bash shell.

`LEXORA_ALLOW_REMOTE_DB` must equal the direct URL's host exactly (README → Local-database guard). Without it, the import refuses to run. Before it connects, it prints `host (database "<name>")`: check that it says `neondb`, and press Ctrl+C if it doesn't.

## 2. Check the branches and production (read-only)

1. Branches:

   ```bash
   git fetch origin --tags
   git log --oneline origin/phase/9-writing-lab..origin/main     # must print nothing
   git rev-parse origin/phase/9-writing-lab                      # must equal the head commit on the phase PR
   git diff --stat v0.8.0 origin/phase/9-writing-lab -- drizzle/ # must print nothing: no migration
   ```

   If the first command prints anything, stop: `main` has commits the phase lacks. Bring them into the phase branch through a `chore/` PR first (docs/WORKFLOW.md).

2. Production database. In the Neon SQL editor, on the production branch's `neondb`:

   ```sql
   -- Expect 11 rows in total, the newest 0010.
   select count(*) from drizzle.__drizzle_migrations;
   select hash, created_at from drizzle.__drizzle_migrations order by created_at desc limit 1;
   --   42ab17ace9e182363bd7d591a06d3264c15fa9b53c35e93173afaf17c5cf7092  1797230398386  (0010)

   -- The Phase 8 import ran: 20 | 8 | 35, every one a draft.
   select (select count(*) from writing_prompts where status = 'draft'),
          (select count(*) from writing_model_answers where status = 'draft'),
          (select count(*) from speaking_questions where status = 'draft');

   -- No learner data yet: expect 0 | 0 | 0.
   select (select count(*) from writing_attempts), (select count(*) from writing_assessments),
          (select count(*) from speaking_attempts);

   -- Note the latest content release (6 after Phase 8), for comparison later.
   select id, git_sha, imported_at from content_releases order by id desc limit 1;
   ```

   **Stop** if the newest migration isn't 0010, or if any count differs. Find out why before going further, and never edit `drizzle.__drizzle_migrations` by hand.

## 3. Import the content (owner-run)

Use a separate, clean checkout of the phase PR's head. Since P9.0, `.gitattributes` checks files out with LF, so a plain checkout is enough.

```bash
git worktree add --detach ../lexora-release origin/phase/9-writing-lab
cd ../lexora-release
git rev-parse HEAD           # must equal the head commit on the phase PR
pnpm install --frozen-lockfile
git status --short content   # must print nothing

read -rs DIRECT_URL   # paste the direct string, then Enter (nothing is shown)
read -rs POOLED_URL   # paste the pooled string, then Enter

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="$DIRECT_URL" \
DATABASE_URL="$POOLED_URL" \
pnpm content:import
```

Expect `✓ imported release <n>: 420 items, 420 published, 0 draft, …`, ending in `20 writingPrompts, 8 writingModelAnswers, 35 speakingQuestions`. The published and draft counts in that line cover language items only.

The import validates first and writes in one transaction, so it either succeeds completely or changes nothing. If it prints `nothing to import`, this content is already there: check the counts below.

Then confirm, read-only:

```sql
select 'prompts' as content, status, count(*) from writing_prompts group by status
union all select 'model answers', status, count(*) from writing_model_answers group by status
union all select 'speaking questions', status, count(*) from speaking_questions group by status;
--   prompts | published | 20    model answers | published | 8
--   speaking questions | published | 33    speaking questions | draft | 2

select task_type, count(*) from writing_prompts where status = 'published' group by task_type;
--   task_1 | 8    task_2 | 12

select count(*) from writing_prompts where id like 'e2e-%';   -- 0: no test prompt in production

select id, git_sha, imported_at from content_releases order by id desc limit 1;   -- the phase PR's head commit
```

### If the phase PR's head changes after this

This happens when something is fixed or published before you approve. The checkout above stays on the old commit until you move it:

```bash
cd ../lexora-release   # if you aren't already there
git fetch origin
git checkout --detach origin/phase/9-writing-lab
git rev-parse HEAD     # must equal the phase PR's new head commit
pnpm install --frozen-lockfile
```

Then repeat section 3. `pnpm content:import` is safe to run again.

- **Content changed:** the import records a new release, and the checks show the new counts by status.
- **Only code or documents changed:** `nothing to import` is correct, and the latest release keeps the earlier commit's SHA.

## 4. Approve and deploy

Add `owner-approved` to the phase PR `phase/9-writing-lab` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, including the HTTP e2e and browser suites, merge it and tag `v0.9.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, follow "If the phase PR's head changes after this" in section 3, then label again. A failed browser test uploads its trace and screenshot as the `playwright-test-results` artifact.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.9.0`) and that Vercel's production deployment of the merge commit is Ready.

Remove the extra checkout when you are done, from the main one: `git -c core.longpaths=true worktree remove ../lexora-release`.

## 5. Smoke test after the deploy

Use a real account on the production site, in Chrome. Delete the attempts you make at the end.

- [ ] The landing page, `/explore` and a language page load for a visitor, and `/home`, `/bank` and `/practice` load after signing in.
- [ ] `/writing` shows the dashboard with _Task 1 prompts_ and _Task 2 prompts_, and "No attempts yet".
- [ ] `/writing/task-1` lists 8 prompts and `/writing/task-2` lists 12; a topic filter narrows the list. No prompt says _Draft_.
- [ ] A Task 1 prompt shows its chart, table or diagram, with the question and the instructions.
- [ ] _Start an attempt_ on a prompt opens the attempt. Typing shows "Saving…", then "Saved"; the word count changes as you type.
- [ ] Reloading the page keeps the text. Starting the timer counts down; _Pause_ and _Reset_ work.
- [ ] `/writing/history` lists the attempt with its words and writing time, and it opens again from there.
- [ ] Copy the attempt's address. In a private window, signed in as another account (or signed out), it is a 404 page or the sign-in page, never the text.
- [ ] Deleting the attempt from the history asks "Delete this attempt?" first, then removes it.
- [ ] `/speaking` is still a placeholder with no question text.
- [ ] `LEXORA_SHOW_DRAFTS` isn't set in Vercel → Settings → Environment Variables.
- [ ] Signed out, in the browser console on the production domain (an address outside `APP_ORIGINS`, such as a Vercel alias, gets 403 instead): `fetch("/api/writing/attempts", { method: "POST", body: "{}" }).then((r) => r.status)` gives `401`.

## 6. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.8.0` deployment. It doesn't read the Writing tables, so no schema rollback is needed. After a rollback, Vercel stops putting new production deployments on the domain until you undo the rollback or promote a deployment.
- **Content:** nothing to roll back. `v0.8.0` doesn't read the published Writing and Speaking content, and an item that needs changing is corrected or retired in a content PR, never unpublished.
- **Learner data:** attempts written under `v0.9.0` stay in `writing_attempts`, owned by their learners, and come back with the next deployment. Don't delete them.

## 7. Release record

Filled in after the release: what actually happened, for the next runbook to learn from.
