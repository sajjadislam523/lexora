# Phase 20 — Release runbook

Written: 24 December 2026 · For: the owner, releasing `phase/20-task-1-maps` to `main` (`v0.20.0`)

**This runbook is authoritative for the Phase 20 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**No migration, and the import comes last.** This is the reverse of Phases 18 and 19:

1. Release Phase 19 completely ([its runbook](phase-19-release-runbook.md)).
2. Label this phase's PR and wait for the deploy.
3. Import the content.

`v0.19.0` can't draw a map, so **importing before the deploy would break the pages of the four new questions**. Between the deploy and the import, learners see only one difference: the Task 1 intro mentions maps.

## 1. Read before you approve

- [ ] **Phase 19 is live.** `v0.19.0` is deployed, with its migration and import done. This branch contains Phase 19: labelling it first would release both, and without migration 0013 Practice would break.
- [ ] **Publishing is one-way.** You approved the four questions ([worksheet with pictures](phase-20-content-review.md)). After the import they can be corrected or retired, but not deleted. Claude couldn't compare them with real test books.
- [ ] **What learners will see.** Task 1 has 12 questions instead of 8. Its intro now says "a chart, table, process or map". The four new ones show two maps, one above the other, and a table that says where things are.

## 2. Check the branch (read-only, after Phase 19 is merged)

```bash
git fetch origin --tags
git log --oneline --no-merges origin/phase/20-task-1-maps..origin/main   # nothing
git rev-parse origin/phase/20-task-1-maps                                # must equal the head commit on the phase PR
git diff --stat v0.19.0 origin/phase/20-task-1-maps -- drizzle/ package.json pnpm-lock.yaml   # nothing
git diff --stat v0.19.0 origin/phase/20-task-1-maps -- content/          # content/README.md and 4 files in content/writing/prompts/
```

If the second command prints anything, `main` has commits the phase lacks: bring them in through a `chore/` PR first. If a list differs, stop and ask why.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/20-task-1-maps` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.20.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.20.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is **Ready**. Don't import before that.

## 4. Import the content (owner-run, after the deploy)

In Git Bash, in the repository on your computer. Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `import` also asks you to type `neondb` before it changes anything.

```bash
bash scripts/production-db.sh counts --ref v0.20.0   # read-only: keep the totals for section 5
bash scripts/production-db.sh import --ref v0.20.0
```

- [ ] `counts` lists no pending migration. **Stop** if it lists any.
- [ ] `import` prints `✓ imported release <n>: …` with `42 writingPrompts`. If it prints "nothing to import", this content is already there.

Then, in the Neon SQL editor on the same database, read-only:

```sql
select status, count(*) from writing_prompts where visual ->> 'kind' = 'map' group by 1;   -- published 4
```

## 5. Smoke test

Signed in on the production site, with the browser's console open: no message may mention **Content Security Policy**.

- [ ] **Library:** the Writing Lab's Task 1 page shows 12 questions; four say "Maps".
- [ ] **A map:** open "A new use for an office roof". Both maps show, with every name readable, and _Show the data as a table_ opens. Look at it once in dark mode and once on a phone.
- [ ] **Writing:** start an attempt on it, write a line, reload: the line is still there. Delete the attempt afterwards.
- [ ] **Unchanged:** a line graph question still shows its graph; a review can be answered.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 6. Rollback

**Before the import:** use Vercel Instant Rollback to the `v0.19.0` deployment. Nothing else is needed.

**After the import** a rollback to `v0.19.0` leaves the four map questions in the library, and their pages, and any attempt on them, fail to open. Prefer a fix released forwards. If you must roll back, set the four prompts to `status: retired` through a content PR and import it, so that learners aren't offered them. Attempts already started on them still won't open until a version that draws maps is live again; their text is kept. Don't revert Phase 20 on `main`: the import needs its code.

Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

## 7. Release record (25 December 2026)

Recorded by Claude Code from GitHub, Vercel's deployment status, the live site and a report from another Claude session.

- **Label and merge.** The owner added `owner-approved` to PR #215 (head `4d2c6a2`) at 18:55 UTC on 24 December. CI ran every check, merged it as `9746f7e` at 19:04 UTC and tagged `v0.20.0`, which points at the merge commit.
- **Deploy.** Vercel reported its production deployment of `9746f7e` as successful at 19:07 UTC.
- **Content.** Another Claude session reported on 25 December, 14:37 UTC, that the owner had pasted the import's output there: it ran from `9746f7e` and ended with `imported release 10`, 420 items, 986 examples and 42 writingPrompts, as section 4 expects. When it ran, the `counts` output and the SQL check weren't recorded.
- **Checked signed out, before the import:** the landing page and Explore load, and the design-system page draws the sample map.
- **Checked signed in, after the import,** by another Claude session, which reported it on 25 December, 14:41 UTC: Task 1 shows 12 questions, four of them marked "Maps". All four open with both maps and every name readable, also at simulated widths of 375 and 320 px, with no page errors.
- **Not checked yet:** the maps on a real phone, and the rest of section 5.
