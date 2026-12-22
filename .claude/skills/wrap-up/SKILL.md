---
name: wrap-up
description: Save a handoff note before stopping for the day, so the next session can pick up exactly here with /resume-work. Use when the user says /wrap-up, "I'm stopping", "save where we are", or "that's it for today".
---

# Wrap up

1. Don't start new work. If a tool call or a test run is in progress, let it finish.
2. Gather: current branch, `git status --porcelain`, the step in `.devloop/task.md`, whether it's ticked in
   `.devloop/ROADMAP.md`, the last line of `.devloop/review.md`, and `git log --oneline origin/main..HEAD`.
3. Don't commit half-done work unless the user asks. Uncommitted changes are fine: `/resume-work` finds them.
   If the user wants a checkpoint commit, use `git commit -m "wip(<step id>): <what's done>"` on the step branch
   (`feat/…`, `fix/…`, `docs/…`, `chore/…`), never on the phase branch or `main`, and don't push it.
4. Add an entry at the **top** of `.devloop/SESSION.md` (create the file with a `# Session log` heading if it's missing),
   in the format below. Keep only the 10 newest entries.
5. Tell the user in 3-5 lines: what was saved, what's uncommitted, and that a new session starts with `claude`, then `/resume-work`.
   Remind them not to switch branches or run `git stash` / `git checkout .` with uncommitted work.

## Entry format

```
## <YYYY-MM-DD HH:MM> — <step id> <title>: <done | in progress | blocked | waiting on owner>
- Branch: <name>
- Done: <1-3 bullets>
- Left to do: <1-3 bullets, or "nothing">
- Uncommitted: <files, or "none">
- Waiting on owner: <action, or "nothing">
- Next: <the single next action>
```
