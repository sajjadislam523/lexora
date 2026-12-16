---
name: resume-work
description: Pick up the project where the last session stopped. Reads the handoff log and the real git/roadmap state, works out whether a step was interrupted, and recommends exactly what to do next. Use when the user says /resume-work, "where did I leave off", "continue from last time", or starts a new session after a break.
---

# Resume work

This skill only reads and reports. It doesn't edit, commit, push, switch branches or discard anything,
unless the user picks an option afterwards.

## 1. Gather the facts (in one go)

- `.devloop/SESSION.md`: the latest entry, if the file exists
- `git branch --show-current`, `git status --porcelain`, `git stash list`, `git worktree list`
- `git log --oneline -8`, plus `git log --oneline origin/main..HEAD` and `git log --oneline HEAD..origin/main` after `git fetch origin`
- `.devloop/ROADMAP.md`: the first unchecked step and its phase; whether the phase it belongs to is otherwise complete
- `.devloop/task.md`: which step ID it's for. `.devloop/review.md`: its first line (PASS/FAIL)
- Whether `.devloop/next-phase-draft.md` exists
- Start the `github-checker` subagent in the background, if it exists, for open PRs and CI

The git and roadmap state are the truth. If SESSION.md disagrees with them, trust git and say so.

## 2. Work out which situation this is

- **A. Clean, between steps:** no uncommitted changes outside `.devloop/`, and the last step is ticked and committed.
  → The next step is the first unchecked one.
- **B. Interrupted step:** uncommitted changes, and `task.md` is for a step that is still unchecked.
  → Compare the changes (`git diff --stat`, then the relevant files) with the task's instructions and acceptance
  criteria. Say what looks done and what's missing.
- **C. Stopped on a failed review:** situation B, and `review.md` starts with FAIL.
- **D. Branch check:** on `main`, or on a branch for a different phase than the next step (wrong branch).
  A step branch (`feat/`, `fix/`, `docs/`, `chore/`) is normal while its step is being built.
- **H. Step PR open:** the step is ticked and committed and its PR into the phase branch is open. → Waiting for CI to
  auto-merge (or a failing check to fix). If the PR is already merged, the next move is to switch back to the phase
  branch and pull it before the next step.
- **E. Phase finished:** every step in the current phase is ticked.
  → It needs a push, a PR and `/replan` (or those were done, and it's waiting for the owner).
- **F. Waiting on the owner:** an open PR needs the owner (label, review, merge), or a GitHub step from the release
  process is still pending.
- **G. Leftovers:** stashes, or extra worktrees under `.claude/worktrees/` with work in them. Mention them; don't remove them.

More than one can apply (for example B with D). List each. The project's git rules are in `CLAUDE.md` → Git workflow.

## 3. Report (under 15 lines) and wait

```
## Where you left off
Last session: <date and one line from SESSION.md, or "no handoff note">
Branch: <name> (<N> ahead / <M> behind origin/main)
Phase: <n> <name>, <done>/<total> steps
State: <situation letter + one-line description>
<for B/C: done so far / still missing, 2-4 bullets>
GitHub: <one line from github-checker, or "not checked">
Waiting on you: <owner actions, or "nothing">

Recommended next: <one action>
Options: <2-3 numbered choices>
```

Typical options:

- A: `1. /next-step  2. /team-step  3. /replan first`
- B: `1. Finish this step (continue the build, verify, review, commit)  2. Show me the diff first  3. Discard the half-done work (asks again before deleting)`
- C: `1. Apply the review fixes and re-review  2. Show me the review`
- D: `1. Switch to <branch> (only if the tree is clean)  2. Stay here`
- H: `1. Wait for CI / fix the failing check  2. Switch to the phase branch and pull (if already merged), then /next-step`
- E: `1. Push and open the phase PR  2. /replan`

Then wait for the user's choice. For "finish this step", continue from `next-step` step 2 using the existing
`.devloop/task.md`, without re-planning. Never discard changes without a second explicit yes.
