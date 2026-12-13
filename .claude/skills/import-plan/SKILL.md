---
name: import-plan
description: Turn a plan pasted from ChatGPT (.devloop/chatgpt-plan.md) into .devloop/SPEC.md and .devloop/ROADMAP.md, checked against the real code. Use when the user says /import-plan, "import the plan", or pastes a new plan from ChatGPT.
---

# Import a plan

Input: `.devloop/chatgpt-plan.md`. Do not write any app code in this skill, and don't modify the project's existing `docs/`.

1. Read the plan, `CLAUDE.md`, `.devloop/WORKFLOW.md`, `package.json`, the relevant existing docs in `docs/`,
   `git log --oneline -30` and `git tag`, and look through the repo.
   The plan may be based on an older snapshot, so the code and git history win over what the plan says.
2. Write `.devloop/SPEC.md` from the plan's SPEC part. Keep its structure. Fix anything that contradicts the
   real code (versions, table names, existing routes, existing components) and mark each fix with `<!-- changed: reason -->`.
3. Write `.devloop/ROADMAP.md` from the ROADMAP part:
   - **Renumber phases to continue the project's history.** If the last finished project phase is 7, the plan's
     Phase 1 becomes Phase 8 and its steps P8.1, P8.2, and so on.
   - Format:
     ```
     ## Phase 8: <name>
     Goal: <what works at the end>
     - [ ] P8.1 <title>: <description>. Done when: <check>
     ```
   - Mark steps the repo already satisfies as `[x]` with `(already done: <evidence, e.g. commit hash>)`.
   - Merge steps that only produce reports or audits into the first real step that needs them, unless the user wants them separate.
   - Split steps bigger than ~45 minutes (P8.3a, P8.3b...). Add missing prerequisite steps.
4. Log every change to the plan in `.devloop/DECISIONS.md`: `- YYYY-MM-DD import: <what changed> (why)`.
5. Report to the user:
   - phases with step counts and how many are already done
   - plan changes in 3-8 bullets
   - up to 5 open questions where the plan is vague or conflicts with the code. Wait for the answers,
     then update SPEC/ROADMAP.
6. When the user is happy, commit the plan files on a branch, never on `main`: propose
   `git switch -c chore/devloop-plan`, then `git add .devloop .claude CLAUDE.md` and `git commit -m "chore: add devloop plan"`.
   Ask whether to push it and open a PR, or keep it local until the first phase branch.
