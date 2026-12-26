# Phase 22 — Release runbook

Written: 26 December 2026 · For: the owner, releasing `phase/22-transcript-check` to `main` (`v0.22.0`)

**This runbook is authoritative for the Phase 22 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**No migration and no content import.** The label releases at once: CI merges and Vercel deploys with no further question, so read section 1 first.

## 1. Read before you approve

- [ ] **What learners will see.** Under the Speaking form, on a question's page and on a saved attempt, there is a section "Check your transcript". Its button lists common mistakes, linking words and repeated words, as _Check my writing_ does.
- [ ] **What is sent.** Checking sends the transcript to Lexora, before it is saved. Lexora doesn't store it. The page says so.
- [ ] **Known limits.** Browsers rarely write punctuation in a transcript, so the check finds less than in an essay. It can also flag something the browser misheard. The page says both.
- [ ] **Shared limit.** Writing and transcript checks count together towards 20 a minute.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/22-transcript-check..origin/main   # must print nothing
git rev-parse origin/phase/22-transcript-check                    # must equal the head commit on the phase PR
git diff --stat 34cc203 origin/phase/22-transcript-check -- drizzle/ content/ package.json pnpm-lock.yaml   # must print nothing
```

`34cc203` is `main` when the phase began. It already holds the content changes made after `v0.21.0` (#222 and #223). If you haven't imported those yet, you can do so before or after this release.

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code. If the last one prints anything, stop and ask why.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/22-transcript-check` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.22.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.22.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Signed in on the production site, with the browser's console open: no message may mention **Content Security Policy**.

- [ ] Open any Speaking question and type this transcript: "I like the city but many shops depend of tourists". _Check my transcript_ finds **1 common mistake**, and _Show in transcript_ selects "depend of".
- [ ] Save the attempt. On its page, the check finds the same.
- [ ] **By voice, in Chrome, ideally on a phone:** start the transcription, speak, and press _Check my transcript_ while it listens. It says to stop first. Stop, then check. This can't be tested automatically, because real speech recognition needs an outside service.
- [ ] **What was there before:** _Check my writing_ on an essay still lists its findings.

## 5. Rollback

Use Vercel Instant Rollback to the latest deployment before this release. There is nothing to undo in the database. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.
