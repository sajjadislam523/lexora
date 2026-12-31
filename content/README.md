# Lexora content

This folder is the source of truth for Lexora's language and practice content. Everything a learner sees on Explore, the Finder and the language pages comes from these files, and so will the Writing Lab's prompts and model answers and the Speaking Lab's questions. They are validated (`pnpm content:check`) and imported into PostgreSQL (`pnpm content:import`). The app never reads YAML at runtime.

```text
content/
├── README.md        # this guide
├── sources.yaml     # provenance registry: who wrote or informed the content, and under what licence
├── items/           # one file per language item; the file name is the item ID
│   └── responsible-for.yaml
├── intents/         # expression intents ("I want to express contrast")
│   └── express-contrast.yaml
├── writing/
│   ├── prompts/     # IELTS Academic Writing prompts (Task 1 and Task 2); the file name is the prompt ID
│   │   └── task-2-remote-work.yaml
│   └── model-answers/ # annotated model answers, one or more per prompt
│       └── task-2-remote-work-balanced-view.yaml
└── speaking/        # IELTS Speaking questions; the file name is the question ID
    ├── part-1/      # short questions about everyday life
    │   └── part-1-morning-routines.yaml
    ├── part-2/      # cue cards: a longer answer after preparation time
    │   └── part-2-useful-skill.yaml
    ├── part-3/      # discussion questions, each following on from a Part 2 card
    │   └── part-3-practical-learning.yaml
    └── model-answers/ # annotated model answers to Speaking questions
```

## The model in one paragraph

An **item** is something a learner looks up: a word (_significant_), a preposition pattern (_responsible for_), a collocation (_play a crucial role_), a linker (_however_), a phrase, a sentence pattern or a functional expression. Every item has one or more **senses**, and everything useful hangs off a sense: examples, collocations, preposition patterns, frames, common mistakes, and **relations** to other senses. Relations are sense-to-sense on purpose. _Considerable_ is a synonym of _significant_ in its "having a real effect" sense, not of _significant_ in statistics, and never of _important_.

## IDs never change

| ID                | Form                       | Example                     |
| ----------------- | -------------------------- | --------------------------- |
| Item              | kebab-case, = file name    | `responsible-for`           |
| Sense             | `<item>.<sense key>`       | `significant.notable`       |
| Example and other | `<sense>:<local id>`       | `significant.notable:ex1`   |
| Slug (URL)        | kebab-case, defaults to ID | `/language/responsible-for` |

- Saved language and (later) learning progress point at these IDs. **Once published, an ID is permanent.** Fix a typo in the text, never in the ID.
- A **slug** may change. List the old one in `previous_slugs` so old links redirect.
- **Nothing published is ever deleted.** Set `status: retired` on an item (optionally with `replaced_by`), or `retired: true` on a sense (optionally with `replaced_by: <sense id>`). Retired content is hidden but its references keep working. The importer refuses an import in which a published item or sense has disappeared.

## Item fields

```yaml
id: responsible-for # = file name
slug: responsible-for # optional; defaults to id
previous_slugs: [] # optional; earlier slugs that should redirect here
kind: preposition_pattern # word · phrase · collocation · preposition_pattern · linker · sentence_pattern · functional_expression
headword: responsible for # British display form
status: draft # draft (never shown) · published · retired
replaced_by: other-item # retired items only
regional_note: … # shown beside spelling variants
source: lexora-editorial # must be in sources.yaml and permit the uses below
informed_by: [] # sources that informed the choice (frequency lists…)
review: { author: claude, reviewer: owner, on: 2026-10-14, level: editorial } # reviewer and date are required to publish
forms: # every spelling and inflection search should recognise
  - { form: analyse, type: lemma, region: gb, default: true }
  - { form: analyze, type: spelling_variant, region: us }
senses: [] # see below
```

`forms` types: `lemma`, `inflection`, `spelling_variant`, `contraction`. `region` is `gb`, `us` or left out (both). Exactly one form is the default (`default: true`, or else the first lemma), and it is British or neutral. **American spellings are variants, never mistakes.**

## Sense fields

```yaml
- key: notable # local key
  label: having a real effect # only needed when an item has several senses
  pos: adjective # noun · verb · adjective · adverb · conjunction · preposition · noun_phrase · verb_phrase · adjective_phrase · adverbial_phrase · prepositional_phrase · clause_frame
  definition: Large or important enough to have a noticeable effect. # ≤ 25 words, without the headword
  cefr: B2 # A2–C2
  registers: [academic, neutral] # academic · formal · neutral · informal
  skills: [writing, speaking]
  ielts: { relevance: core, tasks: [writing-1, writing-2] } # core · high · useful; writing-1/2, speaking-1/2/3
  strength: 2 # 1–3, for words with stronger and weaker alternatives
  functions: [importance, increase] # addition · cause · comparison · concession · contrast · decrease · emphasis · example · hedging · importance · increase · opinion · problem · result
  topics: [environment, transport] # optional, 1–3: education · environment · health · technology · work · economy · government · cities · transport · society
  best_when: … # when this is the right choice
  avoid_when: … # when it isn't
  skill_note: … # how writing and speaking use differ
  standalone: … # why this sense has no relations (otherwise at least one is required)
  linker: { connects: sentences, positions: [start, middle], punctuation: … } # linkers only
  examples: []
  collocations: []
  preposition_patterns: []
  frames: []
  mistakes: []
  relations: []
```

### Topics

`topics` names the IELTS topics a meaning is commonly used for, so learners can browse language by topic. It belongs to the **sense**, not the item: a word's general sense and its topical sense can differ.

