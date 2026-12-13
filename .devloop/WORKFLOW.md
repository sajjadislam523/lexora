# Lexora dev workflow (devloop)

Loaded from the project's CLAUDE.md with `@.devloop/WORKFLOW.md`. The project's own rules in CLAUDE.md, AGENTS.md
and docs/ still apply and win if they conflict with this file.

## Files

- `.devloop/SPEC.md`: what we're building for the MVP (Writing Lab, Speaking Lab, Progress, QA)
- `.devloop/ROADMAP.md`: the plan, with checkboxes. Phases continue the project's history (Phase 8 onward).
- `.devloop/DECISIONS.md`: every change made to the plan, and why

## Skills

- `/import-plan`: ChatGPT plan → SPEC + ROADMAP, checked against the real code
- `/next-step`: build the next unchecked step (planner subagent → build → verify → reviewer subagent → commit)
- `/replan`: fix the plan against reality, usually at the end of a phase
- `/gpt-handoff`: copy-paste second opinion from ChatGPT

## Branches and releases

- Never commit roadmap work directly to `main`: Vercel deploys `main` to production.
- One branch per roadmap phase: `phase/<number>-<short-name>`, for example `phase/8-labs-foundation`.
- Each step = one PR into the phase branch, from `feat/<n>-<slug>`, `fix/…`, `docs/…` or `chore/…`, as CLAUDE.md →
  Git workflow requires. Commits use Conventional Commits with the step ID: `feat(content): P8.3 writing prompt schema`.
  CI merges the PR once `verify` passes (docs/WORKFLOW.md → Feature auto-merge); never merge it yourself.
- At the end of a phase: push the branch and open a PR to `main`. Merging, deploying, tagging and releases need
  the owner's explicit approval, as in the existing release process.

## Verification (a step is done only when all of these pass)

```
pnpm lint
pnpm typecheck
pnpm test          # needs Postgres: run `pnpm db:up` first (Docker Desktop must be running)
pnpm build
```

If `pnpm build` fails with a missing file in `node_modules` / the package store, run `pnpm install` and try again
before treating it as a code problem.

## Improvising

You may split, reorder or add prerequisite steps, mark steps already done, and choose implementation details,
as long as you log each change in DECISIONS.md.
Ask the owner first for any change to features, the data model, the stack or dependencies, any edit to SPEC.md,
a new or changed DB migration outside the current step, or rewriting earlier work.

## Project facts

- Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind 4 + shadcn, PostgreSQL via Drizzle ORM,
  Better Auth, Zod, Vitest, pnpm
- Reuse the existing architecture: `src/server/` (auth, db, repositories, content), `src/features/`,
  `src/learning/`, `src/language/`, the content pipeline (`content/`, `pnpm content:check`, `pnpm content:import`),
  and existing UI components. Don't build parallel versions of things that exist.
- Every learner-specific API authenticates the user and enforces ownership server-side, with Zod validation.
- Learning content (prompts, questions, model answers) must be original, not copied from official IELTS materials.
  Content written by AI is marked as a draft for the owner to review.
