# Phase 23 — Release runbook

Written: 27 December 2026 · For: the owner, releasing `phase/23-compare-answers` to `main` (`v0.23.0`)

**This runbook is authoritative for the Phase 23 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**No migration and no content import.** The label releases at once: CI merges and Vercel deploys with no further question, so read section 1 first.

## 1. Read before you approve

- [ ] **What learners will see.** On a saved Speaking answer, once there are two answers to the same question, there is a section "Your answers to this question": a table of their answers, and what they said the time before.
- [ ] **No verdict.** It shows figures and the learner's own ratings. It never says which answer is better.
- [ ] **Speaking only.** Writing attempts aren't compared.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/23-compare-answers..origin/main   # must print nothing
git rev-parse origin/phase/23-compare-answers                    # must equal the head commit on the phase PR
git diff --stat 37f1e97 origin/phase/23-compare-answers -- drizzle/ content/ package.json pnpm-lock.yaml   # must print nothing
```

`37f1e97` is `main` when the phase began. If the first command prints anything, `main` has commits the phase lacks: tell Claude Code. If the last one prints anything, stop and ask why.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/23-compare-answers` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.23.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.23.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Signed in on the production site:

- [ ] Answer a Speaking question, type a short transcript and save it. If it is your first answer to that question, there is no comparison yet.
- [ ] Press _Practise this question again_, answer with a longer transcript and save. "Your answers to this question" lists both, with the words counted.
- [ ] Open "What you said in answer …": it is the earlier transcript.
- [ ] On a phone, the table scrolls sideways and the page doesn't.

## 5. Rollback

Use Vercel Instant Rollback to the latest deployment before this release. There is nothing to undo in the database. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

## 6. Release record (27 December 2026)

Recorded by Claude Code from GitHub, Vercel and the live site.

- **Label and merge.** The owner added `owner-approved` to PR #230 (head `5a78b17`) at 15:31 UTC. CI ran every check, merged it as `f8f1fb3` at 15:44 UTC and tagged `v0.23.0`, which points at the merge commit.
- **Deploy.** Vercel's production deployment of `f8f1fb3` was ready at 15:45 UTC.
- **Database.** Nothing to run: no migration and no content import.
- **Checked signed out:** the landing page, Sign-in and Explore load, the design system page shows the new comparison, and the Speaking Lab and a saved attempt's address send a visitor to sign in.
- **Runtime errors.** Vercel shows none since the deploy. The day before, on 26 December from 18:00:41 to 18:00:48 UTC, 42 page requests failed because the database refused connections ("server login has been failing"). That was about 21 hours before this release, and none are recorded since.
- **Not checked yet:** section 4, which needs a signed-in learner.