- Optional, one to three, each at most once. More than three says nothing useful.
- **Omit it for general language** that works for every topic (_however_, _significant_, _responsible for_). Untagged means general, not unfinished.
- Tag only what is true: _carbon emissions_ → `[environment, transport]`; _however_ → no topics.
- The list is closed: `education`, `environment`, `health`, `technology`, `work`, `economy`, `government`, `cities`, `transport`, `society`. Adding one is a content-model change (vocabulary, migration, documentation).

### Examples

```yaml
- {
    id: ex1,
    text: There has been a significant increase in cycling.,
    highlight: significant increase,
    skill: writing,
    task: writing-1,
    collocation: increase,
  }
```

`highlight` is a phrase (or a list of phrases) that occurs in `text`. `collocation` or `pattern` links the example to the collocation or preposition pattern it shows. Published senses need at least two examples, and a speaking example when `skills` includes speaking.

### Review exercises (`practice`)

Learners review what they save with exercises built only from this content (Phase 5):

- **Complete the sentence:** an example with the item's own form blanked. The blank is the longest form in `forms` that appears as whole words inside a highlight. There's none for preposition-pattern items, for a form split by another word ("take **urgent** measures"), or for a form that appears twice.
- **Type the preposition:** an example linked to a `pattern` whose highlight ends with that pattern's preposition, with the preposition blanked.
- **Which is correct?:** each mistake's `wrong` and `right`, side by side.

Phase 15 added four more, from the same content and nothing else:

- **Correct the sentence:** a mistake's `wrong` version, which the learner edits into its `right` one. Skipped when either is over 80 characters, or when the two read the same once normalised as answers are (case, apostrophes, spaces, end punctuation).
- **Choose the word / Choose the preposition:** the completion or preposition blank, with the expected answer and up to three wrong options from this sense's mistakes. A mistake gives an option when the words where its `wrong` and `right` sentences differ are, on the `right` side, exactly the blank's answer; the `wrong` side's words become the option, shown in lower case. An option that is also an accepted answer or another form of the item is dropped, and a blank left with no wrong option gets no exercise. There are no hand-written distractors, so a useful option comes from writing the mistake learners really make.
- **Which is more formal?:** each `more_formal` relation between two published senses, asked on both senses' cards with the two headwords. Its `note` is the feedback, so write it for a learner who chose the wrong one.

Phase 19 added one more:

- **Put the words in order:** words of an example, shown shuffled, with the rest of the sentence in its place. Only an example that names them in `practice.order` makes it, because most sentences have a second natural order. Name 4–8 words that stand together in the sentence, after its first word and with no punctuation between them. Before you do, try to break them: move an adjective to another noun, or after its own ("a role crucial in"), move an adverb or an "in …" phrase, swap two nouns or _a_ and _the_. If another order is grammatical and someone could mean it, name fewer words or leave it out. At most one example for each sense has one now.

Practice also offers two drills over what is due: **prepositions** (preposition blanks, typed or chosen, and `preposition` mistakes) and **collocations** (completion blanks in examples linked to a `collocation`, and `collocation` mistakes). Linking an example to its collocation (`collocation:` on the example) is what puts it in the collocation drill.

An answer is correct only if it's the expected answer, another of the item's `forms`, or an answer listed here. Nothing is derived from relations, so where another answer is genuinely right in a sentence, say so:

```yaml
- id: ex1
  text: There was a significant increase in the number of cyclists between 2010 and 2020.
  highlight: significant increase
  skill: writing
  practice: # optional; most examples need none
    accept: [considerable, substantial] # also correct in the completion blank
    # accept_preposition: [into]        # also correct in the preposition blank
    # exclude: [term]                   # don't make this exercise: term | preposition | term_choice | preposition_choice
    # order: in the number of cyclists  # words to put in order: they have one natural order here
```

`pnpm content:check` checks that `practice` describes a blank the example makes, doesn't repeat the expected answer, doesn't accept an authored wrong answer, isn't accepted for an excluded blank, and names words to put in order that the exercise can show. It also prints how many exercises the content supports; `pnpm content:check --stats` prints exact counts of the published dataset (items by kind, senses by task, function and topic) for content PRs. `pnpm content:check --practice` lists every exercise with its expected and accepted answers, its options and their ids, each correction, and which authored mistake each wrong option is, for review. A content change that changes those numbers updates `test/exercise-inventory.test.ts` and says why.

### Collocations and preposition patterns

```yaml
collocations:
  - {
      id: impact,
      phrase: a significant impact,
      pattern: have a significant impact on + noun,
      note: on people,
      the economy or the environment,
    }
  - { id: role, phrase: play a significant role, item: play-a-crucial-role } # item: the full collocation item, if Lexora has one
preposition_patterns:
  - {
      id: for,
      base: responsible,
      preposition: for,
      pattern: be responsible for + noun / -ing,
      complement: noun_or_ing,
      mistake: of,
    }
```

`base` is what learners ask about ("preposition after _responsible_"). The pattern must contain both the base and the preposition. `complement` is `noun`, `ing`, `noun_or_ing`, `person` or `clause`.

**Every collocation `phrase` is also a context-gap template.** The gap reader fills a blank with one of the phrase's words when the phrase's other words stand next to the blank, so write phrases that are safe to match:

