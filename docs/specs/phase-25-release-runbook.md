# Phase 25 — Release runbook

Written: 27 December 2026 · For: the owner, releasing `phase/25-model-answers` to `main` (`v0.25.0`)

**This runbook is authoritative for the Phase 25 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**No migration, and the import comes last.** Label the PR, wait for the merge, then import. Learners see no new answer until the import.

**The number goes backwards.** `v0.26.0` went out first. This release is still `v0.25.0`, because CI names a tag after its phase. It contains everything in `v0.26.0`.

## 1. Read before you approve

- [ ] **Publishing is one-way.** You approved all nine answers ([worksheet](phase-25-content-review.md)). After the import they can be corrected or retired, but not deleted. Claude couldn't compare them with real test books.
- [ ] **What learners will see.** Nine more Writing prompts have a model answer, four in Task 1 and five in Task 2, so 17 of the 36 prompts have one. They look like the eight that are there now.
- [ ] **No code changes.** Only the nine answers and the documents.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/25-model-answers..origin/main   # must print nothing
git rev-parse origin/phase/25-model-answers                    # must equal the head commit on the phase PR
git diff --stat v0.26.0 origin/phase/25-model-answers -- src/ drizzle/ package.json pnpm-lock.yaml   # must print nothing
git diff --stat v0.26.0 origin/phase/25-model-answers -- content/   # 9 files in content/writing/model-answers/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code. If a list differs, stop and ask why.

## 3. Approve and merge

Add `owner-approved` to the phase PR `phase/25-model-answers` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.25.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- The import below uses the tag, so wait until `v0.25.0` exists. It doesn't depend on the deploy.

## 4. Import the content (owner-run, after the merge)

On your computer, in the repository. The commands need Bash. In Git Bash:

```bash
git fetch origin --tags
bash scripts/production-db.sh counts --ref v0.25.0   # read-only: keep the totals for section 5
bash scripts/production-db.sh import --ref v0.25.0
```

In PowerShell, call Git's Bash by its full path, because plain `bash` can open WSL instead:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref v0.25.0
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.25.0
```

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `import` also asks you to type `neondb` before it changes anything.

- [ ] `counts` lists no pending migration. **Stop** if it lists any.
- [ ] `import` prints `✓ imported release <n>: …` with `17 writingModelAnswers`. If it prints "nothing to import", this content is already there.

Then, in the Neon SQL editor on the same database, read-only:

```sql
select status, count(*) from writing_model_answers group by 1;   -- published 17
```

## 5. Smoke test

Signed in on the production site:

- [ ] **Task 1:** start an attempt on "Staff training by sector and firm size". Its page offers a model answer with notes; it opens.
- [ ] **A map:** the same on "A new use for an office roof".
- [ ] **Task 2:** the same on "Fewer buses to villages". Look at it once on a phone. Delete the three attempts afterwards.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 6. Rollback

The code is the same as `v0.26.0`, so rolling back a deployment changes nothing for learners. If an answer is wrong after the import, correct it, or set it to `status: retired`, through a content PR and a new import.

## 7. Release record (28 December 2026)

Recorded by Claude Code from GitHub, Vercel, the live site and a message from another Claude session.

- **Label and merge.** The owner added `owner-approved` to PR #240 (head `d586124`) at 19:32 UTC on 27 December. CI ran every check, merged it as `0032822` at 19:42 UTC and tagged `v0.25.0`, which points at the merge commit.
- **Deploy.** Vercel's production deployment of `0032822` was ready at 19:43 UTC.
- **Content import: finished, confirmed later on 28 December.** Production's `content_releases` table shows release 15 from commit `0032822`, imported at 06:07 UTC on 28 December with 17 model answers. Another Claude session read it with a read-only query on the owner's computer, and the owner asked for the result to be passed on.
- **Checked signed out:** the landing page, Sign-in and Explore load, and the Writing Lab sends a visitor to sign in. None of these shows whether the import worked: model answers are only visible to a signed-in learner.
- **Runtime errors.** Vercel shows none in the 12 hours up to this check.
- **Not checked yet:** section 5.
