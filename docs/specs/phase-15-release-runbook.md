# Phase 15 — Release runbook

Written: 23 December 2026 · For: the owner, releasing `phase/15-practice-types` to `main` (`v0.15.0`) · Specification: [phase-15-practice-types.md](phase-15-practice-types.md)

**This runbook is authoritative for the Phase 15 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**One migration, and a content import only if the worksheet changes content.**

- **Migration 0011** adds enum values only: `correction`, `term_choice`, `preposition_choice` and `register` to `review_exercise_type`, `option` to `answer_match`, and `term_choice` and `preposition_choice` to `practice_blank`. No table, column or row changes. Phase 15 writes these values when a learner answers a new exercise, so code deployed before the migration would fail those answers: **the migration comes first**. The running `v0.14.0` never writes them, so applying it early is safe.
- **Content:** Phase 15 changes no content and doesn't change the importer, so there is nothing to import, unless your worksheet review (section 1) leads to content changes. Then those changes are imported before the label (section 5).

Merging the phase PR into `main` deploys production (`vercel.json`), so sections 1–5 happen **before** you add `owner-approved`.

## 0. Prerequisite: Phase 14 is released

Phase 15's branch was cut from `phase/14-test-db-safety` and contains it, so `main` doesn't need to be merged into it after Phase 14's release. Releasing Phase 15 first would ship both phases as one release and skip `v0.14.0`. Don't start this runbook until all of these are true:

- [ ] PR #170 (`phase/14-test-db-safety` → `main`) is merged by CI and tagged `v0.14.0`, following its [runbook](phase-14-release-runbook.md).
- [ ] Vercel's production deployment is the `v0.14.0` merge commit, and its smoke test passed.

## 1. Read before you approve

- [ ] **The worksheet.** [phase-15-worksheet.md](phase-15-worksheet.md) lists every option set the new exercises can show: 66 _Choose the word_ sets, 120 _Choose the preposition_ sets and 41 _Which is more formal?_ pairs. Tick each item or reject it. Three pairs are flagged for a closer look: significant / big, major / big and advantage / pros and cons. Each rejection becomes a content PR into the phase branch (`practice.exclude` on the example, or an edit to the mistake or relation), and the worksheet is regenerated. **The release waits for this review.**
- [ ] **What learners will see.** Practice asks up to seven kinds of exercise in turn: the three from Phase 5, then _Correct the sentence_, _Choose the word_, _Choose the preposition_ and _Which is more formal?_. Practice also has the links _All due · Prepositions · Collocations_: a drill over the due meanings that have that kind of exercise. Nothing becomes due early, and there are no new limits.
- [ ] **What changes for existing learners.** A card's next exercise may change at the deploy, because each card now rotates through more exercises. A session open across the deploy gets one "This exercise changed" notice for that card and moves on. Answers, boxes and due dates are unchanged.
- [ ] **Wording by Claude Code.** The headings, keyboard hints and messages of the new exercises are in `src/learning/exercise-text.ts`; the drills' empty state reads "No preposition practice is due right now" (or collocation). Check that they say what you would say.

## 2. Check the branches (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/15-practice-types..origin/main             # only Phase 14's merge commit
git rev-parse origin/phase/15-practice-types                              # must equal the head commit on the phase PR
git diff --stat v0.14.0 origin/phase/15-practice-types -- drizzle/        # only drizzle/0011_practice_types.sql and drizzle/meta/
git diff --stat v0.14.0 origin/phase/15-practice-types -- content/items content/intents content/writing content/speaking content/sources.yaml   # the content data: nothing, unless the worksheet changed it
```

If the first command prints anything else, `main` has commits the phase lacks: bring them in through a `chore/` PR first. If the migrations differ from that list, stop and ask why. The last command leaves out `content/README.md`, which Phase 15 changed: it is documentation, not content the importer reads.

## 3. Check production and count learners' data (read-only)

In the Neon SQL editor, on the production branch's `neondb`. These only read. Keep the counts for section 7.

```sql
-- Migration history: the newest is 0010 (created_at 1797230398386).
select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1;

