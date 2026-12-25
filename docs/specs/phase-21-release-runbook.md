# Phase 21 — Release runbook

Written: 25 December 2026 · For: the owner, releasing `phase/21-common-mistakes` to `main` (`v0.21.0`)

**This runbook is authoritative for the Phase 21 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**One migration and one content import, both before the label.**

- **Migration 0014** adds an empty `check_patterns` column to `mistakes`. It changes no existing value. The new code reads that column, so **a deploy before the migration fails**: the word pages read the same table while Vercel builds, so the build stops and the old version stays live (corrected after the release; section 7). The running `v0.20.0` ignores it, so applying it early is safe.
- **The import** fills the column in for 168 mistakes. No sentence changes and nothing new is published. Learners see no difference until the deploy.

## 1. Read before you approve

- [ ] **What learners will see.** _Check my writing_ starts with a list called "Common mistakes": the words found in their answer, a similar mistake corrected, the reason and a link to the word's page. They can dismiss any of them.
- [ ] **The risk.** The check can still flag correct English in a sentence nobody thought of. Claude Code chose the words to look for and a second Claude reader tried twice to break them. No person has read them. The [list](phase-21-patterns-worksheet.md) is optional reading and can also happen after the release.

## 2. Before anything else

PRs #216 (release records) and #217 (security updates) go to `main` first. #217 changes `package.json`, so once it has merged, Claude Code brings `main` into the phase branch through a `chore/` PR. Then check, read-only:

```bash
git fetch origin --tags
git log --oneline origin/phase/21-common-mistakes..origin/main    # nothing
git rev-parse origin/phase/21-common-mistakes                     # must equal the head commit on the phase PR
git diff --stat v0.20.0 origin/phase/21-common-mistakes -- drizzle/   # only 0014_mistake_check_patterns.sql and drizzle/meta/
git diff --stat v0.20.0 origin/phase/21-common-mistakes -- content/ | tail -1   # 143 files: content/README.md and 142 in content/items/
```

If the first command prints anything, `main` has commits the phase lacks: tell Claude Code. If a list differs, stop and ask why.

## 3. Prepare production (owner-run)

In Git Bash, in the repository on your computer. Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

```bash
bash scripts/production-db.sh counts  --ref origin/phase/21-common-mistakes   # read-only: keep the totals for section 5
bash scripts/production-db.sh migrate --ref origin/phase/21-common-mistakes
bash scripts/production-db.sh import  --ref origin/phase/21-common-mistakes
```

- [ ] `counts` lists one pending migration, `0014_mistake_check_patterns`. **Stop** if it lists any other.
- [ ] `migrate` ends with "Pending: none".
- [ ] `import` prints `✓ imported release <n>: …` with `257 mistakes`. If it prints "nothing to import", this content is already there.

Then, in the Neon SQL editor on the same database, read-only:

```sql
select count(*) from mistakes where check_patterns is not null;   -- 168
```

**If the phase PR's head changes after this**, run `import` again before labelling. It does nothing if the content is the same.

## 4. Approve and deploy

Add `owner-approved` to the phase PR `phase/21-common-mistakes` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.21.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again. If the fix touched `drizzle/`, run section 3's `migrate` first; if it touched `content/`, its `import`.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.21.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 5. Smoke test after the deploy

Signed in on the production site, with the browser's console open: no message may mention **Content Security Policy**.

- [ ] Start any Task 2 question and write: "Some people depend of cars. We must discuss about this problem. In contrary, others agree." _Check my writing_ finds **3 common mistakes**.
- [ ] _Show in draft_ selects the words in your text, and _Dismiss_ hides one. Try it once on a phone.
- [ ] Replace the text with "How can access to the internet be improved? It depends of course on the area." It finds **no** common mistakes.
- [ ] **What was there before:** linking words and repeated words are still listed, and one review in Practice works.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 6. Rollback

Use Vercel Instant Rollback to the `v0.20.0` deployment, or the latest one before this release. Leave the migration and the content in place: older versions ignore the new column. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

To stop looking for one mistake, remove its `check` through a content PR and import again. That needs no deploy.

## 7. Release record (25 December 2026)

Recorded by Claude Code from GitHub, Vercel, the live site and a report from another Claude session.

- **Label and merge.** The owner added `owner-approved` to PR #220 (head `cc083db`) at 17:24 UTC, a minute after it was opened and before the database steps. CI ran every check, merged it as `957a816` at 17:32 UTC and tagged `v0.21.0`, which points at the merge commit. The owner merged #216 and #217 in the minutes before that.
- **First deploy: failed.** Vercel's build stopped at 17:33 UTC with `column "check_patterns" does not exist`, because migration `0014` hadn't been run. The deployment of `5f747fe` (#217) stayed live, and the public pages kept working. This runbook had wrongly said that only _Check my writing_ would break.
- **Database.** The other session reported that the owner said at 17:45 UTC that the migration and the import were done. The build that then succeeded shows that the migration ran. Nobody but the owner saw the import's output, and the `counts` totals and the SQL check weren't recorded.
- **Second deploy.** The other session redeployed `957a816` with the owner's agreement. It was ready at 17:48 UTC and serves the production domain.
- **Checked signed out:** the landing page, Sign-in, Explore, a search and three word pages load, the writing check refuses a request without a session, and Vercel shows no runtime errors.
- **Checked signed in** by another Claude session at about 17:53 UTC, which reported it: section 5's text gives 3 common mistakes, so the import ran. _Show in draft_ and _Dismiss_ work, the correct text and 11 other correct sentences gave no false alarm, linking and repeated words are still listed, there are no Content Security Policy messages, and the list fits a simulated phone width.
- **Missed, from the same report:** "We discussed about it" and "People often discuss about pollution". The owner asked for a fix, which came after this release as a content change.
- **Not checked yet:** a real phone, a review in Practice, and the `counts` comparison.

**For the next release with a migration:** the database steps come before the label. Labelling first is safe for learners only as long as the build itself reads the new column.
