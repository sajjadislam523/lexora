# Handoff: Lexora, Phase 17 in progress (24 December 2026)

From the laptop session to a cloud session. Read with CLAUDE.md, `.devloop/ROADMAP.md` (Phase 17) and `.devloop/DECISIONS.md` (the 2026-12-24 entries). Delete this file once the work it describes is picked up (Phase 15's handoff was removed the same way).

## Where things stand

- **Released:** `v0.16.0`, Phase 16 Dark Mode (PR #195, merge `6eae256`, Vercel Ready 23 December 18:19 UTC). Release record: `docs/specs/phase-16-release-runbook.md` §7.
- **Current phase:** Phase 17, Polish Follow-ups, on `phase/17-polish` (cut from `main` on 24 December). The owner chose it in the replan after Phase 16. No migration, no content change.
- **Branches:** the nine merged Phase 16 branches were deleted with the owner's OK. Keep `main` and every `phase/*` branch.

| Step                                      | State                                                                                                                                                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P17.0 kickoff (replan, release record)    | merged, PR #196                                                                                                                                                                                           |
| P17.1 selected state beyond colour        | merged, PR #197                                                                                                                                                                                           |
| P17.2 no sideways scroll at 320px         | **PR #198 open** into `phase/17-polish`, stacked on #197 (now merged); `verify` was pending when this was written. CI merges it when `verify` passes. If it fails, fix on `feat/17.2-no-sideways-scroll`. |
| P17.3 the chosen theme on the error pages | next, not started                                                                                                                                                                                         |
| P17.4 close the phase                     | after P17.3                                                                                                                                                                                               |

## Next step: P17.3

The signed-in "page not found" and `src/app/global-error.tsx` (which replaces the root layout) can be white for an instant in the dark theme before `ThemeSync` runs. See DECISIONS 2026-12-23 P16.3 and ARCHITECTURE #120 / the CSP paragraph (§ Content-Security-Policy): the theme script is allowed on signed-in pages by its SHA-256 hash, and an unknown signed-in address gets its 404 from the area's `[...unknown]` route. Done when a browser test with Dark chosen finds both dark before React runs, with the CSP no weaker, or the step logs why that can't hold. Use `/next-step` (planner → build → verify → reviewer → PR into `phase/17-polish`).

## P17.4 must include

- The phase PR into `main` and its release runbook (no migration, no content import expected). Never add the `owner-approved` label or merge.
- In the Phase 16 runbook's release record (§7), the owner's `counts` run on 23 December 2026 at 19:56 UTC: production had 12 migrations (newest `0011_practice_types`, none pending) and 1 learner, 2 saved meanings, 2 review cards, 6 review answers, 0 Writing attempts, 0 Speaking attempts. Mark the count as done; the smoke test (§5) stays the owner's unless they report it.

## Open for the owner

- The `v0.16.0` smoke test (Phase 16 runbook §5).
- The review of the Phase 15 worksheet (`docs/specs/phase-15-worksheet.md`).

## Only on the laptop

- `.env.local` (local Docker database, plus the owner's commented-out production strings, which stay there and must never be copied, printed or committed).
- The local Docker Postgres (`lexora-postgres`) and its test data.
- `.devloop/SESSION.md`, `task.md`, `review.md`, `verify.log` (gitignored working files; nothing in them is needed beyond this note).
- `scripts/production-db.sh` runs only where the owner pastes the production connection string; never in a cloud session.

## Local test notes

On the laptop (Windows), `pnpm test` has 9 known local-only failures that CI doesn't have: the outbox file mode, four database-target guard tests, and search timing budgets (golden p95, retrieval p95, search-filters integration and in-memory). The full browser suite passed (37 tests) on P17.2.
