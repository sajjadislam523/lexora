# Phase 24 — Release runbook

Written: 27 December 2026 · For: the owner, releasing `phase/24-compare-writing` to `main` (`v0.24.0`)

**This runbook is authoritative for the Phase 24 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**No migration and no content import.** The label releases at once: CI merges and Vercel deploys with no further question, so read section 1 first.

## 1. Read before you approve

- [ ] **What learners will see.** On a completed Writing answer, once two answers to the same prompt are completed, there is a section "Your answers to this prompt": a table of their finished answers, and the text of the one before.
- [ ] **Not while writing.** An attempt in progress shows no comparison and isn't counted.
- [ ] **No verdict.** It shows figures and the learner's own latest ratings. It never says which answer is better.
- [ ] **Speaking looks the same.** Its comparison now uses the same table, with the same columns and words. On a narrow tablet it scrolls sideways, and says so.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/24-compare-writing..origin/main   # must print nothing
git rev-parse origin/phase/24-compare-writing                    # must equal the head commit on the phase PR
git diff --stat f8f1fb3 origin/phase/24-compare-writing -- drizzle/ content/ package.json pnpm-lock.yaml   # must print nothing
```

`f8f1fb3` is `main` when the phase began, the `v0.23.0` release. If the first command prints anything, `main` has commits the phase lacks: tell Claude Code. If the last one prints anything, stop and ask why.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/24-compare-writing` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.24.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.24.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Signed in on the production site:

- [ ] Answer a Writing prompt with a sentence or two and finish it. If it is your first finished answer to that prompt, there is no comparison yet.
- [ ] Press _Answer this prompt again_, write something longer and finish it. "Your answers to this prompt" lists both, with the words counted.
- [ ] Open "What you wrote in answer …": it is the earlier text.
- [ ] Rate the answer and save. The table shows the ratings at once.
- [ ] **Speaking still works:** a question answered twice shows "Your answers to this question".
- [ ] On a phone, the table scrolls sideways and the page doesn't.

## 5. Rollback

Use Vercel Instant Rollback to the latest deployment before this release. There is nothing to undo in the database. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

## 6. Release record (27 December 2026)

Recorded by Claude Code from GitHub, Vercel and the live site.

- **Label and merge.** The owner added `owner-approved` to PR #233 (head `4c29860`) at 16:34 UTC. CI ran every check, merged it as `36eaa8f` at 16:45 UTC and tagged `v0.24.0`, which points at the merge commit.
- **Deploy.** Vercel's production deployment of `36eaa8f` was ready at 16:46 UTC.
- **Database.** Nothing to run: no migration and no content import.
- **Checked signed out:** the landing page, Sign-in and Explore load, the design system page shows the new comparison, and the Writing Lab and an attempt's address send a visitor to sign in.
- **Runtime errors.** Vercel shows none in the two hours up to this check, a few minutes after the deploy.
- **Not checked yet:** section 4, which needs a signed-in learner.
