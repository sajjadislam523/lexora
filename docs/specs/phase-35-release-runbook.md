# Phase 35 — Release runbook

Written: 31 December 2026 · For: the owner, releasing `phase/35-full-reading-practice` to `main` (`v0.35.0`)

> **A shorter way.** If Phases 32 to 34 are still unreleased, all four can go out with one migration run and one import: see [release-phases-32-35.md](release-phases-32-35.md). This page describes releasing Phase 35 by itself, after `v0.34.0`.

**Every step here is owner-run,** except the first in section 2. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**Phases 32, 33 and 34 come first,** with their migrations, labels and imports.

**The order is: migration, label, import.**

- **The migration** (`0019_reading_tests`) adds two empty tables and two empty columns. It changes no learner data, and `v0.34.0` ignores it.
- **The import** adds the three passages and the practice, from the new tag.
- **Don't import before the label.** The older version would list the three passages in the ordinary list, where learners could read them before the practice.

## 1. Read before you approve

- [ ] **The three passages.** You approved all of them ([worksheet](phase-35-content-review.md)). Once imported, a passage can be corrected or retired, but not deleted, and the practice always keeps the same three.
- [ ] **The clock** starts when the learner presses Start and can't be paused. At 60 minutes nothing locks: the result shows the score within the time and the score at the end.
- [ ] **No band** is shown.
- [ ] **One practice counts as one attempt** in the history, Progress and Home.

## 2. Bring the branch up to date (Claude Code, after `v0.34.0`)

Claude Code merges `main` into the phase branch and opens the phase PR. Then check, read-only:

```bash
git fetch origin --tags
git log --oneline origin/phase/35-full-reading-practice..origin/main   # must print nothing
git rev-parse origin/phase/35-full-reading-practice                    # must equal the head commit on the phase PR
git diff --stat v0.34.0 origin/phase/35-full-reading-practice -- content/ drizzle/ package.json pnpm-lock.yaml   # only content/README.md, four files under content/reading/, and 0019 with its two files in drizzle/meta/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Run the migration (owner-run, before the label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/35-full-reading-practice
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/35-full-reading-practice
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` also asks you to type `neondb` before it changes anything.

- [ ] `counts` lists one pending migration, `0019_reading_tests`. **Stop** if it lists any other: an earlier phase isn't finished. Keep its totals for section 6.
- [ ] `migrate` ends with "Pending: none".

## 4. Approve and merge

Add `owner-approved` to the phase PR `phase/35-full-reading-practice` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.35.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.35.0` exists and Vercel shows the deployment as ready: the import must not come first.

## 5. Import the content (owner-run, after the deployment)

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.35.0
```

It asks for the connection string again, and for you to type `neondb` before it changes anything.

- [ ] It prints `✓ imported release <n>: …` with `8 readingPassages, 1 readingTests`. If it prints "nothing to import", this content is already there. If it stops before printing a result, run it again.

## 6. Smoke test

Signed in on the production site, on a phone if you can:

- [ ] **The Reading Lab** offers "Full practice 1". Its list still shows five passages, without the three of the practice.
- [ ] **Start it.** The clock runs from 60:00, and the questions are numbered 1 to 40 across the three passages.
- [ ] **Answer a few questions and reload the page.** The answers are still there, and the clock has gone on.
- [ ] **Home** leads back to the unfinished practice.
- [ ] **Hand it in.** The page names the empty questions first. Then it shows the score out of 40, by passage and by question type, and each passage opens with its reasons and useful expressions. Passage 3 says "An opinion piece".
- [ ] **The history** shows it as one line. Delete it there if it was only a test.
- [ ] **Data:** run `counts` again, with `--ref v0.35.0`. It shows 20 migrations. Accounts, saved meanings and review cards are the same as in section 3, apart from what people did in between.

## 7. Rollback

Use Vercel Instant Rollback to the `v0.34.0` deployment. The migration can stay.

- **Before the import,** that is all.
- **After the import,** the older version lists the three passages of the practice like any other. It shows a learner's practice as three separate attempts, and an unfinished one can be checked passage by passage there.
- **No answer is lost.** When a version from `v0.35.0` on is back, the practices are whole again and an unfinished one can still be handed in.

## What was rehearsed

On 31 December 2026, on a scratch database: Phase 34's code migrated, imported and running, with attempts made through its site; then this branch.

- One migration was pending, and 20 were applied after it. Phase 34's site went on working on the migrated database, and this branch's site worked before the import, without a practice on offer.
- The import made a new release with 8 Reading passages and 1 test, and a second import found nothing to do. The older attempts opened with the same scores.
- A practice with every answer from the key was handed in and gave 40 of 40. The list showed five passages.
- The rollback was tried on the database of the [combined rehearsal](release-phases-32-35.md): Phase 34's site did what section 7 says. One passage of an unfinished practice was checked there. With this branch's site back, that practice was handed in and gave 40 of 40.
- **Not rehearsed:** `scripts/production-db.sh` itself, which runs only on your computer. Its migration and import are the same commands as in the rehearsal.
