# Lexora: portfolio material

> Written by Claude Code from the repository on 22 December 2026, for the owner to check and edit before sharing. Every figure can be checked in the code. The screenshots show a sample learner on a local copy, with sample answers and ratings.

## In one line

Lexora helps IELTS Academic candidates find the right English for what they want to say, use it in their own writing and speaking, and remember it.

## In a paragraph

Learners often know what they mean but not the word that fits. Lexora starts there: type "alternative to however" or "preposition after responsible" and it answers with the words that fit, how each is used, and the mistakes to avoid. Saved language comes back for review when it's due. The Writing Lab and Speaking Lab then give it somewhere to be used, and Progress shows how it's going. It runs on curated content and written rules, with no AI service.

## Screens

**Search by meaning, not only by word**

![Search results for "better word for important", with a guide to which alternative fits](portfolio/explore.png)

**Write, then check your own draft**

![The Writing Lab: a Task 2 question beside a draft, with its linking words and repeated words listed](portfolio/writing.png)

**Speak, record and listen back**

![A Speaking Part 2 cue card with the preparation timer and useful expressions](portfolio/speaking.png)

**See how it's going**

![The Progress page: recent practice, saved language, a review trend and the learner's own ratings](portfolio/progress.png)

## Features

| Area                | What it does                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Language Finder** | Searches 420 published items by word, idea, function or gap in a sentence, and explains which alternative fits. Works without an account. |
| **Language bank**   | Keeps saved meanings and brings each back on a spaced-repetition schedule, with exercises made from the content.                          |
| **Writing Lab**     | 20 original Task 1 and Task 2 questions, autosave, a timer, a check for linking and repeated words, 8 model answers and self-assessment.  |
| **Speaking Lab**    | 33 original Part 1, 2 and 3 questions, timers, recording that stays in the browser, optional transcription and self-assessment.           |
| **Progress**        | Counts, recurring mistakes, recent activity and one recall trend, all from the learner's own records.                                     |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React interface]
    IDB[(IndexedDB<br/>recordings)]
  end
  subgraph Next[Next.js on Vercel]
    PUB[Public pages<br/>static or searched per request]
    APP[Signed-in pages<br/>session checked on the server]
    API[Route handlers<br/>origin, session, rate limit, Zod]
    ENG[Rule-based engines<br/>search, exercises, writing check]
  end
  YAML[Content in Git<br/>YAML, checked in CI] -->|import| DB[(PostgreSQL)]
  UI --> PUB & APP & API
  UI <--> IDB
  PUB & APP & API --> ENG
  PUB & APP & API --> DB
```

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL with Drizzle, Better Auth, Zod, Vitest and Playwright. The details are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Case study

### The problem

A thesaurus gives ten words for "important" and no help choosing between them. The learner needs the one that fits this sentence, the preposition that follows it, and a way to have it ready in the exam.

### Decisions worth talking about

- **Rules before AI.** Search, exercises and the writing check use curated content and written rules. Answers are explainable, repeatable and free to run, and they can be tested: a benchmark of learner queries runs in CI. The cost is coverage. Lexora can only suggest language that someone has written and checked.
- **Content as code.** Every item is a YAML file, validated in CI and imported in one transaction. IDs never change, so an import can't break what learners have saved.
- **Never lose the learner's words.** Drafts save as they're typed, each save carries a revision number, and a save from an old tab is refused instead of overwriting newer text.
- **Recordings stay private.** Audio is kept in the learner's browser and never uploaded. The cost is that it doesn't follow them to another device, and the interface says so.
- **Honest numbers.** Ratings are always called the learner's own estimate. There is no predicted band, no streak and no invented percentage.

### Quality

- Tests at three levels: rules and components, PostgreSQL integration, and a production build checked over HTTP and in a browser.
- The browser tests open every page at six widths and check for broken links, sideways scrolling, console errors and visible keyboard focus.
- Every endpoint is found automatically and checked for what it must refuse. Signed-in pages run under a nonce-based Content-Security-Policy.
- CI runs every check on each pull request, and `main` changes only with the owner's approval.

### What the last pass found

Testing with the database switched off showed that signed-in learners were told "your session ended", which wasn't true. The authentication library reports an unreachable database and an ended session in the same way. Lexora now asks the database once more before believing it, and says that it isn't available when it isn't.

### What isn't there

No AI feedback, no official or predicted scores, no cloud storage for recordings, and no Listening or Reading practice. Transcription depends on the browser, and recording in Safari and Firefox needs a check on real devices.

### How it was built

By one owner working with Claude Code, in phases. Each phase has a written plan, a log of every change to that plan, and a pull request that only the owner can approve.
