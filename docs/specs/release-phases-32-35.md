# Phases 32 to 35 in one go — Release runbook

Written: 31 December 2026 · For: the owner, releasing `v0.32.0`, `v0.33.0`, `v0.34.0` and `v0.35.0` one after the other

**One migration run, four labels in order, one import.** This replaces the migration and import sections of the runbooks for [Phase 32](phase-32-release-runbook.md), [Phase 33](phase-33-release-runbook.md), [Phase 34](phase-34-release-runbook.md) and [Phase 35](phase-35-release-runbook.md). Their other sections, what to read before you approve and the smoke tests, still apply.

To release only the first three now, use [release-phases-32-34.md](release-phases-32-34.md), and Phase 35's own runbook later.

Every step is owner-run, except where it names Claude Code. Claude Code never adds a label, never merges a release and never connects to production.

- **You can stop after any step.** The site works at each point, and you can go on another day.
- **You can still release one phase at a time** with its own runbook. If you have already run a migration or an import from one of them, go on with that runbook, or tell Claude Code.

## 1. Run the three migrations (before the first label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/35-full-reading-practice
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/35-full-reading-practice
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

- [ ] `counts` lists three pending migrations: `0017_passage_expressions`, `0018_reading_time` and `0019_reading_tests`. **Stop** if it lists anything else. Keep its totals for step 7.
- [ ] `migrate` ends with "Pending: none".

They add four columns and two empty tables. They change no learner data, and the live `v0.31.0` ignores them.

## 2. Release Phase 32

Add `owner-approved` to PR #274, `phase/32-passage-language` → `main`. **Don't click Merge:** the label makes CI run every check, merge it and tag `v0.32.0`.

- [ ] The tag `v0.32.0` exists. Tell Claude Code, which brings Phase 33's branch up to date and opens its release PR.
- **Skip the import** in Phase 32's runbook. Until step 6, a checked passage shows no useful expressions.

## 3. Release Phase 33

- [ ] Read section 1 of [its runbook](phase-33-release-runbook.md), then add `owner-approved` to its release PR.
- [ ] The tag `v0.33.0` exists. Tell Claude Code, which does the same for Phase 34.

## 4. Release Phase 34

- [ ] Read section 1 of [its runbook](phase-34-release-runbook.md), then add `owner-approved` to its release PR.
- [ ] The tag `v0.34.0` exists. Tell Claude Code, which does the same for Phase 35.
- **Skip the import** in Phase 34's runbook. Until step 6, the Reading Lab shows its three passages of today.

## 5. Release Phase 35

- [ ] Read section 1 of [its runbook](phase-35-release-runbook.md), then add `owner-approved` to its release PR.
- [ ] The tag `v0.35.0` exists, and Vercel shows its deployment as ready. **The import must not come before this:** older versions would list the new passages, and `v0.33.0` and earlier can't open all of them.

## 6. Import once

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.35.0
```

- [ ] It prints `✓ imported release <n>: …` with `8 readingPassages, 1 readingTests`. This brings Phase 32's 24 links, Phase 34's two passages and the full practice together. If it stops before printing a result, run it again.

## 7. Smoke test

- [ ] The smoke tests of all four runbooks, signed in, on a phone if you can: [Phase 32](phase-32-release-runbook.md), [Phase 33](phase-33-release-runbook.md), [Phase 34](phase-34-release-runbook.md) and [Phase 35](phase-35-release-runbook.md).
- [ ] **Data:** run `counts` again, now with `--ref v0.35.0`. Accounts, saved meanings and review cards are the same as in step 1, apart from what people did in between. It shows 20 migrations.

## If something goes wrong

- **A label's checks fail:** nothing is merged. Tell Claude Code.
- **A released version misbehaves:** use Vercel Instant Rollback to the version before it. The new columns and tables can stay.
- **After the import,** a rollback to `v0.34.0` shows the practice's passages in the ordinary list ([details](phase-35-release-runbook.md#7-rollback)). A rollback below `v0.34.0` also shows an error page for the passages it can't open. No answer is lost.

## What was rehearsed

On 31 December 2026, on a scratch database, with the five versions built from their own branches:

1. The live version's code migrated and imported, with attempts made through its site.
2. One migration run from Phase 35's branch: 20 applied.
3. The live version, then Phases 32, 33, 34 and 35, each started on that database **without an import**. In each, new attempts saved and were checked, and every earlier attempt opened with its score. The Reading, Progress, Home, Writing and Speaking pages and a language page opened too.
4. One import from Phase 35: 8 passages and 1 test. A second import found nothing to do. Both of Phase 34's passages gave 13 of 13 with the answers from the key, and the full practice gave 40 of 40.
5. A rollback to Phase 34 and back, with a finished and an unfinished practice: both were whole again afterwards.

**Not rehearsed:** a rollback below `v0.34.0` after this import, and `scripts/production-db.sh` itself, which runs only on your computer.
