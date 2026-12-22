# Phase 12 — Production release runbook

Written: 22 December 2026 · For: the owner, releasing `phase/12-progress` to `main` (`v0.12.0`)

**This runbook is authoritative for the Phase 12 release.** Every command in it is owner-run. Claude Code never runs them against production, never connects to Neon and never labels the phase PR.

**Release Phases 10 and 11 first.** This branch was cut from Phase 11, so its PR also shows their commits until `v0.11.0` is on `main`.

Phase 12 (Unified Progress) builds `/progress`, which was a placeholder, puts it in the navigation, and adds _Continue your draft_ to Home.

**No migration and no content import.** Progress is read from existing tables, on existing indexes.

## 1. Read before you approve

Nothing here blocks the release, but you may want to change it first, through a PR into the phase branch.

- [ ] **What each number means:** [ARCHITECTURE.md §9.2](../ARCHITECTURE.md#92-progress-phase-12). "Recent" is 28 days, and reviews less than 30 minutes apart are one event.
- [ ] **The trend** is recall in reviews (right answers out of all, by week), not self-ratings, which would look like a band score. It needs 3 weeks with 5 answers each.

Content review: Phase 12 adds no content.

## 2. Check the branches (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/12-progress..origin/main     # must print nothing
git rev-parse origin/phase/12-progress                      # must equal the head commit on the phase PR
git diff --stat v0.11.0 origin/phase/12-progress -- drizzle/ content/   # must print nothing
```

The first command prints Phase 11's merge commit after `v0.11.0` is released: bring `main` into the phase branch through a `chore/` PR first (docs/WORKFLOW.md).

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/12-progress` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.12.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.12.0`) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Use your own account on the production site, which has a history, and a new one.

- [ ] _Progress_ is in the sidebar and in the command palette.
- [ ] On your account, the saved, learning, known and due counts equal Home's and the bank's.
- [ ] The Writing and Speaking counts match their histories, and a rating that changed shows "was".
- [ ] _Recent activity_ starts with the last thing you did, and each row opens the right page.
- [ ] The trend shows only if you have reviewed in at least three weeks; _Show the data as a table_ gives its numbers.
- [ ] A new account sees "Nothing to show yet" with three ways to start.
- [ ] Start a Writing attempt, type, and go Home: _Continue your draft_ opens it. Finish it, and the entry is gone or shows an older one.
- [ ] On a phone, nothing scrolls sideways.

## 5. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.11.0` deployment. There is no schema change and no new data to undo. After a rollback, Vercel stops putting new production deployments on the domain until you undo the rollback or promote a deployment.

## 6. Release record

Filled in after the release: what actually happened, for the next runbook to learn from.
