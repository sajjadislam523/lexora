"use client";

import { useState } from "react";

import { ChoiceOption, type ChoiceState } from "@/components/lexora/choice-option";
import { CorrectionField } from "@/components/lexora/correction-field";
import { FitBadge } from "@/components/lexora/fit-badge";
import { VerdictBadge } from "@/components/lexora/verdict-badge";
import { GapSentence } from "@/components/lexora/gap-sentence";
import { HighlightedText } from "@/components/lexora/highlighted-text";
import { LanguageRow } from "@/components/lexora/language-row";
import { MistakeRow } from "@/components/lexora/mistake-row";
import { OrderField } from "@/components/lexora/order-field";
import { ProgressTrack } from "@/components/lexora/progress-track";
import { RecallTrend } from "@/components/lexora/recall-trend";
import { SkillComparison } from "@/components/lexora/skill-comparison";
import { StrengthMeter } from "@/components/lexora/strength-meter";
import { Button } from "@/components/ui/button";
import { EXERCISE_HEADING, exerciseHint } from "@/learning/exercise-text";
import { EXERCISE_TYPES, type ExerciseType } from "@/learning/exercises";

import { Section, Specimen } from "./section";

const CHOICE_STATES: { state: ChoiceState; label: string }[] = [
  { state: "idle", label: "idle" },
  { state: "selected", label: "selected" },
  { state: "correct", label: "correct" },
  { state: "acceptable", label: "acceptable (also natural)" },
  { state: "incorrect", label: "incorrect" },
  { state: "revealed", label: "revealed (best answer)" },
  { state: "dimmed", label: "dimmed" },
];

const GAP_PARTS = [
  "Governments should ",
  { gap: 0 },
  " more money ",
  { gap: 1 },
  " public transport.",
];

const CORRECTION_SAMPLE = "The results were similar with the previous year.";

/** How many options each sample shows, for its keyboard hint. */
const SAMPLE_OPTIONS: Partial<Record<ExerciseType, number>> = {
  term_choice: 3,
  preposition_choice: 3,
  word_order: 4,
};