-- The new values aren't there yet.
select enum_range(null::review_exercise_type);   -- {term,preposition,mistake}
select enum_range(null::answer_match);           -- no 'option'
select enum_range(null::practice_blank);         -- {term,preposition}

select (select count(*) from users) as users,
       (select count(*) from saved_senses) as saved,
       (select count(*) from review_cards) as cards,
       (select count(*) from review_log) as answers,
       (select count(*) from writing_attempts) as writing,
       (select count(*) from speaking_attempts) as speaking,
       (select count(*) from drizzle.__drizzle_migrations) as migrations;
```

**Stop** if the newest migration isn't 0010, or if any new value is already there. Raise it before going further. Nothing should ever touch `drizzle.__drizzle_migrations` by hand.

## 4. Apply migration 0011 (owner-run)

You need, from Neon's Connect dialog on the **production** branch and the **`neondb`** database (the dialog may preselect a leftover test database; choose `neondb`):

- the **direct** connection string (`DATABASE_URL_UNPOOLED`, host without `-pooler`) and the **pooled** one (`DATABASE_URL`), each **without** `channel_binding=require` (postgres.js passes it to Postgres, which refuses it);
- Git Bash on Windows, or any Bash shell.

Read the strings with `read -rs`, so they stay out of the shell history and the terminal; never put them in `.env.local`, a file or a chat. `LEXORA_ALLOW_REMOTE_DB` must equal the direct URL's host exactly (README → Local-database guard); migrations and `content:import` accept it, and the tests never do. Before it connects, each command prints `host (database "<name>")`: check that it says `neondb`, and press Ctrl+C if it doesn't.

Use a separate, clean checkout of the phase PR's head, so nothing else in your working copy is disturbed:

```bash
git fetch origin
git worktree add --detach ../lexora-release origin/phase/15-practice-types
cd ../lexora-release
git rev-parse HEAD           # must equal the head commit shown on the phase PR
pnpm install --frozen-lockfile

read -rs DIRECT_URL   # paste the direct string, then Enter (nothing is shown)
read -rs POOLED_URL   # paste the pooled string, then Enter

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="$DIRECT_URL" \
DATABASE_URL="$POOLED_URL" \
pnpm db:migrate
```

The seven statements run in one transaction. Postgres allows `ALTER TYPE … ADD VALUE` there because nothing in the migration uses the new values. Then confirm, read-only:

```sql
select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1;   -- 1798002579927 (0011)
select enum_range(null::review_exercise_type);   -- {term,preposition,mistake,correction,term_choice,preposition_choice,register}
select enum_range(null::answer_match);           -- ends with option
select enum_range(null::practice_blank);         -- {term,preposition,term_choice,preposition_choice}
select count(*) from review_log;                 -- the same as in section 3
```

Production keeps running `v0.14.0` normally after this.

## 5. Import content (only if the worksheet changed it)

Skip this section if the last command in section 2 printed nothing. Otherwise, in the same checkout and shell, still before labelling:

```bash
git status --short content   # must print nothing

