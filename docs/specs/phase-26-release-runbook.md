# Phase 26 — Release runbook

Written: 27 December 2026 · For: the owner, releasing `phase/26-expressions-used` to `main` (`v0.26.0`)

**This runbook is authoritative for the Phase 26 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**No migration and no content import.** The label releases at once: CI merges and Vercel deploys with no further question, so read section 1 first.

**It doesn't wait for Phase 25.** Phase 25 (model answers) waits for the owner's review, and either phase can be released first. If this one goes first, the tags go from `v0.24.0` to `v0.26.0`, and `v0.25.0` comes later.

## 1. Read before you approve

- [ ] **What learners will see.** On a saved Speaking answer with a transcript, a section "Expressions you used": the question's useful expressions that are in the transcript, each with its meaning, how often it was said and the learner's own words around it.
- [ ] **It matches words, not meanings.** The page says so.
- [ ] **The writing and transcript checks** no longer count "because of" as the linking word "because".
- [ ] **No verdict.** No score, and no list of the expressions that weren't used.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/26-expressions-used..origin/main   # must print nothing
git rev-parse origin/phase/26-expressions-used                    # must equal the head commit on the phase PR
git diff --stat 36eaa8f origin/phase/26-expressions-used -- drizzle/ content/ package.json pnpm-lock.yaml   # must print nothing
```

`36eaa8f` is `main` when the phase began, the `v0.24.0` release. If the first command prints anything, `main` has commits the phase lacks: tell Claude Code. If the last one prints anything, stop and ask why, unless Phase 25 was released first: then its model answers under `content/` are expected.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/26-expressions-used` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.26.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.26.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Signed in on the production site:

- [ ] Open a Speaking question and pick two of its useful expressions. Type a transcript that uses both, and save.
- [ ] "Expressions you used" lists both, with your own words around them.
- [ ] Take one out of the transcript and save: the list follows.
- [ ] An answer without a transcript shows no such section.
- [ ] The question's page still shows its useful expressions, and each opens in a new tab.

## 5. Rollback

Use Vercel Instant Rollback to the latest deployment before this release. There is nothing to undo in the database. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

## 6. Release record (27 December 2026)

Recorded by Claude Code from GitHub, Vercel and the live site.

- **Label and merge.** The owner added `owner-approved` to PR #237 (head `6cfccec`) at 18:50 UTC. CI ran every check, merged it as `9e42700` at 19:05 UTC and tagged `v0.26.0`, which points at the merge commit. It went out before Phase 25, so there is no `v0.25.0` yet.
- **Deploy.** Vercel's production deployment of `9e42700` was ready at 19:06 UTC.
- **Database.** Nothing to run: no migration and no content import.
- **Checked signed out:** the landing page, Sign-in and Explore load, the design system page shows the new list, and the Speaking Lab and an attempt's address send a visitor to sign in.
- **Runtime errors.** Vercel shows none in the two hours up to this check, a few minutes after the deploy.
- **Not checked yet:** section 4, which needs a signed-in learner.
