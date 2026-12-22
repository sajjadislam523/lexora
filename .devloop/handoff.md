# Handoff: laptop → cloud session (2026-12-22)

The work moves from the owner's laptop to a cloud Claude Code session. Everything is pushed; nothing lives only on the laptop.

## Where things stand

- **Phase:** 10, Writing Intelligence and Assessment. Branch `phase/10-writing-assessment`. Plan: `.devloop/ROADMAP.md`; every plan change is in `.devloop/DECISIONS.md`.
- **Merged into the phase branch:** P10.0 (#123), P10.6 criteria (#124), P10.8a model-answer reader (#125), P10.8b model answers on the attempt page (#126), P10.7a assessment endpoint (#127).
- **Open step PRs, stacked, each cut from the one before.** CI merges each once `verify` passes; never merge them yourself.
  - #128 `feat/10.7b-self-assessment`: the self-assessment form and list on the attempt page. Reviewer PASS.
  - The P10.7c PR, `feat/10.7c-history-estimate`: the latest estimate on each history row. Reviewer PASS. It holds this note too. While #128 is open, it also shows #128's commit; once #128 merges, rebase it on `origin/phase/10-writing-assessment` (`git rebase` drops the merged commit) and force-push with `--force-with-lease`.
- **Waiting on the owner:**
  - PR #122 (Phase 9 → `main`): run the production content import before adding the `owner-approved` label (docs/specs/phase-9-release-runbook.md).
  - Two Speaking drafts held back from the Phase 8 content review: `part-2-taught-by-someone-younger`, and `part-3-learning-across-generations`, which follows it.
  - The P10.6 criteria wording (`src/writing/criteria.ts`) is for the owner to read in the Phase 10 PR.

## Next

1. Once #128 and the P10.7c PR have merged, switch to `phase/10-writing-assessment` and pull.
2. Next unchecked step: **P10.9a**, then P10.9b, P10.9c, P10.1, P10.2, P10.3, P10.4a, P10.4b, P10.5a, P10.5b, P10.10 and P10.11 (`.devloop/ROADMAP.md`). Use `/next-step`: a step branch from the phase branch, verify, reviewer, tick, commit, PR.
3. At the end of the phase, write its release runbook and open the Phase 10 PR into `main` for the owner. Then Phases 11–13.

## Only true on the laptop (Windows, Docker Postgres)

These fail locally but pass in CI. Don't chase them unless CI fails too.

- `test/database-target.test.ts`: the 3 guarded-command tests.
- `test/account-email-delivery.test.ts`: the outbox file-mode test, because Windows has no POSIX file modes.
- Search speed and golden checks:
  - `retrieval-benchmark` and `search-golden` integration tests: p95 under 50 ms;
  - `search-filters` (in memory and PostgreSQL): timeouts.
- In the last full run, two more suites had their setup/cleanup hook time out at 10 s on the laptop's database, while all their tests passed: `account-email.integration` (`afterAll`) and `language-page.integration`. They seem slow-local-DB timeouts too, but they're new: check they pass in CI.
- `e2e/language-pages.e2e.ts` can time out right after a server start; it passes on a re-run.
- `next dev` rewrites `AGENTS.md`; restore it with `git restore AGENTS.md` and don't commit the change.
- The laptop's working-tree files use CRLF line endings. A cloud checkout won't, so ignore any CRLF steps in old notes.

## Conventions worth knowing

- Conventional Commits with the step ID. No attribution lines in commits or PR bodies.
- Never add, remove or simulate the `owner-approved` label, and never merge into a phase branch or `main`.
- Phase 10 defaults chosen without the owner (in DECISIONS.md):
  - model answers can be opened while writing, closed at first;
  - P10.7c is its own step;
  - the complete body stays `{ elapsedSeconds }`;
  - no new permanent Playwright test; temporary browser checks are deleted before commit;
  - the thresholds 3/4/3 are first guesses.
