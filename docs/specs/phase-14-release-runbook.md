# Phase 14 — Release runbook

Written: 23 December 2026 · For: the owner, releasing `phase/14-test-db-safety` to `main` (`v0.14.0`)

**This runbook is authoritative for the Phase 14 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**Only the tests changed.** Phase 14 changes the test suite and its database guard (`scripts/database-target.ts`, `test/`, `e2e/`, `vitest.config.mts`) and the docs. The app's code, the schema and the content are the same as on `main`: **no migration and no content import**. The deploy rebuilds the same app.

**The version.** CI names the tag after the branch, so the label tags `v0.14.0`. Whether a later release becomes `v1.0.0` is still your decision; this one doesn't settle it.

## 1. Read before you approve

- [ ] **What changed for you.** `pnpm test`, `pnpm test:e2e` and `pnpm test:browser` now refuse a remote database even with `LEXORA_ALLOW_REMOTE_DB` set ([README → Local-database guard](../../README.md#local-database-guard)). Migrations and `pnpm content:import` still accept it, as the release steps need.
- [ ] **What a test run does now.** Before any test, `pnpm test` drops `lexora_it_` databases that earlier runs left on the **local** server: those over an hour old, and any named the old way. It never connects to anything else, and it prints how many it removed.
- [ ] **What also changed for a local run.** Before any test, `pnpm test` also removes messages over an hour old to test learners (`it-`, `e2e-`, `shot-`, `probe-…@lexora.test`) from `.email-outbox`. Mail to any other address stays.
- [ ] **Leftovers on Neon.** The 27 test databases found there were dropped on 22 December 2026. Neon's console should list only `neondb` (and `postgres`) on the production branch. If any `lexora_it_` database has appeared since, tell Claude Code: the tests can no longer have made it.

## 2. Check the branches (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/14-test-db-safety..origin/main          # must print nothing
git rev-parse origin/phase/14-test-db-safety                           # must equal the head commit on the phase PR
git diff --stat origin/main origin/phase/14-test-db-safety -- drizzle/ content/ src/   # must print nothing
```

If the first command prints anything, `main` has commits the phase lacks: bring them into the phase branch through a `chore/` PR first (docs/WORKFLOW.md). If the last one prints anything, the phase changed the app after all: stop and ask why.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/14-test-db-safety` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.14.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.14.0`) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

The app is unchanged, so a short check is enough:

- [ ] The landing page loads signed out, and a search finds language.
- [ ] Signed in, Home, the Writing Lab and the Speaking Lab load and list their questions.
- [ ] No console message mentions **Content Security Policy**.

## 5. Rollback

Use Vercel Instant Rollback to the `v0.13.0` deployment. There is no schema change and no data to undo.

## 6. Release record (23 December 2026)

- **PR:** #170, head `ba6869d`. The owner added `owner-approved`; CI verified it and merged it at 14:43 UTC as `4c13952`, tagged `v0.14.0`.
- **Deployment:** Vercel started production's deployment of `4c13952` at 14:44 UTC. `v0.15.0` replaced it a few minutes later ([Phase 15's record](phase-15-release-runbook.md#9-release-record-23-december-2026)), and no separate smoke test of `v0.14.0` was recorded.
- **Database:** no migration and no content import.