- **One phrase, no alternatives.** Never `reduce / cut emissions`: the slash version is read as one phrase ("reduce cut emissions"). Write `reduce emissions` and put the alternatives in `note` (`also "cut emissions"`).
- **Give the left context.** A word at the start of a phrase is matched with nothing checked before it. Write `a growing demand for`, not `growing demand`, and `a significant increase`, not `significant increase`, so the blank must follow "a".
- **Give the continuation in `pattern`** (`a sharp fall in + noun`), so a different preposition after the phrase only likely fits.
- **Don't repeat a collocation another item owns.** "play a key role" belongs to `play-a-crucial-role`; repeating it elsewhere shows the learner the same answer twice.

### Frames

Sentence patterns and verb frames are lists of literal parts and typed slots:

```yaml
frames:
  - id: money-in
    parts:
      - { text: invest, head: true } # the word the frame is found by
      - { slot: object, fillers: [money, funds, resources, time] }
      - { text: in, also: [into] }
      - { slot: noun, hint: public transport }
```

Slots: `object`, `noun`, `ing`, `clause`, `adjective`, `person`. Fillers drive context-gap search: _Governments should \_\_\_ more money into public transport_ matches `invest` because `money` is a filler and `into` is accepted.

### Mistakes

```yaml
- {
    id: of,
    wrong: responsible of,
    right: responsible for,
    type: preposition,
    explanation: Responsible always takes "for" before the task or result.,
  }
```

Types: `preposition`, `collocation`, `word_form`, `countability`, `punctuation`, `register`, `confusion`, `grammar`. Only mistakes learners really make.

`check` (optional) lists the words _Check my writing_ looks for in a learner's text (Phase 21). Leave it out when in doubt: most wrong words are right in some other sentence.

```yaml
check:
  - depend/depends of the # a choice for one word
  - "decreased of #" # any number
  - "^ in contrary ," # only at the start of a sentence, and only before a comma
  - "nowadays , people is" # a comma may stand between the two words
```

Before you add a pattern, try to write a correct sentence that contains it, with a relative clause ("the skills they need to …"), a question or a noun that looks like a verb. If you can, narrow it or leave it out. The correction and explanation must fit every error it finds.

### Relations

Write each relation **once**, on either side. The importer writes the reverse.

| Type            | A → B means                             | Reverse        | Note required |
| --------------- | --------------------------------------- | -------------- | ------------- |
| `synonym`       | B can replace A in this sense           | same           | yes           |
| `alternative`   | B does a related job in some contexts   | same           | yes           |
| `stronger`      | B is a stronger choice than A           | `weaker`       | yes           |
| `more_formal`   | B is a more formal way to say A         | `more_natural` | yes           |
| `opposite`      | B means the opposite                    | same           | no            |
| `confusable`    | learners mix up A and B                 | same           | yes           |
| `has_component` | collocation or phrase A contains word B | `component_of` | no            |
| `derived_form`  | B is another word form of A             | same           | yes           |
| `related`       | worth knowing together (use sparingly)  | same           | no            |

```yaml
- {
    type: stronger,
    to: crucial.essential,
    weight: 3,
    note: Crucial means an outcome depends on it.,
  }
```

`weight` (3 strongest, default 2) orders results. `note` explains the difference and is shown to learners. `context` limits a relation to some contexts. Relations always point at senses that exist in Lexora; if a useful alternative isn't here yet, add it as an item or leave it out.

### Choosing a kind

- **Compound nouns are words** (`kind: word`, `pos: noun`): _climate change_, _higher education_, _life expectancy_. They are single lexical units; as `phrase` items their forms would act as gap templates and offer "higher" before any "education".
- **Phrases** are verb phrases (_go up_, _level off_, _bring about_) and fixed quantity or comparison phrases (_just over_, _compared with_).
- **Linkers join clauses or sentences.** Something followed by a noun phrase — _due to_, _despite_, _as well as_, _namely_ — is a `functional_expression`, like _such as_: the linker model has no "+ noun phrase", and as a clause linker it would be offered before full clauses.

## Expression intents

```yaml
id: express-contrast
label: Express contrast
function: contrast
triggers: [express contrast, show a difference, contrast two ideas] # "I want to …"
groups:
  - label: Between sentences
    entries:
      - { sense: however.contrast, fit: general contrast }
```

A trigger selects exactly one intent. Entries are shown in the order written.

## Writing prompts

One file per prompt in `writing/prompts/`. Prompts are validated by `pnpm content:check` (P8.3) and imported by `pnpm content:import` (P8.10a).

```yaml
id: task-2-remote-work # = file name; task-1-… or task-2-…; permanent
task_type: task_2 # task_1 · task_2
essay_type: benefits_drawbacks # Task 2 only, required: opinion · discussion · benefits_drawbacks · problems_solutions · two_part
title: Working from home # shown in prompt lists; unique among prompts that aren't retired
topic: work # one of the topics below (Topics)
difficulty: intermediate # beginner · intermediate · advanced
status: draft # draft (shown only in local draft preview) · published · retired
source: lexora-editorial # must be an editorial source: prompts are original
review: { author: claude } # published prompts also need reviewer and on (YYYY-MM-DD)
prompt: >- # the task as the learner reads it, at most 120 words
  More employees now work from home for part of the week. Are the benefits of this trend greater
  than the drawbacks?
instructions: >- # how to answer, at most 60 words
  Cover both the benefits and the drawbacks, explaining each main point with a reason or example.
  Then weigh them against each other and state clearly which side you think is stronger, and why.
minimum_words: 250 # optional: Task 1 150, Task 2 250 (50–500)
suggested_minutes: 40 # optional: Task 1 20, Task 2 40 (5–90)
```

