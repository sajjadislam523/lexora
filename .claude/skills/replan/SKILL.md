---
name: replan
description: Check the roadmap and spec against the real code and propose an updated plan. Use at the end of a phase, when the plan feels wrong, or when the user says /replan or "update the plan".
---

# Replan

Do not write any app code in this skill.

1. Read `.devloop/WORKFLOW.md`, `.devloop/SPEC.md`, `.devloop/ROADMAP.md`, `.devloop/DECISIONS.md`, and `git log --oneline -30`, and look at the code.
   If `.devloop/next-phase-draft.md` exists, read it too: its refined steps and proposed changes are input for the next phase.
   After the user decides on them, delete the draft file.
2. Find:
   - steps marked done that aren't really done, and done work that has no step
   - remaining steps that are now wrong, too big, missing a prerequisite, or no longer needed
   - SPEC parts the code has drifted from
   - risks: missing error handling, auth, validation, tests, or deployment steps
3. Show the user a short proposal: what to change and why, with at most 10 bullets, grouped as
   **Small (I'll apply)** and **Needs your OK** (any feature/scope/stack/data-model change).
4. Wait for the user's answer. Then edit ROADMAP/SPEC, log each change in `.devloop/DECISIONS.md`,
   and commit with `git commit -m "plan: replan after <phase>"`.

If the user wants an outside opinion, offer `/gpt-handoff` so they can ask ChatGPT about the proposal.
