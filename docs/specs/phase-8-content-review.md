# Phase 8 — Content review worksheet

Written: 14 December 2026 · For: the owner · Content: 63 drafts for the Writing and Speaking Labs

> **Review record (22 December 2026).** The owner asked Claude Code to do this review for them and to tick what it recommends. Claude checked all 63 drafts against the checklist, including every figure in the Task 1 data, text alternatives and model answers, and that the linked senses fit their phrases. It ticked 61, which are published with `reviewer: claude-for-owner`, so the record shows the review was delegated, not done by the owner. Two stay drafts for the owner to decide:
>
> - `part-2-taught-by-someone-younger`: the topic is close to Part 2 cards that circulate widely in test-preparation material about learning something from a younger person. Claude can't check the wording against real test books, so the owner should judge whether it is original enough.
> - `part-3-learning-across-generations`: it follows that card, and a published Part 3 question needs its card published. The question itself is fine.
>
> **Decided the same day, after `v0.13.0`:** the owner read both in full and chose Claude's suggested rewrite of the card, which asks about an everyday task the learner now does differently. Both are published. All 63 files are now published.

Claude drafted everything listed here. All 63 files were `status: draft`: 20 Writing prompts, 8 model answers and 35 Speaking questions. **Only the owner ticks a box here**, or someone the owner asks to, as in the review record above.

**When:** after P9.3b, the prompt page, and before Phase 9 is released (owner decision, 15 December 2026, [DECISIONS.md](../../.devloop/DECISIONS.md)). Learners see none of this content until it is published (P9.2b). Speaking questions aren't shown until Phase 11, but reviewing both together is simpler.

## How to review

