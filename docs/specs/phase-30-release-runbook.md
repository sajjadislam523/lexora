# Phase 30 — Release runbook

Written: 29 December 2026 · For: the owner, releasing `phase/30-last-speaking-answers` to `main` (`v0.30.0`)

**This runbook is authoritative for the Phase 30 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**No migration, and the import comes last.** Label the PR, wait for the merge, then import. Until the import, the 15 questions keep saying "No model answer for this question yet."

## 1. Read before you approve

- [ ] **The 15 answers.** You approved all of them ([worksheet](phase-30-content-review.md)). Once imported, an answer can be corrected or retired, but not deleted or turned back into a draft.
- [ ] **What learners will see.** All 35 Speaking questions have a model answer at the end of a saved attempt. The page itself doesn't change.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/30-last-speaking-answers..origin/main   # must print nothing
git rev-parse origin/phase/30-last-speaking-answers                    # must equal the head commit on the phase PR
git diff --stat v0.29.0 origin/phase/30-last-speaking-answers -- src/ drizzle/ package.json pnpm-lock.yaml   # must print nothing
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Approve and merge

Add `owner-approved` to the phase PR `phase/30-last-speaking-answers` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.30.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.30.0` exists: the import uses it.

## 4. Import the content (owner-run, after the merge)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref v0.30.0
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.30.0
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `import` also asks you to type `neondb` before it changes anything.

- [ ] `counts` lists no pending migration. **Stop** if it lists any.
- [ ] `import` prints `✓ imported release <n>: …` with `35 speakingModelAnswers`. If it prints "nothing to import", this content is already there. If it stops before printing a result, run it again.

## 5. Smoke test

Signed in on the production site:

- [ ] In Speaking Part 1, open "Which app on your phone would you find hardest to live without?" and save an attempt. Its page ends with a model answer that opens, with notes below it. Try it on a phone, then delete the attempt.
- [ ] Do the same with the Part 2 card about a job you would like to try for one week.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 6. Rollback

The code doesn't change, so a Vercel rollback isn't needed for the answers. To take one away, retire it through a content PR and import again.

## 7. Release record (29 December 2026)

Recorded by Claude Code from GitHub, Vercel, the live site, the owner's word that the import is done, and a message from another Claude session, which read production's database and tried the live site.

- **Label and merge.** The owner added `owner-approved` to PR #257 (head `db3a987`) at 18:33 UTC. CI ran every check, merged it as `2eed53b` at 18:44 UTC and tagged `v0.30.0`, which points at the merge commit.
- **Deploy.** Vercel's production deployment of `2eed53b` was ready when checked a few minutes later.
- **Content import: finished.** The owner reported it done. The other session found release 19 in production's `content_releases` table, imported at 18:52 UTC with 35 Speaking model answers (20 before) for 35 Speaking questions, 17 Writing model answers and 276 mistakes. No migration was pending.
- **Checked signed out:** the landing page, Explore, Sign-in and the page of "rely on" load, and `/speaking` asks for a sign-in.
- **Runtime errors.** Vercel showed none in the hour before the check, which was before the import.
- **Signed-in desktop check: reported as passed.** The other session saved an attempt at "Which app on your phone would you find hardest to live without?" on the live site, in the owner's Chrome. Its page showed "Model answers", which opened with the answer and its six notes. That session then deleted the attempt.
- **Not checked yet:** the other 14 new answers on the live site, including the Part 2 card in section 5, a phone, and the second `counts` run.
