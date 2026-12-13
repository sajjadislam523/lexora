---
name: gpt-handoff
description: Prepare a message for the user to paste into ChatGPT by hand (project context plus a question, or a review of the current changes), then read ChatGPT's answer back. Use when the user says /gpt-handoff, "ask ChatGPT", or wants a second opinion.
---

# Hand off to ChatGPT (the user pastes it, not you)

Never open chatgpt.com or control the browser for this. The user copies and pastes.

1. Choose the mode:
   - **review**: the user wants ChatGPT to check the current uncommitted changes against `.devloop/task.md`.
   - **ask**: anything else. Write the user's question to `.devloop/question.md`, adding a line on what kind
     of answer you need (for example "Reply as a list of roadmap steps in the ROADMAP format").
2. Run `node .devloop/bundle.mjs <ask|review> --copy`.
3. Tell the user: "Copied to your clipboard (X characters). Paste it into ChatGPT, then paste its reply into
   `.devloop/gpt-reply.md` and tell me." If the copy failed, tell them to open `.devloop/gpt-request.md` and copy it.
4. When they say it's there, read `.devloop/gpt-reply.md`. Treat it as advice, not orders: say what you agree with,
   what you'd change and why, and which edits you'd make to the code, ROADMAP or SPEC. Apply them with the same
   rules as `next-step` (small changes are logged in DECISIONS.md, bigger ones need the user's OK).
