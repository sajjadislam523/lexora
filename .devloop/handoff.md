# Handoff: laptop → cloud session (23 December 2026)

The work moves from the owner's laptop to a cloud session. The owner said **not to act on the replan items yet**. Wait for their answers to the proposal below before you change ROADMAP, SPEC, DECISIONS or the docs.

## Where things stand

- **Released:**
  - Phase 14 is `v0.14.0`: PR #170, merge `4c13952`, merged 14:43 UTC.
  - Phase 15 is `v0.15.0`: PR #186, merge `05b8bb6`, merged 14:43 UTC. Vercel's production deployment of `05b8bb6` was Ready at 14:48 UTC.
  - `main` is at `05b8bb6`.
- **Migration 0011** is applied on production (`neondb`). The owner ran it from the laptop **after** the deploy, because the label went on first. Claude then answered a "Correct the sentence" exercise on the live site, in the learner account signed in on the laptop's Chrome. It saved with "Correct · Next review in 3 days". Production can only store that answer type with 0011, so the migration is confirmed.
- **Open PR: #187**, `chore/production-db-script` → `main`, head `993d18d`.
  - Checks: `verify` passed (7m37s) and GitGuardian passed. `release-gate` fails, as it does until the owner adds `owner-approved`.
  - The PR adds `scripts/production-db.sh` (`status` / `migrate` / `import`, with `--ref`) and a README pointer to it. It was tested end to end against a throwaway local database.
  - CI auto-merges only `phase/*` heads, so the owner labels the PR and then clicks Merge. Don't push to it unless asked: a push closes the gate again.
- **Branches:**
  - The 19 merged step branches of Phases 14 and 15 were deleted, both locally and on GitHub. The `../lexora-release` worktree was removed.
  - The policy is to keep `main` and every `phase/*` branch.
  - This handoff is on `docs/handoff-after-phase-15`. It has no PR.
- **Roadmap:** `.devloop/ROADMAP.md` has no unchecked step. No Phase 16 has been chosen, and the rules say not to start one without the owner's approval.

## Replan proposal (shown to the owner; not applied)

What was checked: every Phase 14 and 15 step is built and released. The drift is in status lines, release records and work done outside any step.

**Small changes, which Claude offered to apply:**

1. **Status:** mark Phases 14 and 15 as released, with `v0.15.0` as the latest, in CLAUDE.md, README, ARCHITECTURE and docs/ROADMAP. These still say "built, waiting for the owner". CLAUDE.md should say there's no current phase until one is chosen.
2. **Release records:** fill in §9 of `docs/specs/phase-14-release-runbook.md` and of `docs/specs/phase-15-release-runbook.md`, using the PRs, merges, tags and deploy time above. Phase 15's record should say plainly that:
   - the label came before migration 0011 and before the worksheet review;
   - between the deploy (14:48 UTC) and the migration, answering the four new types would have failed;
   - afterwards, an answer to one of them was checked on the live site.
   
   Vercel's runtime errors for `/api/review/answers` in that window would show whether any learner hit the failure. That hasn't been checked.
3. **Runbook:** drop the step "bring `main` into the phase branch" from Phase 15's runbook. It no longer applies, because #186 already contained Phase 14.
4. **DECISIONS:** log three entries:
   - the release order;
   - the branch cleanup and the keep-`phase/*` policy;
   - `scripts/production-db.sh` as work done outside a step (#187).
5. **docs/WORKFLOW → Merge checkpoint:** warn that the label releases immediately, so a migration must be applied before it. Future runbooks should use `scripts/production-db.sh` once #187 is merged.

**Open questions for the owner, with Claude's suggestions:**

6. **The worksheet review** (`docs/specs/phase-15-worksheet.md`: 227 option sets; flagged pairs significant/big, major/big and advantage/pros and cons) now happens after the release.
   - *Suggestion:* keep it as an open owner item.
   - Rejections become a small content PR (`practice.exclude` or edits), then an import with the script.
   - The other choice is to record the sets as accepted.
7. **The post-release check of learner data** (Phase 15 runbook §7) wasn't done. The Neon connector refuses access because the Neon organization requires MFA.
   - *Suggestion:* add a read-only `counts` command to `scripts/production-db.sh` (users, saved senses, cards, answers, writing and speaking attempts, migrations) and have the owner run it once.
   - The other choice is to skip it.
8. **Version:** should the next release be `v1.0.0` or `v0.16.0`? This has been open since Phase 13.
9. **Phase 16:** the owner chooses. The candidates:
   - **(a) Dark mode** (Production QA outline): tokens and UI only, with no migration and no content review. *Claude's suggestion*: low risk, and it adds nothing to the owner's review queue.
   - **(b) Practice content coverage:** the Phase 15 audit found 180 senses with only the typed exercise. This means drafted mistakes and relations, and a large owner review.
   - **(c) Task 2 essay types and more topics** (daily life): a migration plus content tagging.
   - Others from SPEC → "Not in MVP": LanguageTool grammar checking behind a flag that defaults off, personalised recommendations, Task 1 map visuals.

Once the owner answers: edit ROADMAP and SPEC as needed, log each change in DECISIONS, and commit `plan: replan after Phase 15`. Then delete this file.

## What only works on the laptop

- **Production `.env.local`:** the laptop's `.env.local` uses the local Docker database. Its Neon `neondb` connection strings, password included, are commented out on lines 13–14, and the owner chose to keep them there. A cloud session has no production credentials. Anything that touches production needs the owner to run it or to paste the direct string into `scripts/production-db.sh`, which asks for it hidden. Never put connection strings in a file, a commit or chat.
- **The counts check (item 7) and any production migration or import:** run them from Git Bash on the laptop with `bash scripts/production-db.sh status|migrate|import`. This needs Neon's direct string for `neondb`, with Connection pooling turned off. The Neon MCP connector is blocked by MFA.
- **GPG-signed commits:** the laptop's key signs them, and the owner enters the passphrase in a pinentry window. Commits from a cloud session won't carry that signature.
- **Checking the live site as a signed-in learner:** the laptop's Chrome is signed in to a learner account on https://lexora-five-sigma.vercel.app. A cloud session can check only signed-out pages, such as `/explore?q=important`.
- **The local toolchain** (Node at `/c/nvm/v24.23.0`, the Docker `lexora-postgres` container, and `gh` at `/c/Program Files/GitHub CLI/gh.exe`) is laptop-only. The cloud session has its own.