A **Task 1** prompt has the same fields except `essay_type`, plus one `visual`, the chart, table or diagram the learner describes. The visual is drawn from this data (Phase 9), so the numbers are the content: invent them, keep them plausible, and never present them as real statistics. Use fictional or unnamed places ("a city", "the town of Linton").

```yaml
id: task-1-commuting-linton
task_type: task_1
# … the fields above …
visual:
  kind: line # line · bar · pie · table · process · map
  title: Commuters in Linton by mode, 2000–2020 # at most 100 characters
  text_alternative: >- # required, at most 120 words: what the visual shows, in prose
    Car use fell from 52% to 35%. Cycling rose steadily from 8% to 24%. Bus use stayed close
    to 30% throughout.
  category_axis: { label: Year, categories: [2000, 2005, 2010, 2015, 2020] }
  value_axis: { label: Share of commuters, unit: "%", min: 0, max: 60 } # min and max optional
  series:
    - { id: car, label: Car, values: [52, 50, 46, 41, 35] } # one value per category
    - { id: bicycle, label: Bicycle, values: [8, 11, 15, 19, 24] }
```

The text alternative is read by screen readers and describes the main features; the full data is also available as a table generated from the same fields.

| Kind      | Fields (besides `kind`, `title`, `text_alternative`)                                                                       | Limits                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `line`    | `category_axis {label, categories}`, `value_axis {label, unit, min?, max?}`, `series [{id, label, values}]`                | 2–12 categories, 1–6 series                   |
| `bar`     | as `line`, plus `orientation: vertical` (default) or `horizontal`; bars are grouped, never stacked                         | 2–12 categories, 1–5 series                   |
| `pie`     | `segments [{id, label}]`, shared by every chart in drawing order; `charts [{label, values}]`                               | 2–8 segments, 1–4 charts; sums 100 ± 0.5      |
| `table`   | `row_header`, `columns`, `rows [{label, values}]`, `unit?`; a cell is a number or short text (`closed`)                    | 1–6 columns, 2–10 rows; text cells ≤ 30 chars |
| `process` | `stages [{id, label, description?}]`, `cycle` (default `false`; `true` when the last stage leads back to the first)        | 3–12 stages; descriptions ≤ 25 words          |
| `map`     | `maps [{label, features [{kind, label, x, y, w, h, label_at?}]}]`: one place at two times, earlier first, north at the top | exactly 2 maps, 3–14 features each            |

A **map** (Phase 20) is a grid 16 units wide and 12 high, with `x` counted from the west and `y` from the north. A feature is a rectangle on whole or half units: a `building`, `green` (park, field, wood), `water`, `road` (also a path or railway) or `open` (car park, beach, waste ground). Its `label`, at most 20 characters, is printed inside it, and the same label on both maps means the same feature. `pnpm content:check` refuses a map whose features run off the grid or overlap, whose labels don't fit, or where one name is written two ways ("Car park", "Car Park"). Only a road may cross something, another road or water, and then neither label may be under the crossing: `label_at: start` or `end` moves a label along the feature's longer side. The table under the maps ("north-west", "larger") is worked out from the same numbers. It divides a map into nine areas, so a move within one area doesn't show: say it in `text_alternative`.

Categories, columns, segment labels and chart labels are at most 20 characters; axis labels, units, and series, row and stage labels at most 40; titles at most 100. A year can be written as a bare number. Within a visual, categories, columns, series, row labels, segments, chart labels and stage IDs are each unique (case is ignored).

- **IDs never change**, as for items. A prompt is never deleted: set `status: retired`, optionally with `replaced_by: <published prompt of the same task>`.
- **Originality.** Prompts, instructions and Task 1 data are written by Lexora, never copied or adapted from official IELTS materials or other test books. The source must be an editorial entry in `sources.yaml`. Prompts drafted by Claude have `author: claude` and stay `status: draft` until the owner reviews and publishes them.
- **Standard Task 1 instructions.** Every Task 1 prompt uses one of three instructions, word for word, so learners always see the same wording. They are Lexora's own, not the official rubric. Charts and tables: "Open with an overview of the clearest patterns. Then support it with key figures, pointing out the biggest differences and changes. Describe only what the data shows, without explaining causes or giving opinions." Processes: "Open with an overview of where the process starts and ends and how many stages it has. Then describe each stage in order, showing clearly how one leads to the next. Describe only what the diagram shows." Maps: "Open with an overview of the most important changes. Then describe what was there before and what replaced, moved or joined it, grouping the parts that belong together. Describe only what is shown, without giving reasons or opinions." The `prompt` itself says what the visual shows (its type, what is measured, the place and the period) and never states a word count or time: those come from `minimum_words` and `suggested_minutes`.
- **Standard Task 2 instructions.** Every Task 2 prompt uses the instruction for its essay type, word for word. They are Lexora's own, not the official rubric. `essay_type` names the type, and `pnpm content:check` refuses any other instruction.
  - Opinion (`opinion`): "State your position clearly in the introduction and keep to it throughout. Develop two or three main reasons in separate paragraphs, support each one with an explanation or example, and end by summing up your view."
  - Discussion of two views (`discussion`): "Explain each position fairly in its own paragraph, including why people hold it. Make your own view clear in the introduction and conclusion, and show why you find one position more convincing than the other."
  - Benefits and drawbacks (`benefits_drawbacks`): "Cover both the benefits and the drawbacks, explaining each main point with a reason or example. Then weigh them against each other and state clearly which side you think is stronger, and why."
  - Problems or causes, and solutions (`problems_solutions`): "Answer each part of the question in its own paragraph. Explain why each cause or problem matters instead of only listing it, and make every solution practical and clearly linked to a problem you have described."
  - Two-part questions (`two_part`): "Answer both questions directly, giving each its own paragraph. Support each answer with reasons and an example, and make sure your introduction and conclusion cover both answers."

  The `prompt` holds the statement and the question, in Lexora's own words, and ends with a Lexora question ("How far do you agree?", "Consider both positions. Which do you find more convincing?", "Are the benefits … greater than the drawbacks?", "Is it a change for the better?") rather than the official question stems. It never states a word count or time.

