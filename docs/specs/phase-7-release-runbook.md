# Phase 7 — Production release runbook

Written: 5 December 2026 · For: the owner, releasing `phase/7-learning-intelligence` to `main` (`v0.7.0`) · Audit: the phase PR's description (final integration audit, 5 December 2026)

**This runbook is authoritative for the Phase 7 release.** Every command in it is owner-run. Claude Code never runs them, never connects to Neon and never labels the phase PR. Follow the sections in order; don't skip ahead.

Phase 7 (Learning Intelligence) adds one migration and needs one content import:

- **Migration 0008** adds `senses.has_exercise`, a nullable boolean. Phase 7 reads it in the due queue, which Practice and Home share, and in Home's latest saves. Code deployed before the migration would make Practice and Home fail, so the migration comes first. The running `v0.6.0` ignores the column, so applying it early is safe.
- **The content import** sets `has_exercise` for every sense. The content is the same as Phase 6's, but the importer's version changed (`IMPORTER_VERSION` 3), and the version is part of the content checksum. So the import runs again rather than printing "nothing to import". Until it runs, Phase 7 still gives correct results by reading each sense's content instead of the flag, but Home is slower.

Merging the phase PR into `main` deploys production (`vercel.json`). So sections 2–4 happen **before** you add `owner-approved`.

## 0. Prerequisite: Phase 6 is released

Phase 7's branch already contains Phase 6 (PR #60). Releasing Phase 7 first would ship both phases as one release and skip `v0.6.0`. Don't start this runbook until all of these are true:

- [ ] PR #61 (`phase/6-content-coverage` → `main`) is merged by CI and tagged `v0.6.0`.
- [ ] The Phase 6 content was imported into Neon from `848c9d2`, as PR #61 describes.
- [ ] Vercel's production deployment is the `v0.6.0` merge commit, and its smoke test passed.

## 1. What you need

- The Neon console for the Lexora project, and the Vercel project's environment variables.
- A clean checkout of this repository with dependencies installed (`pnpm install --frozen-lockfile`).
- For each Neon command, the **direct** connection string (`DATABASE_URL_UNPOOLED`, host without `-pooler`) and the **pooled** one (`DATABASE_URL`). Paste them only into the one shell command that needs them; never into `.env.local`, a file or a chat.

`LEXORA_ALLOW_REMOTE_DB` must equal the direct URL's host exactly (`scripts/database-target.ts`, README → Local-database guard). Without it, every command below refuses to run.

## 2. Check the branches and production (read-only)

1. Branches. Every command only reads:

   ```bash
   git fetch origin --tags
   git rev-parse v0.6.0^{commit}                                                   # the #61 merge commit
   git merge-base --is-ancestor v0.6.0 origin/main && echo "v0.6.0 is on main"
   git merge-base --is-ancestor origin/phase/6-content-coverage origin/phase/7-learning-intelligence && echo "Phase 7 contains Phase 6"
   git log --oneline origin/phase/7-learning-intelligence..origin/main               # expect only #61's merge commit
   git diff --stat origin/main...origin/phase/7-learning-intelligence | tail -1      # Phase 7's changes only
   ```

   If `main` has anything besides #61's merge commit that Phase 7 lacks, stop. Bring `main` into the phase branch through a `chore/` PR first (docs/WORKFLOW.md), then start again here.

2. Production database. In the Neon SQL editor, on the **production** branch. These only read:

   ```sql
   -- Migration history: expect 8 rows (0000–0007), the newest 0007.
   select hash, created_at from drizzle.__drizzle_migrations order by created_at desc limit 2;
   --   2759dc0d1b20936cc02e6c278f9110de710f415fce0020ddb4a99cab89edd45e  1792654408285  (0007)

   -- 0008 not applied yet: expect 0 rows.
   select column_name from information_schema.columns
    where table_name = 'senses' and column_name = 'has_exercise';

   -- The Phase 6 import is the latest content release: git_sha starts 848c9d2.
   select id, git_sha, imported_at from content_releases order by id desc limit 1;
   ```

   **Stop** if the latest migration isn't 0007, if `has_exercise` already exists without a 0008 row, or if the latest content release isn't from `848c9d2`. Raise it before going further. Nothing should ever touch `drizzle.__drizzle_migrations` by hand.

## 3. Apply migration 0008 (owner-run)

From the repository, at the phase PR's head commit:

```bash
git fetch origin
git checkout --detach origin/phase/7-learning-intelligence
git rev-parse HEAD   # must equal the head commit shown on the phase PR
git status --short   # must print nothing except your own untracked notes

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="<neon direct url>" \
DATABASE_URL="<neon pooled url>" \
pnpm db:migrate
```

Then confirm, read-only:

