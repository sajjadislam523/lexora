# Phase 31 — Release runbook

Written: 30 December 2026 · For: the owner, releasing `phase/31-reading-lab` to `main` (`v0.31.0`)

**This runbook is authoritative for the Phase 31 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**The order is: migration, label, import.**

- **Migration 0016** adds two empty tables, `reading_passages` and `reading_attempts`, and two new kinds of rate limit. It changes no learner data, and the running `v0.30.0` ignores it, so applying it early is safe.
- **The import** adds the three passages. It runs last, from the new tag. Until then the Reading Lab says "No passages yet".
- **If the label comes first by mistake,** the rest of the site still works: only the Reading Lab says that its passages aren't available, until the migration has run.

## 1. Read before you approve

- [ ] **The three passages.** You approved all of them ([worksheet](phase-31-content-review.md)). Once imported, a passage can be corrected or retired, but not deleted or turned back into a draft.
- [ ] **What learners will see.** "Reading Lab" in the menu and on the landing page. A learner reads a passage, answers 13 questions, checks them once, and sees the score, the reasons and the proof in the passage. A history lists their attempts, and each can be deleted.
- [ ] **What it doesn't do.** No band, no timer, and nothing about reading in Progress or on Home yet.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/31-reading-lab..origin/main   # must print nothing
git rev-parse origin/phase/31-reading-lab                    # must equal the head commit on the phase PR
git diff --stat v0.30.0 origin/phase/31-reading-lab -- drizzle/ package.json pnpm-lock.yaml   # only 0016_reading_lab.sql and drizzle/meta/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Run the migration (owner-run, before the label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/31-reading-lab
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/31-reading-lab
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

- [ ] `counts` lists one pending migration, `0016_reading_lab`. **Stop** if it lists any other. Keep its totals for section 6.
- [ ] `migrate` ends with "Pending: none".

## 4. Approve and merge

Add `owner-approved` to the phase PR `phase/31-reading-lab` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.31.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.31.0` exists: the import uses it.

## 5. Import the content (owner-run, after the merge)

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.31.0
```

- [ ] It prints `✓ imported release <n>: …` with `3 readingPassages`. If it prints "nothing to import", this content is already there. If it stops before printing a result, run it again.

## 6. Smoke test

Signed in on the production site:

- [ ] **The lab:** "Reading Lab" in the menu lists three passages: railways and clocks, warm cities, and planting trees in the wrong place.
- [ ] **An attempt:** start one, answer a few questions, and reload the page. The answers are still there.
- [ ] **Checking:** "Check answers" names the empty questions first. The result shows the score, and "Show in the passage" highlights the proof. Try it on a phone too.
- [ ] **History:** the attempt is listed there. Delete it.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between. It shows 17 migrations.

## 7. Rollback

Use Vercel Instant Rollback to the `v0.30.0` deployment. Leave the tables in place: older versions ignore them. To take one passage away, don't roll back: retire it through a content PR and import again.