## Writing model answers

One file per answer in `writing/model-answers/`; a prompt may have several. Answers are validated by `pnpm content:check` (P8.5) and imported by `pnpm content:import` (P8.10a).

```yaml
id: task-2-remote-work-balanced-view # <prompt id>-<suffix> = file name; permanent
prompt: task-2-remote-work # the writing prompt this answers
status: draft # draft (shown only in local draft preview) · published · retired
source: lexora-editorial # must be an editorial source: answers are original
review: { author: claude } # published answers also need reviewer and on (YYYY-MM-DD)
estimated_band: 8 # optional: 6–9 in half steps; Lexora's editorial estimate, never an official score
intro: >- # optional editorial note shown before the answer, at most 60 words; not counted
  This answer states a clear opinion at the start and keeps to it.
paragraphs: # 3–6 paragraphs, each at most 160 words
  - >-
    Over the past decade, many employers have allowed staff to work from home for at least
    part of the week. In my view, this arrangement brings clear benefits …
  - >-
    … For many firms, these savings are crucial to staying competitive in a difficult market.
annotations: # 3–12
  - id: crucial # unique within the answer
    phrase: crucial to staying competitive # quoted exactly from the answer, at most 12 words
    kind: vocabulary # vocabulary · linking · grammar · structure
    note: Stronger than important; without the savings, the firm could fall behind. # at most 40 words
    sense: crucial.essential # optional; vocabulary and linking annotations only
```

Write each paragraph as a folded block (`>-`): YAML joins its lines with single spaces, so the text reads exactly as written. The importer joins the paragraphs with blank lines.

- **Length.** The paragraphs together have at least the prompt's `minimum_words` and at most 100 more (the intro isn't counted), so a model shows a realistic answer, not an essay twice the length. Its words are counted as a learner's are (`src/writing/word-count.ts`): a dash on its own isn't a word.
- **Phrases** are quoted exactly as they appear in the answer: the same case, whole words, and once only (quote more words if a phrase repeats). Two annotations never overlap. The viewer highlights each phrase where it is found.
- **Kinds.** `vocabulary` and `linking` point at language and may link the sense they use (`sense: <item>.<sense>`); `grammar` and `structure` explain how the answer is built and link nothing.
- **Linked senses** must exist. An answer that isn't retired can't link a retired sense, and a published answer needs a published one. Check during review that the phrase really uses that sense; the validator doesn't compare forms.
- **The prompt** must exist. An answer that isn't retired can't answer a retired prompt, and a published answer needs a published prompt. A retired answer keeps its link.
- **`estimated_band`** is Lexora's editorial estimate of the level the answer shows. It is never presented as an official IELTS band score or a guaranteed result.
- **IDs never change**, as for items. An answer is never deleted: set `status: retired`, optionally with `replaced_by: <published answer to the same task>`.
- **Originality.** Answers and their notes are written by Lexora, never copied or adapted from official IELTS materials, test books or published model answers. The source must be an editorial entry in `sources.yaml`. Answers drafted by Claude have `author: claude` and stay `status: draft` until the owner reviews and publishes them.
- **Task 1 answers.** Every figure and label matches the prompt's data. Percentages are described as percentages, shares or proportions, never as amounts of money, and differences between percentages are given in percentage points. Answers paraphrase the prompt and the diagram's labels and stage descriptions instead of copying them. The answer opens with a paraphrase of the task and an overview without figures, and never explains causes or gives opinions. The validator can't check figures, so the owner checks each one in review.
- **Task 2 answers.** The paragraphs follow the prompt's standard instruction for its essay type, and the position stated in the introduction is kept to the end. Examples are invented and plausible: no statistics or studies presented as real, and no real people, organisations, places or brands. The prompt is paraphrased, not copied. A lower-band model (6–6.5) may use simpler, less precise language, but it contains no errors and may carry one note on wording that could be more precise.

## Speaking questions

One file per question or cue card, in the folder of its part: `speaking/part-1/`, `part-2/` or `part-3/`. Questions are validated by `pnpm content:check` (P8.4) and imported by `pnpm content:import` (P8.10b).

```yaml
# speaking/part-1/part-1-morning-routines.yaml
id: part-1-morning-routines # = file name; part-1-…, part-2-… or part-3-…; permanent
part: part_1 # part_1 · part_2 · part_3; must match the folder
topic: health # one of the topics below (Topics)
difficulty: intermediate # beginner · intermediate · advanced
status: draft # draft (shown only in local draft preview) · published · retired
source: lexora-editorial # must be an editorial source: questions are original
review: { author: claude } # published questions also need reviewer and on (YYYY-MM-DD)
question: What is the first thing you usually do after you wake up? # at most 40 words
follow_ups: # optional, at most 4, each at most 30 words
  - Has your morning routine changed since you were a child?
speaking_seconds: 30 # optional; defaults below
```

A **Part 2** cue card has a main task line as its `question`, the points the answer should cover, and preparation time:

