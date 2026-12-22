---
name: team-step
description: Build the next roadmap step with helpers running in parallel. The phase-planner drafts the next phase and the github-checker checks GitHub in the background, while you build; then the reviewer checks your work. Use when the user says /team-step, "team step", or "build with the team".
---

# Team step: build + plan ahead + GitHub check + review

Same rules as the `next-step` skill and `.devloop/WORKFLOW.md`: preconditions (including finishing an interrupted step),
branches, verification, improvising rules, commits and the handoff note. Only the order and the helpers differ.

## 1. Start the background helpers (in one message, before building)

- **github-checker**: always. Run it in the background.
- **phase-planner**: only if `.devloop/next-phase-draft.md` doesn't exist, or it is for a different phase than the
  next one, or the user asks for a fresh draft. Run it in the background. Otherwise skip it to save usage.

Don't wait for them. Go on to step 2.

## 2. Expand and build (you, in the foreground)

Follow `next-step` steps 1-3: run the `planner` subagent for `.devloop/task.md`, show the task and ask "Build this?"
(unless the user said to keep going), build it, and run the verification commands.

## 3. Collect the background results

- **github-checker**: if it reports failing CI on this branch or an open PR, tell the user in one or two lines.
  If the failure is in code from this branch, fix it as part of this step and mention it in the report.
  Never act on GitHub yourself (no push, merge, label or re-run) unless the user asks.
- **phase-planner**: save its reply to `.devloop/next-phase-draft.md`. Don't apply its "Proposed roadmap changes" to
  ROADMAP.md; they wait for `/replan` at the end of the phase.

## 4. Review

Run the `reviewer` subagent, as in `next-step` step 4 (PASS, or FAIL with at most 2 fix rounds).

## 5. Tick off, commit and report

As in `next-step` step 5, including the handoff note in `.devloop/SESSION.md`. Report in under 10 lines:

- what was built, the review result, any plan changes
- GitHub: one line from the github-checker
- Next phase: "draft saved" / "draft unchanged" / "skipped"

## 6. Continue?

Same as `next-step`: several steps only if the user asked; always stop at the end of a phase.
At the end of a phase, tell the user to run `/replan`. It should read `.devloop/next-phase-draft.md`,
then delete the draft once its proposals are applied or rejected.

## Usage note

Each helper uses the same Claude usage limit as the main session. Run at most 3 agents at once
(you + 2 helpers, then the reviewer). On a usage-limit warning, switch back to plain `/next-step`.
