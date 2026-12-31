# Phase 32 — Release runbook

Written: 31 December 2026 · For: the owner, releasing `phase/32-passage-language` to `main` (`v0.32.0`)

**This runbook is authoritative for the Phase 32 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**The order is: migration, label, import.**

- **Migration 0017** adds one column, `expressions`, to `reading_passages`, empty by default. It changes no learner data, and the running `v0.31.0` ignores it, so applying it early is safe.
- **The import** fills the column with the 24 links. It runs last, from the new tag. Until then a checked attempt looks as it does today.
- **If the label comes first by mistake,** no Reading attempt opens until the migration has run: its page says that it isn't available right now. Saved answers are safe, and the rest of the site works.

## 1. Read before you approve

- [ ] **The 24 links.** You approved all of them ([worksheet](phase-32-content-review.md)). They can be changed or removed later through a content PR and an import.
- [ ] **What learners will see.** After checking a passage, "Useful expressions from this passage" below the questions: each expression with its meaning, its sentence, a link to its language page, "Show in the passage" and a save button. Attempts checked before this release show it too.
- [ ] **What it doesn't do.** Nothing shows before checking. A saved expression goes to the bank with its meaning, not with the passage's sentence.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/32-passage-language..origin/main   # must print nothing
git rev-parse origin/phase/32-passage-language                    # must equal the head commit on the phase PR
git diff --stat v0.31.0 origin/phase/32-passage-language -- drizzle/ package.json pnpm-lock.yaml   # only 0017_passage_expressions.sql and drizzle/meta/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Run the migration (owner-run, before the label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/32-passage-language
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/32-passage-language
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

- [ ] `counts` lists one pending migration, `0017_passage_expressions`. **Stop** if it lists any other. Keep its totals for section 6.
- [ ] `migrate` ends with "Pending: none".

## 4. Approve and merge

Add `owner-approved` to the phase PR `phase/32-passage-language` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.32.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.32.0` exists: the import uses it.

## 5. Import the content (owner-run, after the merge)

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.32.0
```

- [ ] It prints `✓ imported release <n>: …` with `3 readingPassages`, the same totals as last time: the links don't have a total of their own. If it prints "nothing to import", this content is already there. If it stops before printing a result, run it again.

## 6. Smoke test

Signed in on the production site:

- [ ] **The list:** open a checked attempt, or check a new one. The link beside the score leads to eight expressions.
- [ ] **In the passage:** "Show in the passage" highlights the words, and "Back to …" returns to the same place. Try it on a phone too.
- [ ] **Saving:** save one, and find it in the Language bank.
- [ ] **Before checking:** a new, unchecked attempt shows no list.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between. It shows 18 migrations.

## 7. Rollback

Use Vercel Instant Rollback to the `v0.31.0` deployment. Leave the column in place: older versions ignore it. To take a link away, don't roll back: remove it through a content PR and import again.

## What was rehearsed

On 31 December 2026, on a scratch database: `v0.31.0` migrated and imported, with one attempt; then this branch's migration and import. One migration was applied, each passage got its eight links, the attempt stayed, and the passages' text and questions were identical before and after. A second import found nothing to do.

## 8. Release record (31 December 2026)

Recorded by Claude Code from GitHub, Vercel and the live site.

- **Migration: not confirmed yet.** It should have run before the label. Claude Code can't see production's database.
- **Label and merge.** The owner added `owner-approved` to PR #274 (head `7259b56`) at 21:01 UTC. CI ran every check, merged it as `e5f2168` at 21:16 UTC and tagged `v0.32.0`, which points at the merge commit.
- **Deploy.** Vercel's production deployment of `e5f2168` was ready at 21:17 UTC. Signed out, the landing page, Explore, Sign-in and the page of "rely on" load, and `/reading` asks for a sign-in.
- **Content import: not confirmed yet.** Until it runs, a checked passage shows no useful expressions. If the owner follows the combined release steps, one import at the end covers this phase too.
- **Not checked yet:** the smoke test in section 6.
