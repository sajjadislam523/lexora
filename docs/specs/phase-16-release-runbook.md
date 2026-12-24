# Phase 16 — Release runbook

Written: 23 December 2026 · For: the owner, releasing `phase/16-dark-mode` to `main` (`v0.16.0`) · Specification: [.devloop/SPEC.md](../../.devloop/SPEC.md) → F. Dark mode

**This runbook is authoritative for the Phase 16 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it.

**No migration and no content import.** Phase 16 changes how pages look, plus one command in `scripts/production-db.sh`. Nothing has to happen on the database before the label. But the label releases at once: CI merges and Vercel deploys with no further question, so read section 1 first.

## 1. Read before you approve

- [ ] **Learners whose device is dark will see Lexora dark** as soon as this is deployed, because the default is _Match device_. They can choose _Light_ in Settings → Appearance, or in the footer of the public pages. If you'd rather everyone stays light until they choose dark, say so before you label: it is a small change.
- [ ] **The choice belongs to the browser,** not to the account: a learner chooses again on another device, and it survives signing out.
- [ ] **Look at it yourself:** run the branch (`pnpm dev`), open Settings → Appearance and choose _Dark_. `/design-system` shows every colour and component.
- [ ] **Known limit:** a signed-in "page not found", and the page shown when the whole app fails, can be white for an instant before they turn dark.
- [ ] **Emails and printed pages stay light,** on purpose.

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/16-dark-mode..origin/main        # nothing, or only PR #187's merge
git rev-parse origin/phase/16-dark-mode                         # must equal the head commit on the phase PR
git diff --stat v0.15.0 origin/phase/16-dark-mode -- drizzle/ content/ package.json pnpm-lock.yaml   # must print nothing
```

If the first command prints anything else, `main` has commits the phase lacks: bring them in through a `chore/` PR first. If the last one prints anything, stop and ask why.

**PR #187** (`scripts/production-db.sh`) is separate, and either order works. The phase branch already contains its commit, because `counts` is built on it. If you release Phase 16 first, GitHub will show #187 as merged or with nothing left to merge.

## 3. Count learners' data (read-only, optional)

Phase 16 doesn't touch the database, so this isn't needed to release it. It is the count left open after Phase 15, and doing it now gives you a "before". In Git Bash, in the repository, on a branch that has the command:

```bash
git switch --detach origin/phase/16-dark-mode
bash scripts/production-db.sh counts
git switch -                                   # back to the branch you were on
```

It asks for Neon's **direct** connection string for the production branch and `neondb`, hidden; it is never stored. It prints totals only, in a read-only transaction. Keep the output, but never put the connection string in a file, a commit or a chat. Expect 12 migrations.

## 4. Approve and deploy

Add `owner-approved` to the phase PR `phase/16-dark-mode` → `main`. **Don't click Merge:** the label makes CI run every check on that exact commit, merge it and tag `v0.16.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.16.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 5. Smoke test after the deploy

On the production site, with the browser's console open: no message may mention **Content Security Policy**.

- [ ] **Signed out:** choose _Dark_ in the landing page's footer. It changes at once. Reload: it is dark from the first moment, with no white flash.
- [ ] **Signed in:** Home, Practice, a Writing prompt with a chart, a Speaking question and Progress are readable in dark. Settings → Appearance shows _Dark_ as chosen.
- [ ] **Match device:** choose it, then switch your device between light and dark. The page follows without a reload.
- [ ] **Light:** choose it; the site looks as it did before this release, apart from the new control in Settings and the footer.
- [ ] **On your phone:** the same choice in Settings, and the browser's own controls (the date field, the recording player) match the theme.
- [ ] **Unchanged:** answer a review and save a word; both are there after a reload.

## 6. Rollback

Use Vercel Instant Rollback to the `v0.15.0` deployment. Until you undo the rollback or promote a deployment, Vercel doesn’t put new production deployments on the domain. There is nothing to undo in the database. The choice left in learners' browsers is ignored by `v0.15.0`, and applies again when Phase 16 returns.

## 7. Release record (23 December 2026)

Recorded from GitHub and Vercel by Claude Code on 24 December 2026, in the replan after Phase 16.

- **Label and merge.** The owner added `owner-approved` to PR #195 (head `7ef4302`). CI ran every check, merged it as `6eae256` at 18:18 UTC and tagged `v0.16.0`, which points at the merge commit.
- **PR #187** showed as merged three seconds later (`0beb237`): its commit was already in the phase branch, so nothing was left to merge.
- **Deploy.** Vercel reported its production deployment of `6eae256` as successful at 18:19 UTC.
- **Database.** Nothing ran: no migration and no content import. `main` has 12 migrations, as before.
- **Default theme.** Released as built: _Match device_, so learners whose device is dark see the dark theme (section 1).
- **Count of learners' data (section 3).** Run by the owner on 23 December 2026 at 19:56 UTC, after the release: 12 migrations, newest `0011_practice_types`, none pending; 1 learner, 2 saved meanings, 2 review cards, 6 review answers, 0 Writing attempts and 0 Speaking attempts.
- **Smoke test (section 5).** Run on 24 December 2026 together with Phase 17's; the results, and the one check that failed, are in [its release record](phase-17-release-runbook.md#6-release-record-24-december-2026). The parts on a real phone weren't tested.

Known limits carried into Phase 17: the white instant on a signed-in "page not found" and on the page shown when the whole app fails (section 1); the Focus choice in Settings and the segmented tabs show their selected option by colour only; at 320px the signed-out header is wider than the screen.
