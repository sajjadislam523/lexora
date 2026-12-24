# Phase 17 — Release runbook

Written: 24 December 2026 · For: the owner, releasing `phase/17-polish` to `main` (`v0.17.0`) · Steps: [.devloop/ROADMAP.md](../../.devloop/ROADMAP.md) → Phase 17

**This runbook is authoritative for the Phase 17 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**No migration and no content import.** Phase 17 changes only how pages look, and their tests. But the label releases at once: CI merges and Vercel deploys with no further question, so read section 1 first.

## 1. Read before you approve

- [ ] **Selected options look slightly different** (P17.1). The active tab and the chosen Focus and Theme options have an outline; Focus also has a tick, as do pressed filters. A chosen answer has a dot, the collapsed sidebar's current page a bar, and the header's current link an underline.
- [ ] **On a phone, the public header is a little tighter** (P17.2): less space after the logo and beside _Sign in_, so that it fits a 320px screen.
- [ ] **A signed-in "page not found" starts in the chosen theme** (P17.3), and so does the page shown when the server can't answer.
- [ ] **Known limits:** if the root layout itself fails on the server, the page can still be light for an instant. Next.js's own last-resort error page follows the device, not the learner's choice.
- [ ] **Look at it yourself:** run the branch (`pnpm dev`) and open `/design-system`, which shows every selected state.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/17-polish..origin/main           # must print nothing
git rev-parse origin/phase/17-polish                            # must equal the head commit on the phase PR
git diff --stat v0.16.0 origin/phase/17-polish -- drizzle/ content/ package.json pnpm-lock.yaml   # must print nothing
```

If the first command prints anything, `main` has commits the phase lacks: bring them in through a `chore/` PR first. If the last one prints anything, stop and ask why.

## 3. Approve and deploy

Add `owner-approved` to the phase PR `phase/17-polish` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.17.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.17.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 4. Smoke test after the deploy

On the production site, with the browser's console open: no message may mention **Content Security Policy**. The Phase 16 smoke test ([its runbook](phase-16-release-runbook.md#5-smoke-test-after-the-deploy), section 5) isn't recorded yet; you can do both now.

- [ ] **Page not found:** signed in, with _Dark_ chosen and your device set to light, open `/writing/no-such-page` and reload it. It is dark from the first moment, with no white flash.
- [ ] **Selected states:** in Settings, the chosen Focus and Theme options have an outline and a tick. Collapse the sidebar: the current page has a bar.
- [ ] **On your phone, signed out:** the landing page's header is on one row and the page doesn't scroll sideways.
- [ ] **Light:** choose it; the pages are as before, apart from the marks above.
- [ ] **Unchanged:** answer a review and save a word; both are there after a reload.

## 5. Rollback

Use Vercel Instant Rollback to the `v0.16.0` deployment. Until you undo the rollback or promote a deployment, Vercel doesn’t put new production deployments on the domain. There is nothing to undo in the database or in learners' browsers.

## 6. Release record (24 December 2026)

Recorded from GitHub, Vercel's deployment status and the live site by Claude Code on 24 December 2026, in the replan after Phase 17.

- **Label and merge.** The owner added `owner-approved` to PR #201 (head `3e66618`) at 04:50 UTC. CI ran every check, merged it as `6fa506c` at 04:59 UTC and tagged `v0.17.0`, which points at the merge commit.
- **Deploy.** Vercel reported its production deployment of `6fa506c` as successful at 05:00 UTC.
- **Database.** Nothing ran: no migration and no content import.
- **Smoke test.** Run on 24 December for the owner by another Claude session, signed in on a desktop browser, for Phases 16 and 17 together: themes, no white flash, the marks on selected options, the 320px width, a review and a saved word all passed. A real phone and the recording player weren't tested.
- **One check failed:** no console message may mention the Content-Security-Policy, but five pages report a blocked `eval`. Zod tests once whether the browser allows `eval`, and the Content-Security-Policy refuses and reports it on Sign-in, Sign-up, Explore, Finder and Settings. Confirmed on the live site on the three signed-out pages. Zod catches the refusal and works without it, so nothing is broken for learners. The browser tests missed it because they read console errors, not policy violations. The fix is proposed for Phase 18.
