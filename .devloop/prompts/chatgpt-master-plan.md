Paste everything below into ChatGPT (one new chat), after filling in the parts in [brackets].
Answer its questions, then copy its FINAL plan (use the copy button under the reply) into .devloop/chatgpt-plan.md.

-----------------------------------------------------------------------

You are a senior software architect. Help me plan a project that an AI coding agent (Claude Code) will build
step by step, with me reviewing each step.

## Project
Name: Lexora
Idea: [2-5 sentences: what it does, who it's for. e.g. "Helps IELTS learners learn useful English phrases and
sentences through a browsable library, flashcards and quizzes, with progress tracking."]
Stack: [e.g. Next.js (App Router), TypeScript, TailwindCSS, Node.js/Express, MongoDB]
Current state: [e.g. "Next.js app created, landing page done, nothing else" or "empty repo"]
Constraints: [e.g. solo developer, free hosting, MVP in 4 weeks, portfolio-quality code]

## What I need
First, ask me up to 5 questions if anything important is unclear. Then, after I answer, give the final plan in
exactly this markdown structure:

# SPEC
## Overview
## Users and core user flows
## Features (MVP)
For each: name, what it does, acceptance criteria
## Not in MVP (later)
## Data model
Collections/tables, fields with types, relations
## API
Method, path, purpose, request/response shape
## Pages and components
Route, purpose, main components
## Tech decisions
Library choices and why, folder structure, env variables needed

# ROADMAP
5-8 phases. Each phase ends in something I can run and see. Each step is small (15-45 minutes of work) and testable.
Use exactly this format:

## Phase 1: <name>
Goal: <what works at the end of this phase>
- [ ] P1.1 <step title>: <one-line description>. Done when: <how to check>
- [ ] P1.2 ...

Keep steps in dependency order. Don't skip setup steps (env config, DB connection, error handling, deployment).
