# Phase 33 — Release runbook

Written: 31 December 2026 · For: the owner, releasing `phase/33-reading-progress` to `main` (`v0.33.0`)

> **A shorter way.** Phases 32 to 34 can be released with one migration run and one import: see [release-phases-32-34.md](release-phases-32-34.md), which the owner chose on 31 December 2026. This page describes releasing the phase by itself.

**This runbook is authoritative for the Phase 33 release.** Every step in it is owner-run, except the first. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**Phase 32 comes first.** Finish [its runbook](phase-32-release-runbook.md) (migration 0017, label, import) before anything here.

**The order is: migration, label. There is no import.**

- **Migration 0018** adds one column, `elapsed_seconds`, to `reading_attempts`, 0 for every attempt there is. It changes no answers or scores, and the running `v0.32.0` ignores it, so applying it early is safe.
- **If the label comes first by mistake,** no Reading attempt opens or starts, and Progress says that it isn't available, until the migration has run. Saved answers are safe, and the rest of the site works.

## 1. Read before you approve

- [ ] **The timer.** A Reading attempt has an optional timer at the passage's suggested time. It never starts by itself, and it submits nothing when the time is up.
- [ ] **The time taken** shows with the score: in the result, in the history and in Progress. Attempts from before this release say "Not timed".
- [ ] **Progress** shows how many Reading attempts were started and checked, and the five latest results. No averages, percentages, bands or trends.
- [ ] **Home** leads back to an unfinished passage, when that is the latest unfinished work.
- [ ] **A limit.** Time run since the last saved answer is lost if the page is reloaded. The saved answers are safe.

## 2. Bring the branch up to date (Claude Code, after `v0.32.0`)

Claude Code merges `main` into the phase branch and opens the phase PR. Then check, read-only:

```bash
git fetch origin --tags
git log --oneline origin/phase/33-reading-progress..origin/main   # must print nothing
git rev-parse origin/phase/33-reading-progress                    # must equal the head commit on the phase PR
git diff --stat v0.32.0 origin/phase/33-reading-progress -- content/ drizzle/ package.json pnpm-lock.yaml   # only 0018_reading_time.sql and drizzle/meta/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Run the migration (owner-run, before the label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/33-reading-progress
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/33-reading-progress
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` also asks you to type `neondb` before it changes anything.

- [ ] `counts` lists one pending migration, `0018_reading_time`. **Stop** if it lists any other: with `0017_passage_expressions` in the list, Phase 32 isn't finished. Keep its totals for section 5.
- [ ] `migrate` ends with "Pending: none".

## 4. Approve and merge

Add `owner-approved` to the phase PR `phase/33-reading-progress` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.33.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.

## 5. Smoke test

Signed in on the production site, on a phone if you can:

- [ ] **The timer:** start an attempt and its timer, then switch between _Passage_ and _Questions_. The timer keeps running and stays in view.
- [ ] **Home:** answer one question, then open Home. It leads back to this passage.
- [ ] **The time:** check the answers. The result says "Timed for …" under the score, and the history and Progress show the same time.
- [ ] **An older attempt** still opens, and says "Not timed".
- [ ] **Writing:** its timer works as before.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between. It shows 19 migrations.

## 6. Rollback

Use Vercel Instant Rollback to the `v0.32.0` deployment. Leave the column in place: older versions ignore it. Someone timing an attempt in a page they already had open can't save there after a rollback, until they reload it. What they answered since the last save is lost then.

## What was rehearsed

On 31 December 2026, on a scratch database: Phase 32's code migrated, imported and running, with one open and one checked attempt made through it; then this branch's migration. One migration was applied, both attempts kept their answers and score with a time of 0, and an import found nothing to do. Phase 32's site then saved, checked and showed attempts on the migrated database, as it would between the migration and the label, or after a rollback.
