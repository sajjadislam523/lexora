# Phase 18 — Release runbook

Written: 24 December 2026 · For: the owner, releasing `phase/18-task-2-practice` to `main` (`v0.18.0`)

**This runbook is authoritative for the Phase 18 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**One migration and one content import, both before the label.**

- **Migration 0012** adds an empty `essay_type` column to `writing_prompts`. It changes no existing value. The new code reads that column, so **deploying before the migration would break the Writing Lab**. The running `v0.17.0` ignores it, so applying it early is safe.
- **The import** adds 12 new Task 2 questions, fills in the essay type of the 12 existing ones, and stores six more questions as hidden drafts. The running `v0.17.0` shows the new questions as soon as they are imported; the essay-type filter comes with the deploy.

## 1. Read before you approve

- [ ] **Publishing is one-way.** You approved the 12 questions without reading them one by one ([worksheet](phase-18-content-review.md)). After the import they can be corrected or retired, but not deleted. If you want to read them first, do it now.
- [ ] **What learners will see.** 24 Task 2 questions instead of 12, a row of essay types above the topics on the Task 2 page, and the type on each question ("Opinion · Health · Beginner"). Fewer two-part questions (3) than opinion ones (6), until you approve the drafts.
- [ ] **What they won't notice.** The browser console no longer reports a blocked `eval` on Sign-in, Sign-up, Explore, Finder and Settings.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/18-task-2-practice..origin/main    # nothing
git rev-parse origin/phase/18-task-2-practice                     # must equal the head commit on the phase PR
git diff --stat v0.17.0 origin/phase/18-task-2-practice -- drizzle/ package.json pnpm-lock.yaml   # only drizzle/0012_writing_prompt_essay_type.sql and drizzle/meta/
git diff --stat v0.17.0 origin/phase/18-task-2-practice -- content/   # content/README.md and 30 files in content/writing/prompts/
```

If the first command prints anything, `main` has commits the phase lacks: bring them in through a `chore/` PR first. If a list differs, stop and ask why.

## 3. Prepare production (owner-run)

In Git Bash, in the repository on your computer. Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

```bash
bash scripts/production-db.sh counts  --ref origin/phase/18-task-2-practice   # read-only: keep the totals for section 5
bash scripts/production-db.sh migrate --ref origin/phase/18-task-2-practice
bash scripts/production-db.sh import  --ref origin/phase/18-task-2-practice
```

- [ ] `counts` lists one pending migration, `0012_writing_prompt_essay_type`. **Stop** if it lists any other.
- [ ] `migrate` ends with "Pending: none".
- [ ] `import` prints `✓ imported release <n>: …` with `38 writingPrompts`. If it prints "nothing to import", this content is already there.

Then, in the Neon SQL editor on the same database, read-only:

```sql
select status, essay_type, count(*) from writing_prompts
 where task_type = 'task_2' group by 1, 2 order by 1, 2;
-- draft: benefits_drawbacks 1, problems_solutions 2, two_part 3
-- published: opinion 6, discussion 6, benefits_drawbacks 5, problems_solutions 4, two_part 3
```

No row may have an empty `essay_type`.

**If the phase PR's head changes after this**, run `import` again before labelling. It does nothing if the content is the same.

## 4. Approve and deploy

Add `owner-approved` to the phase PR `phase/18-task-2-practice` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.18.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again. If the fix touched `drizzle/`, run section 3's `migrate` first; if it touched `content/`, its `import`.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.18.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 5. Smoke test after the deploy

Signed in on the production site, with the browser's console open: no message may mention **Content Security Policy**, this time on Sign-in, Sign-up, Explore, Finder and Settings too.

- [ ] **Filter:** open the Writing Lab, then Task 2. _All types_ says 24. Choose _Opinion_, then a topic: the numbers match the questions shown, and both choices stay marked.
- [ ] **A new question:** open one, for example "Exercise during the working day". It shows "Opinion · Health · Beginner". Start an attempt, write a line, reload: the line is still there. Delete the attempt afterwards.
- [ ] **Drafts stay hidden:** `/writing/prompts/task-2-canteen-food-waste` says the page isn't found.
- [ ] **Unchanged:** Task 1 has no essay types; a review can be answered.
- [ ] **On your phone:** the Task 2 page doesn't scroll sideways.
- [ ] **Data check:** `bash scripts/production-db.sh counts` shows the same totals as in section 3 or higher, and one more migration.

## 6. Rollback

Use Vercel Instant Rollback to the `v0.17.0` deployment. Leave the migration and the content in place: `v0.17.0` ignores the new column and shows the new questions without their type. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

To take one question away from learners, set it to `status: retired` through a content PR and import again.

## 7. Release record (24 December 2026)

Recorded by Claude Code from GitHub, Vercel's deployment status, the live site and the owner's own command output.

- **Database.** The owner ran the migration and the import and said so. Their `status` output, sent at 13:48 UTC, before the merge, shows 13 migrations applied, the newest `0012_writing_prompt_essay_type`, and none pending. The exact times, the import's own output and the `counts` totals weren't recorded, so nothing here proves that the learner totals are unchanged; the migration only adds a column.
- **Label and merge.** The owner added `owner-approved` to PR #208 (head `8b1df57`) at 13:42 UTC. CI ran every check, merged it as `5f2cb54` at 13:50 UTC and tagged `v0.18.0`, which points at the merge commit.
- **Deploy.** Vercel reported its production deployment of `5f2cb54` as successful at 13:51 UTC.
- **Checked signed out:** the landing page, Sign-in, Sign-up and Explore load with no console error or policy violation, and an unknown page answers 404.
- **Checked signed in** by another Claude session for the owner: Task 2 shows 24 questions, by type 6 opinion, 6 discussion, 5 benefits and drawbacks, 4 problems and solutions and 3 two-part, as section 3 expects. That also confirms the import.
- **Not checked yet:** the rest of section 5, that is, writing in a new question, a hidden draft's address, Task 1, a review, Finder's and Settings' consoles, a phone, and the data check.