```yaml
# speaking/part-2/part-2-useful-skill.yaml
id: part-2-useful-skill
part: part_2
# … the common fields …
question: Describe a practical skill you picked up outside a classroom.
cue_card_points: # 3–5 points, each at most 15 words
  - what the skill is
  - who taught you, or how you taught yourself
  - how long it took before you felt confident
  - why it still matters to you
preparation_seconds: 60 # optional, 30–120
speaking_seconds: 120 # optional
```

A **Part 3** question follows on from a Part 2 card:

```yaml
# speaking/part-3/part-3-practical-learning.yaml
id: part-3-practical-learning
part: part_3
# … the common fields …
related_question: part-2-useful-skill # required: the Part 2 card this discussion follows
question: Should schools spend more time teaching practical skills such as cooking or basic repairs? Why?
```

| Part   | Only in this part                                   | Preparation   | Speaking (default) |
| ------ | --------------------------------------------------- | ------------- | ------------------ |
| Part 1 | —                                                   | none          | 30 s               |
| Part 2 | `cue_card_points` (required), `preparation_seconds` | 60 s (30–120) | 120 s              |
| Part 3 | `related_question` (required)                       | none          | 60 s               |

Speaking time can be set from 15 to 180 seconds. Parts 1 and 3 have no preparation field: they are answered straight away, and their timers are optional in practice. A field that belongs to another part is an error.

- **Part 3 links.** `related_question` names an existing Part 2 card (`part-2-…`). A Part 3 question that isn't retired can't follow a retired card, and a published one needs a published card. A retired Part 3 question keeps its link.
- **No repeats.** Follow-ups differ from each other and from the main question; cue-card points differ from each other; no two questions that aren't retired ask the same thing (case, punctuation and question marks are ignored), even in different parts.
- **IDs never change**, as for items. A question is never deleted: set `status: retired`, optionally with `replaced_by: <published question of the same part>`.
- **Originality.** Questions, cue cards and follow-ups are written by Lexora, never copied or adapted from official IELTS materials or other test books. The source must be an editorial entry in `sources.yaml`. Questions drafted by Claude have `author: claude` and stay `status: draft` until the owner reviews and publishes them.
- **Topics** come from the same closed list as senses. Everyday Part 1 subjects (hobbies, food, home) map onto the nearest topic; adding a topic is a content-model change (a migration), decided by the owner. The mapping used so far: study → `education`; weather and plants → `environment`; food and exercise → `health`; phones, apps and photos → `technology`; jobs → `work`; shopping and money → `economy`; public services and local rules → `government`; home, street and local area → `cities`; getting around → `transport`; family, friends and neighbours → `society`.
- **Cue-card wording.** A Part 2 `question` starts with "Describe …" and ends with a full stop. Its 3–5 `cue_card_points` are short lower-case phrases without a final full stop ("what you did yourself, if anything"); the last one is a plain "why …", "whether …", "what …" or "how …" phrase, never the official "and explain why …". The screen supplies its own heading, so cards never include a "You should say" line. A card may end with one short closing follow-up.
- **Part 3 wording.** A Part 3 question asks about people, society and trends in general, not the candidate's own experience (the Part 2 card covers that), and shares its card's topic. Its follow-ups move from concrete to abstract: an example or comparison first, then speculating about the future, then judging.

## Speaking model answers

One file per answer in `speaking/model-answers/`; a question may have several. The format is Writing's (Writing model answers, above), with these differences:

```yaml
id: part-1-cooking-at-home-most-evenings # <question id>-<suffix> = file name; permanent
question: part-1-cooking-at-home # the Speaking question this answers
status: draft
source: lexora-editorial
review: { author: claude }
intro: >- # optional, at most 60 words; not counted
  This answer gives a frequency straight away, then adds one exception and one detail.
paragraphs: # 1–5, each at most 160 words
  - >-
    Most evenings, actually. I get home at about six …
annotations: # 3–8, as in Writing
```

- **Length** fits the part's speaking time: 40 to 90 words in Part 1, 200 to 290 in Part 2 and 90 to 160 in Part 3.
- **No `estimated_band`.** A text can't show fluency or pronunciation, so the field is an error.
- **Spoken English.** Contractions, short sentences and everyday linking, not a written essay. No fillers ("um", "like") and no slang that would date.
- **Part 2** covers every point on its card. **Part 3** talks about people in general, as its question does.
- The speaker is invented. No real people, organisations, places or brands.

## Reading passages

One file per passage in `reading/` (Phase 31). A passage is original text about something true. The questions, their answers and the reasons are in the same file.