1. Read each file, or ask Claude Code to show you the text. On your own computer, `LEXORA_SHOW_DRAFTS=1 pnpm dev` (in PowerShell, `$env:LEXORA_SHOW_DRAFTS="1"; pnpm dev`) lists the draft Writing prompts at `/writing/task-1` and `/writing/task-2`, labelled _Draft_. Each one opens with its question, instructions and chart, as learners will see it. The text alternative is only for screen readers, so read that in the file. Model answers show on an attempt's page, under _Model answers_ (from P10.8b); Speaking questions have no screen yet.
2. Check it against the [Writing and Speaking checklist](../../content/README.md#writing-and-speaking), and look at "Check especially" below.
3. Tick the box if it is ready. If it isn't, write what to change in the PR or tell Claude Code, and leave the box empty.

## How to publish

Publishing is a content PR that changes two lines in each ticked file:

```yaml
status: published
review: { author: claude, reviewer: owner, on: YYYY-MM-DD, level: editorial }
```

Claude Code can make that edit for the rows you ticked. `pnpm content:check` refuses a published file without `reviewer` and `on`. Then `pnpm content:import` takes the change to the database, as a step of that release's runbook.

- **Order.** A published model answer needs its prompt published. A published Part 3 question needs its Part 2 card published.
- **Publishing is one-way.** Once something is imported as published, the importer refuses to delete it or turn it back into a draft. It can still be corrected, or retired with `status: retired`.
- **Not ready is fine.** A draft can stay a draft, and learners never see it.

## Writing prompts

### Task 1 (8)

For every prompt, check that the text alternative matches the data.

| Ready | Prompt                                                                                              | Title                                  | Visual     | Topic       | Difficulty   | Check especially                                         |
| ----- | --------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------- | ----------- | ------------ | -------------------------------------------------------- |
| ☑     | [task-1-after-school-clubs](../../content/writing/prompts/task-1-after-school-clubs.yaml)           | After-school clubs at one school       | bar chart  | education   | beginner     | —                                                        |
| ☑     | [task-1-bike-share-cycle](../../content/writing/prompts/task-1-bike-share-cycle.yaml)               | How a bike-sharing scheme works        | process    | transport   | beginner     | Its side path is only in words, not drawn: clear enough? |
| ☑     | [task-1-clinic-waiting-times](../../content/writing/prompts/task-1-clinic-waiting-times.yaml)       | Waiting times at three clinics         | line graph | health      | advanced     | —                                                        |
| ☑     | [task-1-home-technology](../../content/writing/prompts/task-1-home-technology.yaml)                 | Technology in the home, 2005–2025      | table      | technology  | advanced     | —                                                        |
| ☑     | [task-1-phone-refurbishment](../../content/writing/prompts/task-1-phone-refurbishment.yaml)         | Giving old smartphones a second life   | process    | environment | intermediate | Its side path is only in words, not drawn: clear enough? |
| ☑     | [task-1-small-business-openings](../../content/writing/prompts/task-1-small-business-openings.yaml) | Small businesses opening and closing   | line graph | economy     | intermediate | —                                                        |
| ☑     | [task-1-staff-training-hours](../../content/writing/prompts/task-1-staff-training-hours.yaml)       | Staff training by sector and firm size | bar chart  | work        | intermediate | —                                                        |
| ☑     | [task-1-town-council-budget](../../content/writing/prompts/task-1-town-council-budget.yaml)         | How a town council spends its budget   | pie charts | government  | intermediate | —                                                        |

### Task 2 (12)

| Ready | Prompt                                                                                                  | Title                                   | Topic       | Difficulty   | Check especially                                                  |
| ----- | ------------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------- | ------------ | ----------------------------------------------------------------- |
| ☑     | [task-2-cities-at-night](../../content/writing/prompts/task-2-cities-at-night.yaml)                     | Cities that stay open late              | cities      | advanced     | —                                                                 |
| ☑     | [task-2-experience-gifts](../../content/writing/prompts/task-2-experience-gifts.yaml)                   | Experiences as gifts                    | society     | beginner     | —                                                                 |
| ☑     | [task-2-free-study-afternoon](../../content/writing/prompts/task-2-free-study-afternoon.yaml)           | An afternoon to study anything          | education   | beginner     | —                                                                 |
| ☑     | [task-2-messages-after-hours](../../content/writing/prompts/task-2-messages-after-hours.yaml)           | Work messages after hours               | work        | intermediate | —                                                                 |
| ☑     | [task-2-offices-into-homes](../../content/writing/prompts/task-2-offices-into-homes.yaml)               | Turning offices into homes              | cities      | intermediate | —                                                                 |
| ☑     | [task-2-pay-later-shopping](../../content/writing/prompts/task-2-pay-later-shopping.yaml)               | Buy now, pay later                      | economy     | intermediate | —                                                                 |
| ☑     | [task-2-recommendation-apps](../../content/writing/prompts/task-2-recommendation-apps.yaml)             | Apps that choose for us                 | technology  | advanced     | —                                                                 |
| ☑     | [task-2-repair-over-replace](../../content/writing/prompts/task-2-repair-over-replace.yaml)             | Repairing instead of replacing          | environment | intermediate | Shares a theme with `task-1-phone-refurbishment`: enough variety? |
| ☑     | [task-2-residents-decide-spending](../../content/writing/prompts/task-2-residents-decide-spending.yaml) | Letting residents decide local spending | government  | advanced     | Shares a theme with `task-1-town-council-budget`: enough variety? |
| ☑     | [task-2-rural-bus-cuts](../../content/writing/prompts/task-2-rural-bus-cuts.yaml)                       | Fewer buses to villages                 | transport   | intermediate | —                                                                 |
| ☑     | [task-2-sleep-shortage](../../content/writing/prompts/task-2-sleep-shortage.yaml)                       | Not enough sleep                        | health      | beginner     | —                                                                 |
| ☑     | [task-2-volunteer-rewards](../../content/writing/prompts/task-2-volunteer-rewards.yaml)                 | Rewarding volunteers                    | society     | intermediate | —                                                                 |

## Model answers (8)

The band is Lexora's own estimate and is never shown as an official IELTS score. For every answer, check that the band is plausible and that each linked sense fits its phrase.

| Ready | Model answer                                                                                                                          | Prompt                        | Estimated band | Check especially                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------- | ------------------------------------------------------------------------------------ |
| ☑     | [task-1-clinic-waiting-times-opposite-trends](../../content/writing/model-answers/task-1-clinic-waiting-times-opposite-trends.yaml)   | `task-1-clinic-waiting-times` | 8              | Every figure against the prompt's data                                               |
| ☑     | [task-1-phone-refurbishment-seven-stages](../../content/writing/model-answers/task-1-phone-refurbishment-seven-stages.yaml)           | `task-1-phone-refurbishment`  | 7              | Every stage and its order against the prompt's diagram; no copied stage descriptions |
| ☑     | [task-1-town-council-budget-changing-shares](../../content/writing/model-answers/task-1-town-council-budget-changing-shares.yaml)     | `task-1-town-council-budget`  | 7.5            | Every figure against the prompt's data; shares, not amounts of money                 |
| ☑     | [task-2-messages-after-hours-limits-not-a-ban](../../content/writing/model-answers/task-2-messages-after-hours-limits-not-a-ban.yaml) | `task-2-messages-after-hours` | 7.5            | —                                                                                    |
| ☑     | [task-2-offices-into-homes-benefits-outweigh](../../content/writing/model-answers/task-2-offices-into-homes-benefits-outweigh.yaml)   | `task-2-offices-into-homes`   | 7              | —                                                                                    |
| ☑     | [task-2-recommendation-apps-narrowing-tastes](../../content/writing/model-answers/task-2-recommendation-apps-narrowing-tastes.yaml)   | `task-2-recommendation-apps`  | 8.5            | —                                                                                    |
| ☑     | [task-2-sleep-shortage-causes-and-habits](../../content/writing/model-answers/task-2-sleep-shortage-causes-and-habits.yaml)           | `task-2-sleep-shortage`       | 6.5            | Lower-band model: simpler language but no errors; the "could be more precise" note   |
| ☑     | [task-2-volunteer-rewards-modest-rewards](../../content/writing/model-answers/task-2-volunteer-rewards-modest-rewards.yaml)           | `task-2-volunteer-rewards`    | 8              | —                                                                                    |

## Speaking questions

### Part 1 (15)

| Ready | Question                                                                                                  | Text                                                                                         | Topic       | Difficulty   |
| ----- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------- | ------------ |
| ☑     | [part-1-apps-every-day](../../content/speaking/part-1/part-1-apps-every-day.yaml)                         | Which app on your phone would you find hardest to live without?                              | technology  | intermediate |
| ☑     | [part-1-cooking-at-home](../../content/speaking/part-1/part-1-cooking-at-home.yaml)                       | How often do you cook a meal for yourself?                                                   | health      | beginner     |
| ☑     | [part-1-family-celebrations](../../content/speaking/part-1/part-1-family-celebrations.yaml)               | How does your family usually mark a special occasion?                                        | society     | advanced     |
| ☑     | [part-1-getting-to-know-neighbours](../../content/speaking/part-1/part-1-getting-to-know-neighbours.yaml) | If you moved to a new street, how would you get to know your neighbours?                     | society     | intermediate |
| ☑     | [part-1-holiday-jobs](../../content/speaking/part-1/part-1-holiday-jobs.yaml)                             | Have you ever had a part-time or holiday job? What was it like?                              | work        | intermediate |
| ☑     | [part-1-old-photos-on-your-phone](../../content/speaking/part-1/part-1-old-photos-on-your-phone.yaml)     | When did you last scroll back through the old photos on your phone, and why?                 | technology  | beginner     |
| ☑     | [part-1-plants-at-home](../../content/speaking/part-1/part-1-plants-at-home.yaml)                         | Is anything growing where you live at the moment, on a windowsill, a balcony or in a garden? | environment | intermediate |
| ☑     | [part-1-public-services](../../content/speaking/part-1/part-1-public-services.yaml)                       | Which public service in your area, such as a library or a post office, do you use most?      | government  | intermediate |
| ☑     | [part-1-saving-money](../../content/speaking/part-1/part-1-saving-money.yaml)                             | Is there anything you are saving money for at the moment?                                    | economy     | intermediate |
| ☑     | [part-1-shopping-lists](../../content/speaking/part-1/part-1-shopping-lists.yaml)                         | Do you usually decide what to buy before you go shopping, or in the shop?                    | economy     | beginner     |
| ☑     | [part-1-short-trips](../../content/speaking/part-1/part-1-short-trips.yaml)                               | For a short trip of about ten minutes, would you rather walk, cycle or take a bus?           | transport   | beginner     |
| ☑     | [part-1-staying-active](../../content/speaking/part-1/part-1-staying-active.yaml)                         | How do you fit some exercise into a busy week?                                               | health      | intermediate |
| ☑     | [part-1-street-changes](../../content/speaking/part-1/part-1-street-changes.yaml)                         | Has the street or area where you live changed much since you first moved there?              | cities      | advanced     |
| ☑     | [part-1-study-space](../../content/speaking/part-1/part-1-study-space.yaml)                               | Where do you find it easiest to study or concentrate?                                        | education   | beginner     |
| ☑     | [part-1-weather-plans](../../content/speaking/part-1/part-1-weather-plans.yaml)                           | Does the weather often change your plans for the day?                                        | environment | beginner     |

### Part 2 cue cards (10)

| Ready | Card                                                                                                    | Text                                                                                              | Topic       | Difficulty   | Check especially                                     |
| ----- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------- | ------------ | ---------------------------------------------------- |
| ☑     | [part-2-app-you-stopped-using](../../content/speaking/part-2/part-2-app-you-stopped-using.yaml)         | Describe an app or device that you used a lot but then stopped using.                             | technology  | intermediate | —                                                    |
| ☑     | [part-2-community-effort](../../content/speaking/part-2/part-2-community-effort.yaml)                   | Describe an occasion when people in your community worked together to get something done.         | society     | advanced     | Shares a theme with `task-2-volunteer-rewards`       |
| ☑     | [part-2-comparing-prices](../../content/speaking/part-2/part-2-comparing-prices.yaml)                   | Describe a time you compared prices carefully before buying something.                            | economy     | intermediate | Shares a theme with `task-2-pay-later-shopping`      |
| ☑     | [part-2-job-for-a-week](../../content/speaking/part-2/part-2-job-for-a-week.yaml)                       | Describe a job you would like to try for one week, but not as a career.                           | work        | intermediate | —                                                    |
| ☑     | [part-2-journey-to-speed-up](../../content/speaking/part-2/part-2-journey-to-speed-up.yaml)             | Describe a regular journey you make that you wish were quicker.                                   | transport   | beginner     | —                                                    |
| ☑     | [part-2-local-rule-that-works](../../content/speaking/part-2/part-2-local-rule-that-works.yaml)         | Describe a local rule in your area that you think makes daily life better.                        | government  | advanced     | —                                                    |
| ☑     | [part-2-place-to-keep-fit](../../content/speaking/part-2/part-2-place-to-keep-fit.yaml)                 | Describe a place in your area where people go to keep fit.                                        | health      | beginner     | —                                                    |
| ☑     | [part-2-shared-outdoor-space](../../content/speaking/part-2/part-2-shared-outdoor-space.yaml)           | Describe an outdoor space in your area that people of different ages share.                       | cities      | intermediate | —                                                    |
| ☑     | [part-2-taught-by-someone-younger](../../content/speaking/part-2/part-2-taught-by-someone-younger.yaml) | Describe an everyday task you now do differently because a younger person showed you another way. | education   | intermediate | Rewritten and published: see the review record above |
| ☑     | [part-2-wasting-less-at-home](../../content/speaking/part-2/part-2-wasting-less-at-home.yaml)           | Describe something you do at home to waste less.                                                  | environment | beginner     | Shares a theme with `task-2-repair-over-replace`     |

### Part 3 (10)

| Ready | Question                                                                                                    | Follows card                       | Text                                                                                                                                     | Difficulty   | Check especially                                         |
| ----- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------- |
| ☑     | [part-3-exercising-in-public](../../content/speaking/part-3/part-3-exercising-in-public.yaml)               | `part-2-place-to-keep-fit`         | Why do some people feel uncomfortable exercising in front of others, and how does that affect where they choose to keep fit?             | intermediate | —                                                        |
| ☑     | [part-3-getting-neighbours-involved](../../content/speaking/part-3/part-3-getting-neighbours-involved.yaml) | `part-2-community-effort`          | Why do some community projects attract lots of helpers while others struggle to find anyone, even when the cause is similar?             | intermediate | Shares a theme with `task-2-volunteer-rewards`           |
| ☑     | [part-3-habits-that-last](../../content/speaking/part-3/part-3-habits-that-last.yaml)                       | `part-2-wasting-less-at-home`      | Why do people often start a habit like wasting less with good intentions, but then give it up after a few weeks?                         | intermediate | Shares a theme with `task-2-repair-over-replace`         |
| ☑     | [part-3-judging-value](../../content/speaking/part-3/part-3-judging-value.yaml)                             | `part-2-comparing-prices`          | Why do people take great care over the price of some purchases but hardly think about the cost of others?                                | advanced     | Shares a theme with `task-2-pay-later-shopping`          |
| ☑     | [part-3-learning-across-generations](../../content/speaking/part-3/part-3-learning-across-generations.yaml) | `part-2-taught-by-someone-younger` | Which skills do older people find it easiest to learn from younger people, and which would they rather learn from someone their own age? | intermediate | Review with its card, `part-2-taught-by-someone-younger` |
| ☑     | [part-3-planning-for-every-age](../../content/speaking/part-3/part-3-planning-for-every-age.yaml)           | `part-2-shared-outdoor-space`      | When a town designs a new public space, whose needs do you think usually come first, and whose are most often forgotten?                 | advanced     | —                                                        |
| ☑     | [part-3-technology-that-sticks](../../content/speaking/part-3/part-3-technology-that-sticks.yaml)           | `part-2-app-you-stopped-using`     | Why do some apps and devices become part of everyday life, while others are popular for a short time and then forgotten?                 | advanced     | Shares a theme with `task-2-recommendation-apps`         |
| ☑     | [part-3-time-spent-travelling](../../content/speaking/part-3/part-3-time-spent-travelling.yaml)             | `part-2-journey-to-speed-up`       | Do you think most people mind a long journey to work or school if they can use the time well? Why?                                       | beginner     | Shares a theme with `task-2-rural-bus-cuts`              |
| ☑     | [part-3-trying-other-work](../../content/speaking/part-3/part-3-trying-other-work.yaml)                     | `part-2-job-for-a-week`            | Why might an adult who already has a career want to spend a short time trying a completely different kind of work?                       | intermediate | —                                                        |
| ☑     | [part-3-why-rules-are-followed](../../content/speaking/part-3/part-3-why-rules-are-followed.yaml)           | `part-2-local-rule-that-works`     | What makes people follow a local rule willingly, even when nobody is checking whether they do?                                           | advanced     | Shares a theme with `task-2-residents-decide-spending`   |
