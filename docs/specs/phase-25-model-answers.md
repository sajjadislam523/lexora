# Phase 25 — More Model Answers: specification

Written: 27 December 2026 · Branch: `phase/25-model-answers` · Release: `v0.25.0`

Only 8 of the 36 published Writing prompts have a model answer. This phase adds nine. The owner said "Yes, model answers" on 27 December 2026, without naming a number or an order. Content only: no code, no migration, no new dependency.

## 1. Which prompts, and why

| Prompt                           | Task | Kind                   | Topic       | Level        |
| -------------------------------- | ---- | ---------------------- | ----------- | ------------ |
| `task-1-staff-training-hours`    | 1    | Bar chart              | Work        | Intermediate |
| `task-1-home-technology`         | 1    | Table                  | Technology  | Advanced     |
| `task-1-office-roof`             | 1    | Maps, past and today   | Work        | Beginner     |
| `task-1-quarry-to-nature-park`   | 1    | Maps, now and planned  | Environment | Advanced     |
| `task-2-free-study-afternoon`    | 2    | Opinion                | Education   | Beginner     |
| `task-2-rural-bus-cuts`          | 2    | Problems and solutions | Transport   | Intermediate |
| `task-2-pay-later-shopping`      | 2    | Benefits and drawbacks | Economy     | Intermediate |
| `task-2-farmland-back-to-nature` | 2    | Discussion             | Environment | Advanced     |
| `task-2-experience-gifts`        | 2    | Two-part question      | Society     | Beginner     |

- **Task 1:** bar charts, tables and maps had no model answer. The two maps need different grammar: one describes a change that has happened, the other a plan.
- **Task 2:** one more for each essay type, on topics that had none except society.
- Nine is few enough to read in one sitting on a phone. With all nine published, 17 of the 36 prompts have an answer. The other 19 can follow in later batches.

## 2. Rules

`content/README.md` → Writing model answers, unchanged: original text, 150 to 250 words for Task 1 and 250 to 350 for Task 2, 3 to 12 notes, and estimated bands from 6.5 to 8.5 that are never called official.

## 3. Review and release

1. The answers are merged into the phase branch as drafts. Nothing shows a draft in production.
2. The owner reads them in the [worksheet](phase-25-content-review.md) and says which are ready.
3. Claude Code publishes those, writes the release runbook and opens the phase PR.
4. The owner labels it, and imports the content after the merge.

## 4. Not in this phase

Answers for the other 19 published prompts, answers for the six draft prompts, a second answer to one prompt, Speaking model answers, and any change to how answers are shown.