```yaml
id: reading-example-title # = file name; permanent
title: An example title # at most 100 characters; unique among passages that aren't retired
summary: What the passage is about, in one line. # for the list; gives no answer away; at most 30 words
topic: transport # one of the topics (Topics)
difficulty: intermediate # beginner · intermediate · advanced
status: draft # draft · published · retired
source: lexora-editorial # must be an editorial source: passages are original
review: { author: claude } # published passages also need reviewer and on (YYYY-MM-DD)
suggested_minutes: 20 # optional: 20 (10–30)
references: # where the facts were checked; for the review, never imported or shown
  - { title: Page title, url: "https://example.org/page", checked_on: 2026-12-29 }
paragraphs: # 4–9 paragraphs, 600–1,000 words together
  - >-
    First paragraph …
groups: # 2–4 groups, 10–14 questions together; numbered from 1 across the groups
  - type: true_false_not_given # each of the three answers is used at least once
    questions:
      - id: first-statement # unique in the passage; permanent, because attempts store answers under it
        statement: The statement to judge.
        answer: not_given # true · false · not_given
        evidence: the exact words of the passage # found there once; for Not Given, the nearest part
        reason: Why the answer is right, shown after checking. # at most 60 words
  - type: multiple_choice
    questions:
      - id: first-choice
        question: What does the writer say about …?
        options: { a: One, b: Two, c: Three, d: Four }
        answer: b
        evidence: …
        reason: …
  - type: sentence_completion
    max_words: 2 # 1–3; the instruction on the page is written from it
    questions:
      - id: first-gap
        sentence: The first clocks were made of ___ . # exactly one gap
        accept: [colour, color] # every accepted answer; the first is in the evidence
        evidence: …
        reason: …
  - type: yes_no_not_given # about the writer's view: the pages then say "An opinion piece"; each answer used
    questions:
      - { id: first-view, statement: …, answer: no, evidence: …, reason: … } # yes · no · not_given
  - type: summary_completion
    max_words: 1
    title: What the summary is about
    text: A paragraph with a ___ for each question, in their order, and another ___ . # at most 150 words
    questions:
      - { id: first-summary-gap, accept: [answer], evidence: …, reason: … } # as in sentence_completion
      - { id: second-summary-gap, accept: [answer], evidence: …, reason: … }
  - type: matching_headings
    headings: [One, Two, Three, Four] # numbered i, ii, iii …; at least two more than the questions
    questions: # one for each paragraph asked about; a heading is right for one paragraph at most
      - { id: first-heading, paragraph: a, answer: iii, evidence: …, reason: … } # evidence: its main idea
      - { id: second-heading, paragraph: b, answer: i, evidence: …, reason: … }
  - type: matching_information
    questions: # the answer is the paragraph's letter, a to i; the evidence is in it
      - { id: first-place, statement: a reason for …, answer: d, evidence: …, reason: … }
expressions: # optional, 4–10 useful expressions shown after checking (Phase 32)
  - { phrase: relied on, sense: rely-on.depend } # exact words, found there once; a published sense
```

- **A question ID never changes**, and an ID isn't reused for a different question: attempts store answers under it.
- **Order matters once published.** Answers store the number of a heading, the letter of a paragraph or of an option, so don't reorder those lists.
- **Answers stay on the server.** `groups` holds the answers, reasons and evidence, so pages read passages through the repository, which leaves them out until the learner has checked.
- **Expressions.** Each `phrase` has a form of the item it links to. Compare the item's definition with the whole sentence: "the sun has gone down" isn't `go-down`, "become less".
- **Marking.** Typed answers ignore case, extra spaces and a final full stop. Spelling matters, so list both spellings where British and American English differ. An answer over `max_words` is wrong.
- **Facts.** Check every fact against at least one reputable source and list it in `references`. Where sources disagree, leave the detail out or say that accounts differ. No invented studies, experts or figures.
- **Two readers.** Before the owner's review, a second reader answers the questions without the key. A question they answer differently is changed, not argued for.

### Full practice

A full practice (Phase 35) is one file per test in `reading/tests/`: three passages taken as one sitting of 60 minutes.

```yaml
id: reading-test-one # = file name; permanent
title: Full practice 1
status: draft # draft · published · retired
passages: [reading-first, reading-second, reading-third] # in the order of the test, from the easiest
```

- **Together** the passages have exactly 40 questions and 2,150–2,750 words. A published test has published passages, and a passage is in one test only.
- **Its passages are kept for it.** They don't appear in the Reading Lab's list, and can't be practised by themselves, until the test is retired.
- **A published test's passages never change**, because sittings read their order from it. Retire the test and add another instead.
- **Reviews and sources** are the passages' own.

## Provenance

- Every item names a `source` from `sources.yaml`; the source must permit each use (definitions, examples, relations, notes, mistakes).
- All content is written by Lexora (`lexora-editorial`): drafted by Claude (`author: claude`) and reviewed by the owner before it is published. The Writing and Speaking content drafted in Phase 8 is tracked in the [content review worksheet](../docs/specs/phase-8-content-review.md).
- External sources may only inform the choice of items (`informed_by`, needing `frequency` or `candidates` permission). Lexora writes its own definitions and examples, and nothing is scraped. Each external source needs a recorded licence check (`verified_on`).

### Previewing drafts locally

Writing prompts, model answers and Speaking questions marked `status: draft` are imported but never shown, except in local draft preview: set `LEXORA_SHOW_DRAFTS="1"` in `.env.local`, run `pnpm content:import` and `pnpm dev`, and drafts appear with a "Draft" label, on your machine only. A production build, the tests and Vercel ignore the flag (`src/server/content/draft-preview.ts`). Language items have no preview. An attempt you make on a draft during preview stops the importer deleting that draft later: keep its file with `status: retired` instead.

## Validation

`pnpm content:check` runs in CI without a database. It reports every issue with its file, line and field:

```text
items/significant.yaml:41 senses[0].relations[2].to: unknown sense "considerable.size"
```

Checked automatically, for drafts as well as published content (drafts only skip the review requirement):

