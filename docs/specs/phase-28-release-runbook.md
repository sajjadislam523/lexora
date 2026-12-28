# Phase 28 — Release runbook

Written: 28 December 2026 · For: the owner, releasing `phase/28-speaking-model-answers` to `main` (`v0.28.0`)

**This runbook is authoritative for the Phase 28 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**The order is: migration, label, import.**

- **Migration 0015** adds one empty table, `speaking_model_answers`. It changes no existing table, and the running `v0.27.0` ignores it, so applying it early is safe.
- **The import** adds the ten answers. It runs last, from the new tag.
- **If the label comes first by mistake,** the site still works: a saved Speaking attempt only says that its model answers couldn't be loaded, until the migration has run.

## 1. Read before you approve

- [ ] **The ten answers.** You approved all of them ([worksheet](phase-28-content-review.md)). Once imported, an answer can be corrected or retired, but not deleted or turned back into a draft.
- [ ] **What learners will see.** A saved Speaking attempt ends with "Model answers", closed at first. Ten of the 35 questions have one; the others say "No model answer for this question yet."
- [ ] **What it doesn't do.** No band is shown, because a text can't show fluency or pronunciation. There is no audio.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/28-speaking-model-answers..origin/main   # must print nothing
git rev-parse origin/phase/28-speaking-model-answers                    # must equal the head commit on the phase PR
git diff --stat v0.27.0 origin/phase/28-speaking-model-answers -- drizzle/ package.json pnpm-lock.yaml   # only 0015_speaking_model_answers.sql and drizzle/meta/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Run the migration (owner-run, before the label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/28-speaking-model-answers
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/28-speaking-model-answers
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

- [ ] `counts` lists one pending migration, `0015_speaking_model_answers`. **Stop** if it lists any other. Keep its totals for section 6.
- [ ] `migrate` ends with "Pending: none".

## 4. Approve and merge

Add `owner-approved` to the phase PR `phase/28-speaking-model-answers` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.28.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.28.0` exists: the import uses it.

## 5. Import the content (owner-run, after the merge)

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.28.0
```

- [ ] It prints `✓ imported release <n>: …` with `10 speakingModelAnswers`. If it prints "nothing to import", this content is already there.

## 6. Smoke test

Signed in on the production site:

- [ ] **With an answer:** in Speaking Part 1, open "How often do you cook a meal for yourself?" and save an attempt. Its page ends with a model answer that opens, with notes below it. The question's own page doesn't show it.
- [ ] **Without one:** an attempt at another question, such as one you saved before, says "No model answer for this question yet."
- [ ] Try the first one on a phone, then delete the test attempt.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 7. Rollback

Use Vercel Instant Rollback to the `v0.27.0` deployment. Leave the table and the answers in place: older versions ignore them. To take one answer away, don't roll back: retire it through a content PR and import again.

## 8. Release record (28 December 2026)

Recorded by Claude Code from GitHub, Vercel, the live site and a message from another Claude session, which read production's database with read-only queries.

- **Migration: before the label.** The owner ran it on their computer. At 19:18 UTC the other session found 16 migrations applied and the `speaking_model_answers` table in place.
- **Label and merge.** The owner added `owner-approved` to PR #249 (head `48f9253`) at 19:23 UTC. CI ran every check, merged it as `f730d8e` at 19:39 UTC and tagged `v0.28.0`, which points at the merge commit.
- **Deploy.** Vercel's production deployment of `f730d8e` was ready at 19:41 UTC and serves the production domain.
- **Content import: finished.** The owner's first try stopped with exit code 13 before it printed a result; the cause isn't known. The second try is release 17 from `f730d8e`, imported at 20:02 UTC with 10 Speaking model answers, 17 Writing model answers and 276 mistakes. All ten Speaking answers are published.
- **Checked signed out:** the landing page, Explore, Sign-in and the page of "rely on" load, and `/speaking` asks for a sign-in.
- **Runtime errors.** Vercel showed none in the hour up to the deploy check, shortly after 19:41 UTC.
- **Signed-in desktop check: reported as passed.** At about 20:11 UTC the other session tried "How often do you cook a meal for yourself?" on the live site, in the owner's Chrome with a test account. The question's page showed no model answer. A saved attempt, typed and without a recording, ended with "Model answers", closed at first, and opening it showed the answer, its highlights and all five notes. That session then deleted the attempt.
- **Not checked yet:** the other nine answers on the live site, an attempt at a question without a model answer, an attempt with a recording, a phone, and the second `counts` run.
