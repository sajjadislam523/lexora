# Phase 34 — Release runbook

Written: 31 December 2026 · For: the owner, releasing `phase/34-question-types` to `main` (`v0.34.0`)

> **A shorter way.** Phases 32 to 34 can be released with one migration run and one import: see [release-phases-32-34.md](release-phases-32-34.md), which the owner chose on 31 December 2026. This page describes releasing the phase by itself.

**This runbook is authoritative for the Phase 34 release.** Every step in it is owner-run, except the first in section 2. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**Phases 32 and 33 come first.** Finish [Phase 32's runbook](phase-32-release-runbook.md) (migration 0017, label, import) and then [Phase 33's](phase-33-release-runbook.md) (migration 0018, label) before anything here.

**The order is: label, import. There is no migration.**

- **The import** adds the two new passages. It changes no learner data, and runs from the new tag. Until then the Reading Lab shows its three passages as before.
- **Don't import before the label.** The older version would list the new passages, but their pages wouldn't open.

## 1. Read before you approve

- [ ] **The two passages.** You approved both ([worksheet](phase-34-content-review.md)). Once imported, a passage can be corrected or retired, but not deleted or turned back into a draft.
- [ ] **Four more question types:** matching headings, matching information, summary completion, and Yes / No / Not Given.
- [ ] **Paragraph letters** show only beside a passage whose questions name a paragraph. The first three passages look the same as before.
- [ ] **"An opinion piece"** stands among the facts of the handwriting passage.

## 2. Bring the branch up to date (Claude Code, after `v0.33.0`)

Claude Code merges `main` into the phase branch and opens the phase PR. Then check, read-only:

```bash
git fetch origin --tags
git log --oneline origin/phase/34-question-types..origin/main   # must print nothing
git rev-parse origin/phase/34-question-types                    # must equal the head commit on the phase PR
git diff --stat v0.33.0 origin/phase/34-question-types -- content/ drizzle/ package.json pnpm-lock.yaml   # only content/README.md and two files in content/reading/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code.

## 3. Count what is there (owner-run, read-only)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/34-question-types
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

The command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file.

- [ ] It says "Pending: none". **Stop** if it lists a migration: Phase 32 or 33 isn't finished. Keep the totals for section 6.

## 4. Approve and merge

Add `owner-approved` to the phase PR `phase/34-question-types` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.34.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- Wait until the tag `v0.34.0` exists and Vercel shows the deployment as ready: the import must not come first.

## 5. Import the content (owner-run, after the deployment)

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.34.0
```

It asks for the connection string again, and for you to type `neondb` before it changes anything.

- [ ] It prints `✓ imported release <n>: …` with `5 readingPassages`. If it prints "nothing to import", this content is already there. If it stops before printing a result, run it again.

## 6. Smoke test

Signed in on the production site, on a phone if you can:

- [ ] **The list** shows five passages. The handwriting one says "An opinion piece".
- [ ] **Headings:** start the barcode passage and choose a heading from the list. _Read paragraph B_ opens that paragraph, and _Back to question 1_ returns.
- [ ] **The summary:** type a word into a gap and reload the page. The word and the heading are still there.
- [ ] **The result:** check the answers. Each question shows the right answer and a reason, and _Show in the passage_ highlights the proof.
- [ ] **The opinion piece:** its first five questions offer Yes, No and Not Given.
- [ ] **An older attempt** at one of the first three passages still opens.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as in section 3, apart from what people did in between.

## 7. Rollback

Use Vercel Instant Rollback to the `v0.33.0` deployment.

- **Before the import,** that is all: nothing else changed.
- **After the import,** the older version still lists the two new passages, but they and the attempts at them show an error page. The first three passages, the history, Progress and Home work. No answer is lost: the attempts open again when a version from `v0.34.0` on is back.
- **To take one passage away,** don't roll back: retire it through a content PR and import again.

## What was rehearsed

On 31 December 2026, on a scratch database: Phase 33's code migrated, imported and running, with one open and one checked attempt made through it; then this branch.

- No migration was pending (19 applied). The import made a new release with 5 Reading passages, and a second import found nothing to do.
- Both older attempts opened, with the same answers and score. New attempts at both new passages saved and were checked. With every answer from the key, each gave 13 of 13.
- Phase 33's site was then started on the same database, as after a rollback, and did what section 7 says. With this branch's site back, the attempts at the new passages opened again.
