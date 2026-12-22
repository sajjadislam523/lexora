# Phase 13 — Production release runbook

Written: 22 December 2026 · For: the owner, releasing `phase/13-release` to `main` (`v0.13.0`)

**This runbook is authoritative for the Phase 13 release.** Every command in it is owner-run. Claude Code never runs them against production, never connects to Neon and never labels the phase PR.

**Phases 10, 11 and 12 were released first,** on 22 December 2026, and `main` was then brought into this branch.

**No migration and no content import.** Phase 13 checks and hardens what is there.

## 1. Read before you approve

- [ ] **[PORTFOLIO.md](../PORTFOLIO.md)** was written by Claude Code. Check that the case study says what you would say, before you share it.
- [ ] **The landing page** has a new section on the Writing Lab, the Speaking Lab and Progress.

### Content review checklist

- [ ] 20 Writing prompts, 8 model answers and 33 Speaking questions are published, reviewed in Phase 9 ([worksheet](phase-8-content-review.md)). Phase 13 changes no content.
- [ ] Two Speaking questions are still drafts and hidden: `part-2-taught-by-someone-younger` and `part-3-learning-across-generations`. Publish, change or leave them; publishing needs a content import.
- [ ] The wording written by Claude Code and listed in the [Phase 10](phase-10-release-runbook.md) and [Phase 11](phase-11-release-runbook.md) runbooks is approved.

## 2. Check the branches (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/13-release..origin/main      # must print nothing
git rev-parse origin/phase/13-release                       # must equal the head commit on the phase PR
git diff --stat v0.12.0 origin/phase/13-release -- drizzle/ content/   # must print nothing
```

If the first command prints anything, `main` has commits the phase lacks: bring them into the phase branch through a `chore/` PR first (docs/WORKFLOW.md).

## 3. Count learners' data before the deploy (read-only)

In the Neon SQL editor, on the production branch's `neondb`. Keep the result for section 6.

```sql
select (select count(*) from users) as users,
       (select count(*) from learner_profiles) as profiles,
       (select count(*) from saved_senses) as saved,
       (select count(*) from review_cards) as cards,
       (select count(*) from review_log) as answers,
       (select count(*) from writing_attempts) as writing,
       (select count(*) from writing_assessments) as writing_ratings,
       (select count(*) from speaking_attempts) as speaking,
       (select count(*) from drizzle.__drizzle_migrations) as migrations;
```

## 4. Approve and deploy

Add `owner-approved` to the phase PR `phase/13-release` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.13.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.13.0`) and that Vercel's production deployment of the merge commit is Ready.

## 5. Smoke test after the deploy

With the browser's console open: no message may mention **Content Security Policy**. If one does, note the page and the message, and roll back if anything stops working.

- [ ] **Discovery, signed out:** the landing page loads, a search from it finds language, and a language page opens.
- [ ] **Analytics:** Vercel → Analytics still counts page views. The script exists only on Vercel, so this couldn't be tested before the release.
- [ ] **Saving:** save a meaning signed out, sign in, and it is saved. The bank shows it.
- [ ] **Practice:** answer one question. The bank and Home show the change.
- [ ] **Writing:** start an attempt, type, wait for "Saved", reload: the text is there. _Check my writing_ answers. Finish it, rate it, and find it in the history.
- [ ] **Speaking:** record an answer, play it, save it, reload its page and play it again.
- [ ] **Speaking in Safari and Firefox,** once each, on a real microphone. No automated test covers them.
- [ ] **Progress** counts what you just did.
- [ ] **A wrong address** (`/home/x`) shows a "Page not found" page whose buttons work.
- [ ] Delete the test attempts from the histories, and remove the test meaning.

## 6. Check learners' data

Run section 3's query again. `users`, `profiles` and `migrations` are unchanged, and the other counts differ only by what you did in section 5 or what learners did meanwhile. `answers` never falls. `saved` and `cards` fall when a learner removes a saved meaning, and the attempts and ratings fall when a learner deletes an attempt. If `answers` fell, or another count fell by more than that explains, stop and find out why before doing anything else.

## 7. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.12.0` deployment. There is no schema change and no new data to undo. After a rollback, Vercel stops putting new production deployments on the domain until you undo the rollback or promote a deployment.

## 8. Release record

- **Released** on 22 December 2026: PR #162 (head `550e885`), merge `2914b0a`, tag `v0.13.0`. Vercel's production deployment was Ready at 13:47 UTC.
- **Checked from outside, signed out:** the landing page, a search and the sign-in page load in Chromium with no console errors, the Content-Security-Policy is sent, `/writing` sends a visitor to sign in, and the Vercel Analytics script loads. Whether page views are counted, and the signed-in checks in sections 5 and 6, are still to be done.
- **The labs were empty.** Phases 9 to 13 were released before Phase 9's content import had been run, so the live Writing and Speaking Labs listed no questions. Nothing broke: the pages say that there are none yet.
- **Import to run (owner):** after the PR that publishes the last two Speaking questions is merged, follow [section 3 of the Phase 9 runbook](phase-9-release-runbook.md#3-import-the-content-owner-run) with `origin/main` in place of `origin/phase/9-writing-lab`. The counts to expect are now 20 prompts, 8 model answers and 35 Speaking questions, all `published`, and no drafts.
