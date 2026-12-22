# Phase 11 — Production release runbook

Written: 22 December 2026 · For: the owner, releasing `phase/11-speaking-lab` to `main` (`v0.11.0`)

**This runbook is authoritative for the Phase 11 release.** Every command in it is owner-run. Claude Code never runs them against production, never connects to Neon and never labels the phase PR.

**Release Phase 10 first.** This branch was cut from Phase 10, so its PR also shows Phase 10's commits until `v0.10.0` is on `main`.

Phase 11 (Speaking Lab) opens `/speaking`: question libraries for Parts 1–3, question pages with timers, a recorder, transcription where the browser has it, self-assessment, and an attempt history.

**No migration and no content import.** The tables and the rate limit exist since Phase 8, and 33 Speaking questions were published by Phase 9's import. If that import hasn't run, the libraries are empty: run it first ([Phase 9 runbook, section 3](phase-9-release-runbook.md#3-import-the-content-owner-run)).

## 1. Read before you approve

Nothing here blocks the release, but you may want to change it first, through a PR into the phase branch.

- [ ] **Self-assessment questions** (`src/speaking/self-assessment.ts`): the one question under each criterion is in Lexora's own words, written by Claude Code. They must not read as the official descriptors.
- [ ] **The transcription notice** (`src/features/speaking/transcription-panel.tsx`): it says that the browser may send the learner's voice to its maker's servers.
- [ ] **Two Speaking questions are still drafts** and hidden: [part-2-taught-by-someone-younger](../../content/speaking/part-2/part-2-taught-by-someone-younger.yaml) and [part-3-learning-across-generations](../../content/speaking/part-3/part-3-learning-across-generations.yaml). Publishing them needs your review and a content import.

Content review: Phase 11 adds no content. The questions were reviewed in Phase 9 ([worksheet](phase-8-content-review.md#speaking-questions)).

## 2. Check the branches and production (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/11-speaking-lab..origin/main     # must print nothing
git rev-parse origin/phase/11-speaking-lab                      # must equal the head commit on the phase PR
git diff --stat v0.10.0 origin/phase/11-speaking-lab -- drizzle/ content/   # must print nothing
```

The first command prints Phase 10's merge commit after `v0.10.0` is released: bring `main` into the phase branch through a `chore/` PR first (docs/WORKFLOW.md).

In the Neon SQL editor, on the production branch's `neondb`:

```sql
select status, count(*) from speaking_questions group by status;   -- published | 33, draft | 2
```

If the counts differ, stop and run Phase 9's content import first.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/11-speaking-lab` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.11.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then label again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse v0.11.0`) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

Use a real account on the production site. Automated tests cover Chromium with a stand-in microphone only, so run the recording steps in **Chrome, and in Safari and Firefox if you can**, with a real microphone, and once on a phone. Delete the attempts you make at the end.

- [ ] `/speaking` shows the three parts, and each library shows its questions and filters by topic.
- [ ] On a Part 2 question, _Start_ on _Prepare_ counts down from 1:00, and starting _Speak_ pauses it.
- [ ] _Start recording_ asks for the microphone. Refusing shows what to do; allowing records, and the browser's recording sign goes when you press _Stop recording_.
- [ ] The recording plays. _Discard recording_ removes it.
- [ ] Save an answer with a recording and four ratings: its page opens, and the recording still plays after a reload.
- [ ] Changing a rating and the notes says "Changes saved.", and `/speaking/history` shows the new estimate.
- [ ] The same attempt in another browser says "This recording isn’t in this browser", and the rest works.
- [ ] In Chrome, _Start transcription_ writes what you say into _Transcript_; _Stop transcription_ stops it. In Firefox the page says that the browser can't do it.
- [ ] Deleting an attempt from the history removes it.
- [ ] In the browser's network tab, no request carries audio when you record and save.
- [ ] Signed out, in the browser console on the production domain: `fetch("/api/speaking/attempts", { method: "POST", body: "{}" }).then((r) => r.status)` gives `401`.

## 5. Rollback

- **Application:** use Vercel Instant Rollback to the `v0.10.0` deployment. There is no schema change to undo. After a rollback, Vercel stops putting new production deployments on the domain until you undo the rollback or promote a deployment.
- **Learner data:** attempts stay in their table, and recordings in the learner's browser. Both come back with the next deployment. Don't delete them.

## 6. Release record

Filled in after the release: what actually happened, for the next runbook to learn from.
