---
name: next-step
description: Build the next unchecked step of .devloop/ROADMAP.md. The planner subagent expands it into a task, you build it, the reviewer subagent checks it, then you tick it off and commit on the phase branch. Use when the user says /next-step, "next step", "continue", or "keep going".
---

# Next step: expand → build → verify → review → tick off

Follow `.devloop/WORKFLOW.md` (branches, verification, improvising rules).

## 0. Preconditions

- `.devloop/ROADMAP.md` must exist. If it doesn't, tell the user to run `/import-plan` first.
- `git status --porcelain`: if anything outside `.devloop/` is uncommitted and `.devloop/task.md` is for a step that is
  still unchecked, this is an interrupted step: say so and offer to finish it (continue from step 2 with the existing
  task, without re-planning). Otherwise stop and ask the user to commit or stash.
- Branch: `git branch --show-current`. A step branch (`feat/`, `fix/`, `docs/`, `chore/`) for the step being built, or the
  current phase branch, is fine. If it's `main`, or a branch for a different phase than the next step's phase:
  `git fetch origin`, then propose `git switch -c phase/<n>-<short-name> origin/main` and wait for the user's OK.
- If the current step branch's PR has already been merged into the phase branch, switch back to the phase branch and
  pull it before starting the next step (ask first if anything is uncommitted).

## 1. Expand the step

Run the `planner` subagent. It picks the first unchecked roadmap step (or the one the user named, such as
"/next-step P9.3") and returns a detailed task. Save it to `.devloop/task.md`.

- `ALL_DONE`: congratulate the user, suggest `/replan`, and stop.
- Show the user the task title, step ID and acceptance criteria (3-6 lines).
  Unless they said to keep going without asking, ask "Build this?" and wait.

## 2. Build

Implement `.devloop/task.md`. Respect "Out of scope". Follow `.devloop/SPEC.md`, `CLAUDE.md` and the project's existing patterns.
Apply plan changes only as `.devloop/WORKFLOW.md` → "Improvising" allows. Log them in `.devloop/DECISIONS.md`
(`- YYYY-MM-DD P9.3: <change> (why)`).

## 3. Verify

Run the verification commands from `.devloop/WORKFLOW.md`, appending all output to `.devloop/verify.log`
(start the file fresh for each step). Fix failures and re-run.
If tests can't run because Postgres/Docker is down, ask the user to start Docker Desktop instead of skipping them.

## 4. Review

Run the `reviewer` subagent and save its reply to `.devloop/review.md`.

- `PASS` → step 5.
- `FAIL` → apply the fixes, then repeat steps 3-4. After 2 FAIL rounds, stop, show the review, leave the changes uncommitted,
  and write a handoff entry (see "Handoff note") with status `blocked`.
- If you are confident a FAIL item is wrong, tell the user instead of blindly applying it.

## 5. Tick off and commit

- In `.devloop/ROADMAP.md` change the step's `- [ ]` to `- [x]`.
- Work on a step branch cut from the phase branch (`feat/<n>-<slug>`, or `fix/`, `docs/`, `chore/`), never on `main`.
  `git add -A` then commit with Conventional Commits and the step ID, for example
  `git commit -m "feat(content): P8.3 writing prompt schema"`.
- Push the step branch and open a non-draft PR into the phase branch (CLAUDE.md → Git workflow). CI merges it when
  `verify` passes; never merge it yourself. Update the docs the step changes (`docs/`, `content/README.md`) in the same PR.
- Write a handoff entry (see "Handoff note") with status `done` (or `waiting on CI` while the step PR is open).
- Report in under 8 lines: what was built, files touched, any plan changes, review result, what to check by hand.

## 6. End of phase / continue

- If this finished a phase: tell the user what they can now run and see, then propose
  `git push -u origin <branch>` and a PR to `main` with a summary of the phase's steps.
  Push and open the PR only after the user says yes. Never merge it yourself. Then suggest `/replan`.
- If the user asked for several steps ("do 3 steps", "finish phase 9"), go back to step 1 until done.
  Always stop at the end of a phase.

## Handoff note

Whenever a step ends (done, blocked, or the user stops it), add an entry at the top of `.devloop/SESSION.md`
in the format from the `wrap-up` skill, and keep only the 10 newest entries. It's gitignored: don't commit it.
`/resume-work` reads it in the next session.