```sql
select hash, created_at from drizzle.__drizzle_migrations order by created_at desc limit 1;
-- expect: a561a39578dfb43992f40e2bb726f8b2e3f6e728df41c0b763c62298b715bed5  1796237700262  (0008)
select count(*), count(has_exercise) from senses;   -- expect 442 | 0 (the column exists, nothing set yet)
```

Production keeps running `v0.6.0` normally after this.

## 4. Import the content (owner-run)

From the same commit, still before labelling:

```bash
git status --short content   # must print nothing

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="<neon direct url>" \
DATABASE_URL="<neon pooled url>" \
pnpm content:import
```

Expect `✓ imported release <n>: …`. The import validates first and writes in one transaction, so it either succeeds completely or changes nothing. It refuses unsafe changes (README → Production, step 4). The content rows are the same as Phase 6's; only `has_exercise` is new. `v0.6.0` ignores it, so this is safe while it serves.

If it prints `nothing to import`, a version-3 import has already run. Check the counts below: if they match, carry on; if not, stop and raise it. If the import fails because the `has_exercise` column doesn't exist, section 3 didn't apply. Nothing was imported; go back to section 3.

Then confirm, read-only:

```sql
select count(*) filter (where status = 'published') from language_items;             -- 420
select count(*) filter (where status = 'published'),
       count(*) filter (where has_exercise),
       count(*) filter (where has_exercise is null)
  from senses;                                                                        -- 442 | 442 | 0
select count(*) from examples;                                                        -- 986
select count(*) from mistakes;                                                        -- 257
select id, git_sha, imported_at from content_releases order by id desc limit 1;      -- the phase PR's head commit
```

## 5. Approve and deploy

Add `owner-approved` to the phase PR `phase/7-learning-intelligence` → `main`. CI runs the full suite again on that exact commit, merges it, tags `v0.7.0`, and Vercel deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again.
- After the merge, confirm the tag exists (`git fetch --tags && git rev-parse v0.7.0`) and that Vercel's production deployment of the merge commit is Ready.

## 6. Smoke test after the deploy

Use a real account on the production site. Where a step needs a database check, run the read-only query in the Neon SQL editor.

### Unchanged from `v0.6.0`

- [ ] The landing page, `/explore` (an ordinary search and a gap query) and a language page load for a visitor.
- [ ] Signing in works, and _Save_ on a language page says the meaning is ready to review.

### Language bank (7.1, 7.2)

- [ ] `/bank` shows the filter links All, New, Learning, Known and Due, each with its count.
- [ ] Each one filters (`/bank?show=due`, …), and its count matches the rows shown.
- [ ] A new save shows as New. After an answer, its row shows its stage and an observed reason, such as "Missed last time.".

### Practice (7.3)

- [ ] `/practice` shows due meanings only, each with a reason caption ("Not practised yet.", "Due for review.", "Missed last time.").
- [ ] A correct answer says "Next review in 1 day", and the meaning doesn't come back to Practice until it's due.
- [ ] Revisiting `/practice` with nothing due says "Nothing is due right now", and when the next review is.

### Home (7.4)

- [ ] "Your next session" gives the number ready, and its reasons match the captions Practice shows for its first five.
- [ ] The bank line's counts equal the bank's chips, and each opens that filter.
- [ ] There are no Quick actions, and no way to review anything before it's due; the only review action opens `/practice`.
- [ ] Caught up: Home says "Nothing is due right now." and names the next review.

### Mistake-focused practice (7.5)

This takes several days, because each answer has to wait until its review is due.

- [ ] Give the same wrong answer on the same meaning twice within 30 days, each time when it's due. The feedback says you've made this mistake twice, and Home and the bank list it.
- [ ] When the meaning is next due, Practice shows it captioned "A mistake you’ve made more than once.", in the exercise where the mistake was last made.
- [ ] Two correct answers on it, each when due, resolve it: it leaves Home's and the bank's mistakes, and the meaning goes back to its usual exercises.

### Security and timing

- [ ] Signed out, in the browser console on the production site: `fetch("/api/review/answers", { method: "POST", body: "{}" }).then((r) => r.status)` gives `401`. A request with no `Origin` header gets `403` first, by design.
- [ ] Production performance hasn't been measured before. In DevTools → Network, reload `/home` and `/practice` a few times while signed in, and note the document's response time. Or use Vercel Observability for those routes. Record the figures on the phase PR. The 50 ms Home budget is a local database measurement, not a production figure.

## 7. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.6.0` deployment. Migration 0008 only adds a nullable column, and `v0.6.0` ignores it, so no schema rollback is needed and none is provided.
- **Content:** nothing to roll back. The content is the same as `v0.6.0`'s; only the `has_exercise` flag is new.
- **Learner data:** Phase 7 stores nothing new for learners. Saves, cards and answers are written the same way as in `v0.6.0`.
- **Never** drop the column, reset branches or edit `drizzle.__drizzle_migrations` to roll back. A later redeploy would need the column, and editing migration history breaks every future migration.
