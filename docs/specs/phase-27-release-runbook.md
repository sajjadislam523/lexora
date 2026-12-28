# Phase 27 — Release runbook

Written: 28 December 2026 · For: the owner, releasing `phase/27-preposition-check` to `main` (`v0.27.0`)

**This runbook is authoritative for the Phase 27 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**No migration, and the import comes last.** Label the PR, wait for the merge, then import. Between the two, the check already shows the right preposition for the mistakes it knows today.

## 1. Read before you approve

- [ ] **The Phase 25 import is done.** This import also contains its nine model answers, so if that one didn't finish, this one completes it.
- [ ] **The 19 new mistakes.** You approved all of them ([worksheet](phase-27-content-review.md)). After the import they can be corrected. Treat their ids as permanent, because learners' answers refer to them.
- [ ] **What learners will see.** Both checks find more wrong prepositions and say how the word is used ("Preposition: depend on + noun"). The new mistakes also show on the words' pages, in the Finder and in Practice.
- [ ] **What it doesn't do.** It finds only mistakes Lexora knows. No person has read the word patterns, so a correct sentence may be flagged now and then. The learner can dismiss it; tell Claude Code, and the pattern is narrowed.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/27-preposition-check..origin/main   # must print nothing
git rev-parse origin/phase/27-preposition-check                    # must equal the head commit on the phase PR
git diff --stat v0.25.0 origin/phase/27-preposition-check -- drizzle/ package.json pnpm-lock.yaml   # must print nothing
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Approve and merge

Add `owner-approved` to the phase PR `phase/27-preposition-check` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.27.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.27.0` exists: the import uses it.

## 4. Import the content (owner-run, after the merge)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref v0.27.0
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.27.0
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `import` also asks you to type `neondb` before it changes anything.

- [ ] `counts` lists no pending migration. **Stop** if it lists any.
- [ ] `import` prints `✓ imported release <n>: …` with `276 mistakes` and `17 writingModelAnswers`. If it prints "nothing to import", this content is already there.

## 5. Smoke test

Signed in on the production site:

- [ ] **Writing:** start an attempt, write "Many people rely of their cars. It depends in the weather." and press _Check my writing_. Two mistakes show, each with a "Preposition:" line. Delete the attempt afterwards.
- [ ] **Speaking:** the same with _Check my transcript_, once on a phone.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 6. Rollback

Use Vercel Instant Rollback to the `v0.25.0` deployment. It works with the new content too: only the "Preposition:" line goes. If one mistake is flagged wrongly, don't roll back: narrow or remove its `check` through a content PR and import again.
