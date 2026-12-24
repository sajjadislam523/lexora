# Phase 20 — Task 1 Maps: specification

Written: 24 December 2026 · Branch: `phase/20-task-1-maps`, cut from Phase 19's · Release: `v0.20.0`

Task 1 gains the visual it lacks: two maps of one place at two times. Learners describe what changed. No AI, no new page: map prompts appear in the Task 1 library like the others.

## 1. The data

A new visual kind, `map`, in a Task 1 prompt's `visual`. It holds exactly two maps, earlier first, each with a label and 3–14 features. A feature is a rectangle on a grid of 16 by 12 units: its kind (`building`, `green`, `water`, `road`, `open`), its label, its north-west corner and its size. The same label on both maps is the same feature. North is always at the top.

`pnpm content:check` refuses a map a learner couldn't read: features off the grid or overlapping (only a road may cross water or another road), a label that doesn't fit inside its feature at 320px, and a crossing over a label. The format is in [content/README.md](../../content/README.md) and the rules in `src/writing/map.ts`.

**No migration.** `writing_prompts.visual` stores the visual as JSON, so a new kind needs no database change.

## 2. The drawing

Labels are printed on the features, so there is no key and colour is never the only signal. The two maps stand one above the other, in light and dark. To a screen reader they are one image, and a table says where each feature is on each map ("north-west", "not there", "north-east (smaller)"), worked out from the same numbers. Everyone can open it ([DESIGN.md §9.16](../DESIGN.md)).

## 3. The prompts

Four original prompts, as drafts: an office roof, an airfield that became a film studio, a cinema that became a climbing centre, and a quarry with planned changes. The owner reads them in the [worksheet](phase-20-content-review.md). Only the approved ones are published.

## 4. Release order: deploy first, then import

This is the reverse of Phases 18 and 19. `v0.19.0` can't draw a map, so a published map prompt imported before the deploy would break its page. The label comes first, then the import. There is no migration. Until the import, `v0.20.0` shows the Task 1 library as it was.

## 5. Not in this phase

Curved or diagonal features, one map or more than two, features without a name, model answers for maps, and a filter by visual kind.