export function LearningSection() {
  const [filled, setFilled] = useState(false);
  const [correction, setCorrection] = useState(CORRECTION_SAMPLE);
  const [placed, setPlaced] = useState<number[]>([2]);

  return (
    <Section
      id="learning"
      eyebrow="Components"
      title="Learning patterns"
      description="The components behind the Finder, Practice and language pages. Static sample content."
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <Specimen
          title="Gap sentence"
          note="Empty slots are underlined; filled slots use the highlighter."
        >
          <div className="space-y-4">
            <div className="rounded-md bg-muted px-4 py-4">
              <GapSentence parts={GAP_PARTS} fills={filled ? ["allocate", "to"] : undefined} />
            </div>
            <div className="rounded-md bg-muted px-4 py-4">
              <GapSentence
                parts={["People often depend ", { gap: 0 }, " public transport."]}
                fills={["of"]}
                tone="danger"
              />
            </div>
            <div className="rounded-md bg-muted px-4 py-4">
              <GapSentence
                parts={[
                  "Governments should ",
                  { gap: 0 },
                  " more money ",
                  { gap: 1 },
                  " transport.",
                ]}
                numbered
              />
            </div>
            <button
              type="button"
              onClick={() => setFilled((v) => !v)}
              className="type-label text-ink hover:underline"
            >
              {filled ? "Clear the first sentence" : "Fill the first sentence"}
            </button>
          </div>
        </Specimen>

        <Specimen title="Highlighted text" note="The target term in context.">
          <p className="type-example text-foreground">
            <HighlightedText
              text="There has been a significant increase in the number of people using public transport."
              highlight="significant"
            />
          </p>
        </Specimen>
      </div>

      <Specimen
        title="Choice option"
        note="Answer rows for practice and context choices. Selected adds a dot mark and hidden text; verdicts use colour, an icon and hidden text."
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {CHOICE_STATES.map(({ state, label }, i) => (
            <ChoiceOption key={state} state={state} shortcut={i + 1} tabIndex={-1}>
              {label}
            </ChoiceOption>
          ))}
          <ChoiceOption state="idle" language tabIndex={-1}>
            I strongly agree with this argument because… (language voice)
          </ChoiceOption>
        </div>
      </Specimen>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <Specimen
          title="Practice: choose the word"
          note="Choose the word or the preposition: the cue, the sentence with its blank, then 2–4 options. Number keys choose."
        >
          <div className="space-y-4">
            <p className="type-mono text-muted-foreground">depend ___ something</p>
            <div className="rounded-md bg-muted px-4 py-4">
              <GapSentence parts={["Many students depend ", { gap: 0 }, " part-time work."]} />
            </div>
            <div role="group" aria-label="Sample answers" className="space-y-2">
              {["on", "of", "from"].map((text, i) => (
                <ChoiceOption key={text} shortcut={i + 1} language tabIndex={-1}>
                  {text}
                </ChoiceOption>
              ))}
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Practice: correct the sentence"
          note="The authored wrong version, prefilled. Enter checks; Reset restores the sentence."
        >
          <div className="space-y-4">
            <p id="sample-correction-cue" className="type-body text-muted-foreground">
              A preposition mistake
            </p>
            <label htmlFor="sample-correction" className="sr-only">
              Sentence to correct (sample)
            </label>
            <CorrectionField
              id="sample-correction"
              original={CORRECTION_SAMPLE}
              value={correction}
              onValueChange={setCorrection}
              aria-describedby="sample-correction-cue"
            >
              <Button type="button" size="lg" disabled={!correction.trim()}>
                Check
              </Button>
            </CorrectionField>
          </div>
        </Specimen>

        <Specimen
          title="Practice: which is more formal?"
          note="The two headwords of an authored register relation. The formal one is right."
        >
          <div className="space-y-4">
            <p className="type-body text-muted-foreground">
              In formal writing, which is more formal?
            </p>
            <div role="group" aria-label="Sample answers" className="space-y-2">
              <ChoiceOption shortcut={1} language state="dimmed" tabIndex={-1}>
                get
              </ChoiceOption>
              <ChoiceOption shortcut={2} language state="correct" tabIndex={-1}>
                obtain
              </ChoiceOption>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Practice: put the words in order"
          note="Words are toggles that keep their place. A placed word has a tick and a dashed outline; it can be taken out from the sentence too."
        >
          <div className="space-y-4">
            <p className="type-body text-muted-foreground">to need something</p>
            <OrderField
              before="Many students"
              words={["on", "dictionaries", "rely", "online"]}
              after="every day."
              placed={placed}
              onPlacedChange={setPlaced}
            >
              <Button type="button" size="lg" disabled={placed.length < 4}>
                Check
              </Button>
            </OrderField>
          </div>
        </Specimen>

        <Specimen
          title="Practice: headings and hints"
          note="Every exercise type's card heading and keyboard hint, from src/learning/exercise-text.ts."
        >
          <dl className="divide-y divide-border-subtle">
            {EXERCISE_TYPES.map((type) => (
              <div key={type} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
                <dt className="type-label text-foreground">{EXERCISE_HEADING[type]}</dt>
                <dd className="type-caption text-muted-foreground">
                  {exerciseHint(type, SAMPLE_OPTIONS[type] ?? 2)}
                </dd>
              </div>
            ))}
          </dl>
        </Specimen>
      </div>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <Specimen title="Fit, strength & progress">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <VerdictBadge verdict="fits" />
              <VerdictBadge verdict="likely_fits" />
              <VerdictBadge verdict="depends" />
              <VerdictBadge verdict="unlikely" />
              <VerdictBadge verdict="not_supported" />
            </div>
            <div className="flex flex-wrap gap-2">
              <FitBadge fit="fits" />
              <FitBadge fit="different_preposition" />
              <FitBadge fit="unlikely" />
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <StrengthMeter strength={1} />
              <StrengthMeter strength={2} />
              <StrengthMeter strength={3} />
            </div>
            <div className="space-y-1.5">
              <ProgressTrack value={4} max={12} label="Sample progress" />
              <p className="type-caption text-muted-foreground">4 of 12 reviewed today</p>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Writing vs speaking"
          note="Side by side from sm; a segmented switch on mobile."
        >
          <SkillComparison
            writing={{
              text: "Furthermore, this approach reduces congestion.",
              highlight: "Furthermore,",
            }}
            speaking={{
              text: "On top of that, it's just easier to get around.",
              highlight: "On top of that,",
            }}
          />
        </Specimen>
      </div>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <Specimen title="Language row" note="Usage line, not a definition." className="p-1 sm:p-1">
          <LanguageRow
            href="/language/significant"
            term="significant"
            category="synonym"
            context="Use it with measurable change: “a significant increase in…”"
            status="learning"
          />
          <LanguageRow
            href="/language/depend-on"
            term="depend on"
            category="preposition"
            context="Always on — “many people depend on buses”"
            status="due"
          />
        </Specimen>

        <Specimen title="Mistake row" note="A correction with a next step." className="p-0 sm:p-0">
          <MistakeRow
            type="Preposition"
            wrong="depend of"
            right="depend on"
            why="Depend always takes on."
            action={{ label: "Practise", href: "/practice" }}
          />
        </Specimen>
      </div>

      <Specimen
        title="Recall trend"
        note="Progress’s one chart, hidden below three weeks of five answers (§10.3k). Sample data"
        bare
        className="max-w-reading"
      >
        <RecallTrend
          points={[
            { weeksAgo: 6, answers: 9, correct: 4 },
            { weeksAgo: 3, answers: 12, correct: 8 },
            { weeksAgo: 0, answers: 10, correct: 9 },
          ]}
        />
      </Specimen>
    </Section>
  );
}
