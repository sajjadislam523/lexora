# Phase 19 — Release runbook

Written: 24 December 2026 · For: the owner, releasing `phase/19-word-order` to `main` (`v0.19.0`)

**This runbook is authoritative for the Phase 19 release.** Every step in it is owner-run. Claude Code never labels the phase PR, never merges it and never connects to production for it. Follow the sections in order.

**One migration and one content import, both before the label.**

- **Migration 0013** adds an empty `practice_order` column to `examples` and one new exercise type. It changes no existing value. The new code reads that column, so **deploying before the migration would break Practice**. The running `v0.18.0` ignores it, so applying it early is safe.
- **The import** fills the column in for 67 examples. No sentence changes and nothing new is published. Learners see no difference until the deploy.

## 1. Read before you approve

- [ ] **What learners will see.** Practice sometimes asks "Put the words in order": part of an example sentence is shuffled, and the learner presses the words in order. It is asked for 67 of the 442 meanings, in turn with their other exercises.
- [ ] **How the sentences were chosen.** Claude Code marked them, and a second Claude reader tried to find another valid order for each. No person has read them. The [list](phase-19-word-order-worksheet.md) takes a few minutes; reading it is optional and can also happen after the release.
- [ ] **One changed line.** The note about a repeated mistake now says "You answered “…” 2 times" instead of "You typed".

## 2. Check the branch (read-only)

```bash
git fetch origin --tags
git log --oneline origin/phase/19-word-order..origin/main    # nothing
git rev-parse origin/phase/19-word-order                     # must equal the head commit on the phase PR
git diff --stat v0.18.0 origin/phase/19-word-order -- drizzle/ package.json pnpm-lock.yaml   # only drizzle/0013_word_order.sql and drizzle/meta/
git diff --stat v0.18.0 origin/phase/19-word-order -- content/ | tail -1   # 68 files: content/README.md and 67 in content/items/
```

If the first command prints anything, `main` has commits the phase lacks: bring them in through a `chore/` PR first. If a list differs, stop and ask why.

## 3. Prepare production (owner-run)

In Git Bash, in the repository on your computer. Each command asks for Neon's **direct** connection string (production branch, database `neondb`, "Connection pooling" off). It is hidden and never stored. Never paste it into a chat or a file. `migrate` and `import` also ask you to type `neondb` before they change anything.

```bash
bash scripts/production-db.sh counts  --ref origin/phase/19-word-order   # read-only: keep the totals for section 5
bash scripts/production-db.sh migrate --ref origin/phase/19-word-order
bash scripts/production-db.sh import  --ref origin/phase/19-word-order
```

- [ ] `counts` lists one pending migration, `0013_word_order`. **Stop** if it lists any other.
- [ ] `migrate` ends with "Pending: none".
- [ ] `import` prints `✓ imported release <n>: …` with `986 examples`. If it prints "nothing to import", this content is already there.

Then, in the Neon SQL editor on the same database, read-only:

```sql
select count(*) from examples where practice_order is not null;   -- 67
```

**If the phase PR's head changes after this**, run `import` again before labelling. It does nothing if the content is the same.

## 4. Approve and deploy

Add `owner-approved` to the phase PR `phase/19-word-order` → `main`. **Don't click Merge:** the label makes CI run the full suite on that exact commit, merge it and tag `v0.19.0`. Vercel then deploys `main`.

- If CI fails, nothing is merged. Fix it through a PR into the phase branch, then remove the label and add it again. If the fix touched `drizzle/`, run section 3's `migrate` first; if it touched `content/`, its `import`.
- After the merge, confirm the tag (`git fetch --tags && git rev-parse "v0.19.0^{commit}"` prints the merge commit) and that Vercel's production deployment of the merge commit is Ready.

## 5. Smoke test after the deploy

Signed in on the production site, with the browser's console open: no message may mention **Content Security Policy**.

- [ ] **The new exercise:** save _disease_ from its language page and practise it. The first review is "Complete the sentence"; the next one, when it is due the following day, is "Put the words in order". An item you have already practised may ask it sooner.
- [ ] Press the words, take one out, then _Check_. A wrong order shows yours struck through and Lexora's beside it. Try it once on a phone.
- [ ] **What was there before:** one other review and one drill work.
- [ ] **Data:** run `counts` again. Accounts, saved meanings and review cards are the same as before, apart from what people did in between.

## 6. Rollback

Use Vercel Instant Rollback to the `v0.18.0` deployment. Leave the migration and the content in place: `v0.18.0` ignores the new column. Until you undo the rollback or promote a deployment, Vercel doesn't put new production deployments on the domain.

To stop asking one sentence, remove its `practice.order` through a content PR and import again.

## 7. Release record (25 December 2026)

Recorded by Claude Code from GitHub, Vercel's deployment status, the live site and what the owner said.

- **Database.** On 24 December the owner confirmed that the migration ended with "Pending: none" and the import said "986 examples". Claude Code didn't see the output, and the times, the `counts` totals and the SQL check weren't recorded.
- **Label and merge.** The owner added `owner-approved` to PR #212 (head `1b1487a`) at 15:24 UTC. CI ran every check, merged it as `878876b` at 15:33 UTC and tagged `v0.19.0`, which points at the merge commit.
- **Deploy.** Vercel reported its production deployment of `878876b` as successful at 15:37 UTC.
- **Checked signed out:** the landing page, Sign-in, Explore and a word page load.
- **Checked signed in** by another Claude session, which reported it: Practice, the language bank and a word page load, with no runtime errors in Vercel.
- **Not checked yet:** the word order exercise itself on the live site, on a computer and a phone, and the rest of section 5.
