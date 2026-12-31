# Phases 32 to 34 in one go — Release runbook

Written: 31 December 2026 · For: the owner, releasing `v0.32.0`, `v0.33.0` and `v0.34.0` one after the other

The owner chose this shorter way on 31 December 2026: **one migration run, three labels in order, one import.** It replaces the migration and import sections of the runbooks for [Phase 32](phase-32-release-runbook.md), [Phase 33](phase-33-release-runbook.md) and [Phase 34](phase-34-release-runbook.md). Their other sections, what to read before you approve and the smoke tests, still apply.

> **With Phase 35 too.** The full practice is ready as well. To release all four with one migration run and one import, use [release-phases-32-35.md](release-phases-32-35.md) instead of this page.

Every step is owner-run, except where it names Claude Code. Claude Code never adds a label, never merges a release and never connects to production.

- **You can stop after any step.** The site works at each point, and you can go on another day.
- **You can still release one phase at a time** with its own runbook. If you have already run a migration or an import from one of them, go on with that runbook, or tell Claude Code.

## 1. Run both migrations (before the first label)

On your computer, in the repository. In PowerShell:

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh counts --ref origin/phase/34-question-types
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh migrate --ref origin/phase/34-question-types
```

In Git Bash, write `bash` in place of the quoted path and the `&`.

Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

- [ ] `counts` lists two pending migrations, `0017_passage_expressions` and `0018_reading_time`. **Stop** if it lists any other. Keep its totals for step 6.
- [ ] `migrate` ends with "Pending: none".

Both add one column with a default. They change no learner data, and the live `v0.31.0` ignores them.

## 2. Release Phase 32

Add `owner-approved` to PR #274, `phase/32-passage-language` → `main`. **Don't click Merge:** the label makes CI run every check, merge it and tag `v0.32.0`.

- [ ] The tag `v0.32.0` exists. Tell Claude Code, which brings Phase 33's branch up to date and opens its release PR.
- **Skip the import** in Phase 32's runbook. Until step 5, a checked passage shows no useful expressions.

## 3. Release Phase 33

- [ ] Read section 1 of [its runbook](phase-33-release-runbook.md), then add `owner-approved` to its release PR.
- [ ] The tag `v0.33.0` exists. Tell Claude Code, which does the same for Phase 34.

## 4. Release Phase 34

- [ ] Read section 1 of [its runbook](phase-34-release-runbook.md), then add `owner-approved` to its release PR.
- [ ] The tag `v0.34.0` exists, and Vercel shows its deployment as ready. **The import must not come before this:** older versions list the two new passages but can't open them.

## 5. Import once

```powershell
git fetch origin --tags
& "C:\Program Files\Git\bin\bash.exe" scripts/production-db.sh import --ref v0.34.0
```

- [ ] It prints `✓ imported release <n>: …` with `5 readingPassages`. This brings Phase 32's 24 links and Phase 34's two passages together. If it stops before printing a result, run it again.

## 6. Smoke test

- [ ] The smoke tests of all three runbooks, signed in, on a phone if you can: [Phase 32](phase-32-release-runbook.md), [Phase 33](phase-33-release-runbook.md) and [Phase 34](phase-34-release-runbook.md).
- [ ] **Data:** run `counts` again, now with `--ref v0.34.0`. Accounts, saved meanings and review cards are the same as in step 1, apart from what people did in between. It shows 19 migrations.

## If something goes wrong

- **A label's checks fail:** nothing is merged. Tell Claude Code.
- **A released version misbehaves:** use Vercel Instant Rollback to the version before it. The two columns can stay. After the import, a rollback below `v0.34.0` lists the two new passages but shows an error page for them; the other passages work, and no answer is lost.

## What was rehearsed

On 31 December 2026, on a scratch database, with the four versions built from their own branches:

1. The live version's code migrated and imported, with attempts made through its site.
2. One migration run from Phase 34's branch: 19 applied.
3. The live version, then Phases 32, 33 and 34, each started on that database **without an import**. In each, new attempts saved and were checked, and every earlier attempt opened with its score. The Reading, Progress, Home, Writing and Speaking pages and a language page opened too.
4. One import from Phase 34: 5 passages, each with its 8 useful expressions. A second import found nothing to do. Both new passages gave 13 of 13 with the answers from the key, and the older attempts were unchanged.
