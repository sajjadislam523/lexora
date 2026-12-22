# Phase 10 — Production release runbook

Written: 22 December 2026 · For: the owner, releasing `phase/10-writing-assessment` to `main` (`v0.10.0`)

**This runbook is authoritative for the Phase 10 release.** Every command in it is owner-run. Claude Code never runs them against production, never connects to Neon and never labels the phase PR.

Phase 10 (Writing Intelligence and Assessment) adds to the attempt page:

- _Check my writing_: linking words and repeated vocabulary, with alternatives from Lexora's published language;
- a self-assessment on the four criteria, with its history;
- the published model answers;
- _Finish attempt_, after which the text can't be changed.

The attempt history also shows the learner's latest estimate.

**No migration and no content import.** The tables and rate limits exist since Phase 8, and the 8 model answers were published by Phase 9's import. If that import hasn't run, the pages still work, but no prompt or model answer shows: run it first ([Phase 9 runbook, section 3](phase-9-release-runbook.md#3-import-the-content-owner-run)).

## 1. Read before you approve

Nothing here blocks the release, but you may want to change it first, through a PR into the phase branch.

- [ ] **Criteria wording** (`src/writing/criteria.ts`, or _What each band looks like for …_ on an attempt page): what each criterion looks at, and the four band groups, are Lexora's own words, written by Claude Code. They must not read as the official descriptors.
- [ ] **When a linker counts as used often:** 3 times (`LINKER_OVERUSE_FROM`). In two of Lexora's own model answers that flags "because" and "also"; 4 would flag none.
- [ ] **When a word or phrase counts as repeated:** 4 times and 3 times (`src/writing/analysis/repetition.ts`).
- [ ] **"Firstly"** is authored under the function _addition_, so the check gives it no alternatives. A _sequence_ function would need a content and schema change.

Content review: Phase 10 adds no content. The model answers it shows were reviewed in Phase 9 ([worksheet](phase-8-content-review.md)).

## 2. Check the branches and production (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/10-writing-assessment..origin/main     # must print nothing
git rev-parse origin/phase/10-writing-assessment                      # must equal the head commit on the phase PR
git diff --stat v0.9.0 origin/phase/10-writing-assessment -- drizzle/ content/   # must print nothing
```

If the first command prints anything, `main` has commits the phase lacks: bring them into the phase branch through a `chore/` PR first (docs/WORKFLOW.md).

In the Neon SQL editor, on the production branch's `neondb`:

```sql
select status, count(*) from writing_prompts group by status;         -- published | 20
select status, count(*) from writing_model_answers group by status;   -- published | 8
```

If the counts differ, stop and run Phase 9's content import first.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/10-writing-assessment` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.10.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.10.0`) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Use a real account on the production site, in Chrome. Delete the attempts you make at the end.

- [ ] An attempt started before the release opens with its text, and still saves.
- [ ] On an attempt in progress, write a few sentences that use "However" three times and "important" four times, then press _Check my writing_. "However" is under _Contrast_, open, with suggestions; "important" is under _Repeated words and phrases_. A suggestion opens its language page in a new tab.
- [ ] _Show in draft_ selects the right word. After you type something, the panel says that your answer has changed, and _Check again_ works.
- [ ] _Dismiss_ hides a finding, and _Show dismissed_ brings it back.
- [ ] _Model answers_ shows one, closed, on a prompt that has one, for example _Not enough sleep_. Opening it changes nothing in the editor.
- [ ] Choose four bands and press _Save assessment_: it appears under _Your assessments_, and is still there after a reload.
- [ ] _Finish attempt_ asks first, then shows the answer with "This attempt can’t be changed."
- [ ] `/writing/history` shows the attempt as _Completed_ with "Your latest estimate".
- [ ] Vercel's runtime logs for `/api/writing/analyze` hold no text from your answer.
- [ ] Signed out, in the browser console on the production domain: `fetch("/api/writing/analyze", { method: "POST", body: "{}" }).then((r) => r.status)` gives `401`.

## 5. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.9.0` deployment. There is no schema change to undo. `v0.9.0` already shows a completed attempt as read-only. After a rollback, Vercel stops putting new production deployments on the domain until you undo the rollback or promote a deployment.
- **Learner data:** assessments and completed attempts stay in their tables and come back with the next deployment. Don't delete them.

## 6. Release record

Filled in after the release: what actually happened, for the next runbook to learn from.