LEXORA_ALLOW_REMOTE_DB="<neon direct host>" \
DATABASE_URL_UNPOOLED="$DIRECT_URL" \
DATABASE_URL="$POOLED_URL" \
pnpm content:import
```

Expect `✓ imported release <n>: …`. The import validates first and writes in one transaction, so it either succeeds completely or changes nothing. If it prints `✓ the database already has this content; nothing to import`, this content is already there; the check below confirms it. It must come after section 4: `practice.exclude: [term_choice]` or `[preposition_choice]` is stored in the `practice_blank` type that 0011 extends. `v0.14.0` checks only for `term` and `preposition` there, so it serves the imported content unchanged.

Then confirm, read-only:

```sql
select id, git_sha, imported_at from content_releases order by id desc limit 1;   -- the phase PR's head commit
```

When you're done with sections 4 and 5, close the shell (the strings go with it) and remove the checkout: go back to your main checkout (`cd ../lexora`, or wherever it is), then run `git -c core.longpaths=true worktree remove ../lexora-release`.

### If the phase PR's head changes after this

A fix after section 4 (for example after a failed CI run in section 6) moves the head. Migration 0011 stays applied. If the new head changes content data, which the last command in section 2 shows, import again before labelling: repeat section 4's checkout, `pnpm install --frozen-lockfile` and `read -rs` steps at the new head (skipping `pnpm db:migrate`), then section 5.

## 6. Approve and deploy

Add `owner-approved` to the phase PR `phase/15-practice-types` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.15.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again (see "If the phase PR's head changes after this").
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.15.0`) and that Vercel's production deployment of the merge commit is Ready.

## 7. Smoke test after the deploy

Use a real account on the production site, with the browser's console open: no message may mention **Content Security Policy**.

- [ ] **Unchanged:** the landing page loads signed out, a search finds language, and Home, the Writing Lab and the Speaking Lab load.
- [ ] **Practice:** save `significant` (having a real effect) and answer its first review. Over the next reviews it asks _Which is correct?_, then _Correct the sentence_, _Choose the word_ and _Which is more formal?_. Reviews come days apart, so this one is checked by the automated tests; on production, answer whatever it asks and see the bank and Home change.
- [ ] **Drills:** _Prepositions_ and _Collocations_ open; each shows its due meanings or "No … practice is due right now". _All due_ goes back.
- [ ] **Keyboard:** on a choice, 1 and 2 choose; Enter continues.
- [ ] **Data check,** read-only in Neon: the counts from section 3 are the same or higher, by what you just did, and

  ```sql
  select exercise_type, answer_match, count(*) from review_log
   where user_id = (select id from users where email = '<your email>')
     and reviewed_at > now() - interval '1 hour'
   group by 1, 2;   -- your own answers in the last hour
  ```

- [ ] Remove the test meaning afterwards, if it was only for the test.

## 8. Rollback

Use Vercel Instant Rollback to the `v0.14.0` deployment. Leave migration 0011 in place: enum values can't be removed without rebuilding the types, `v0.14.0` never writes them, and it reads rows that have them as text (spec §4). A card whose last answer was a new exercise asks its rotation's exercise under `v0.14.0`.

## 9. Release record (23 December 2026)

- **PR:** #186, head `8698508`. The owner added `owner-approved`; CI verified it and merged it at 14:43 UTC as `05b8bb6`, tagged `v0.15.0`. Phase 14 (#170, `v0.14.0`) was merged just before it.
- **Deployment:** Vercel's production deployment of `05b8bb6` was Ready at 14:48 UTC.
- **Migration 0011:** applied to `neondb` by the owner **after** the deployment, not before the label as section 4 asks. The exact time wasn't recorded.
- **Content:** no import.

**What didn't follow the runbook:**

- The label came before migration 0011. Between the deployment (14:48 UTC) and the migration, answering _Correct the sentence_, _Choose the word_, _Choose the preposition_ or _Which is more formal?_ would have failed, because production couldn't store those values. Whether a learner met this hasn't been checked; Vercel's runtime errors for `/api/review/answers` in that window would show it.
- The label came before the worksheet review (section 1). The review is still open; a rejection becomes a content PR and an import.
- The counts in sections 3 and 7 weren't taken. The owner will run the read-only `counts` command (P16.1) later. With no counts from before the release, it can show the current state but not prove that nothing changed; the migration only adds enum values.

**Checked afterwards:** a _Correct the sentence_ exercise was answered on the live site and saved ("Correct · Next review in 3 days"). Production can store that answer only with 0011, so the migration is in place.

**Lesson:** the label releases at once. [WORKFLOW.md → Merge checkpoint](../WORKFLOW.md#merge-checkpoint) now says so.