- required fields, valid values, kebab-case IDs; IDs, slugs, sense keys and local IDs unique; file name = ID
- topics: one to three per sense, each from the list and only once; general language omits the field (an empty list is an error)
- definitions at most 25 words and without the headword
- published senses: at least 2 examples, a speaking example when used in speaking
- highlights occur in their example; example, pattern and mistake references resolve
- relation targets exist and are published; notes where required; no self or duplicate relations
- published senses of words, phrases, collocations, linkers and expressions have a relation, or `standalone` with a reason
- linkers have linker details; preposition-pattern items have patterns; sentence-pattern items have frames
- patterns contain their base and preposition; mistakes differ from their correction and never treat a US spelling as wrong
- `check` patterns are well formed, find their own mistake, and match no published example, correction, collocation, Writing prompt or model answer (Writing or Speaking)
- one default form per item, British or neutral
- sources exist and permit their use; external sources have a licence check date; published items have a reviewer and date
- retired content only: `replaced_by`, pointing at published content
- intent entries point at senses that aren't retired (draft entries stay hidden until published); no trigger selects two intents
- writing prompts: file name = ID with the task's prefix; required fields and limits; Task 1 has exactly one valid visual and Task 2 none; Task 2 has an `essay_type` and that type's standard instruction, and Task 1 has no `essay_type`; one value per category, column or segment, values within the value axis, pie charts summing to 100; titles unique among prompts that aren't retired; an editorial source; a reviewer and date when published; `replaced_by` only on retired prompts, pointing at a published prompt of the same task
- writing model answers: file name = ID starting with its prompt's ID; required fields and limits; the prompt exists and is reachable, and the length fits it; annotation IDs unique, phrases found exactly once (exact case, whole words) without overlapping, senses only on vocabulary and linking annotations and reachable; `estimated_band` 6–9 in half steps; an editorial source; a reviewer and date when published; `replaced_by` only on retired answers, pointing at a published answer to the same task
- speaking questions: file name = ID with the part's prefix, in the part's folder; required fields, limits and timings; cue-card points only on Part 2, `related_question` only (and always) on Part 3, pointing at a Part 2 card that is reachable as described above; no repeated points, follow-ups or questions; an editorial source; a reviewer and date when published; `replaced_by` only on retired questions, pointing at a published question of the same part
- speaking model answers: as for Writing's, with the question in place of the prompt, a length that fits the question's part, and no `estimated_band`; `replaced_by` points at a published answer to the same part

## Importing

`pnpm content:import` validates, then writes the content into PostgreSQL in one transaction:

1. It stops early if the content is unchanged since the last import (same checksum). The checksum includes the importer version, so an import after the importer changes always runs.
2. It refuses, and changes nothing, if a published or retired item, sense, Writing prompt, model answer or Speaking question is missing, published content is set back to draft, or a slug changed without listing the old one in `previous_slugs`. It also refuses to delete a draft Writing prompt or Speaking question that learners have attempts on (possible only with local draft preview): keep its file with `status: retired` instead.
3. It upserts everything by ID, touching only rows whose values changed, and deletes child rows (examples, collocations, patterns, frames, mistakes, relations, intent triggers and entries) that are no longer authored. Writing prompts are written before their model answers: an answer is stored with its paragraphs joined by blank lines and `estimated_band` as its editorial band label, and a Task 1 visual is stored as validated, with defaults filled in. Task 2 prompts stored before migration 0012 get their essay type from the next import. Speaking questions are written after Writing, Part 2 cards before the Part 3 questions that follow them; Parts 1 and 3 store a preparation time of 0. Drafts that were never published (items, senses, prompts, answers and questions) are deleted when their file goes; draft questions go after the question upsert, so a Part 3 question can move to another card in the same import, and Part 3 questions before cards.
4. It writes inverse relations, rebuilds the full-text search vectors, stores whether Practice can offer each sense (`has_exercise`: published, with at least one exercise its content generates) and records a release (git commit, checksum, counts, including `writingPrompts`, `writingModelAnswers` and `speakingQuestions`) in `content_releases`.
5. After the commit, it refreshes PostgreSQL's statistics for the content tables (`analyze`), so search is planned for the new row counts straight away instead of after autovacuum.

Reading passages are written last, with their questions and answers as one field; `references` stay in the file. The refusals in step 2 cover them too: a published passage can't go missing or return to draft, and a draft with learner attempts can't be deleted. Tests come after them, with the same refusals, and one more: a published test keeps its passages.

The production procedure is in the main [README](../README.md#production-vercel--neon).

## Reviewer checklist (content PRs)

### Language items

- [ ] Definition is clear, specific to this sense, and the part of speech is right
- [ ] Examples are natural, fit this sense, and sound like IELTS contexts
- [ ] Register and the writing/speaking distinction are accurate
- [ ] Relations are genuinely useful; nothing is presented as interchangeable unless it is
- [ ] Collocations and preposition patterns match reputable usage (consulted, not copied)
- [ ] Mistakes are ones learners really make
- [ ] British and American differences are accurate; IELTS relevance and tasks are justified

### Writing and Speaking

- [ ] Original: nothing copied or adapted from IELTS materials or a test book you know
- [ ] The task or question is clear, natural and fair at its difficulty, and reads like IELTS without copying its wording
- [ ] Writing prompts use the standard instruction for their type ([Writing prompts](#writing-prompts))
- [ ] Task 1: the data is plausible, and the text alternative matches it
- [ ] Task 1 model answers: every figure and label matches the prompt's data, with no causes or opinions
- [ ] Model answers fit their estimated band, and each linked sense is the one the phrase uses
- [ ] No real person, place, organisation or brand, and no statistic presented as real

### Reading

- [ ] The passage is original text, and every fact in it was checked against its `references`
- [ ] No invented study, expert, quotation or figure
- [ ] Each question has one defensible answer, found in the passage alone; the evidence proves it
- [ ] For Not Given, the passage neither confirms nor contradicts the statement
- [ ] Each heading fits one paragraph only; the second reader named the closest other one and why it fails
- [ ] An opinion piece has true facts, a harmless subject and one consistent view
- [ ] Each expression has the linked meaning in its sentence, and a second reader compared them
- [ ] A second reader answered every question without the key, and any disagreement was settled by changing the question
