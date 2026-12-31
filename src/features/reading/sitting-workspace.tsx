"use client";

import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { countAnswered, packAnswers, unpackAnswers } from "@/reading/answers";
import { hasLetters } from "@/reading/questions";
import { firstOfEach } from "@/reading/sitting";
import type { ReadingSitting } from "@/server/repositories/reading-sittings";

import { AnswerFields, questionIds } from "./answer-sheet";
import { answeredText, emptyOfMany, sittingHref } from "./attempt-presentation";
import { handInSitting, openAnswers } from "./attempt-requests";
import { AttemptWorkspace } from "./attempt-workspace";
import { CheckAnswers } from "./check-answers";
import { PassageText } from "./passage-text";
import { SittingClock } from "./sitting-clock";

const partId = (position: number) => `sitting-passage-${position}`;
/** A sitting has one clock, not a timer for each passage, so its saves carry no time. */
const NO_TIMER = () => 0;

/**
 * An open full practice (P35.3): one passage at a time beside its questions, with the other two and
 * the clock always in reach. Only the chosen passage is on the page; the answers of all three are
 * kept outside React, so changing passages loses nothing, and saves what was typed.
 */
export function SittingWorkspace({
  id,
  parts,
  remainingMs,
}: Pick<ReadingSitting, "id" | "parts" | "remainingMs">) {
  const [keepers] = useState(() =>
    parts.map(({ attempt, passage }) =>
      openAnswers(
        attempt.id,
        {
          draft: packAnswers(questionIds(passage.groups), attempt.answers),
          revision: attempt.revision,
        },
        NO_TIMER,
      ),
    ),
  );
  const [current, setCurrent] = useState(0);
  const [timeUp, setTimeUp] = useState(remainingMs === 0);
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(0);

  // One text for all three, so that it only changes when an answer does.
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = keepers.map((keeper) => keeper.subscribe(listener));
      return () => stops.forEach((stop) => stop());
    },
    [keepers],
  );
  const read = () => JSON.stringify(keepers.map((keeper) => keeper.read().text));
  const answers = (JSON.parse(useSyncExternalStore(subscribe, read, read)) as string[]).map(
    unpackAnswers,
  );

  useLayoutEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    // The passage's own controls went with it: stay on the button that chose the new one.
    document.getElementById(partId(current + 1))?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [current]);

  function onTimeUp() {
    setTimeUp(true);
    // What is saved now still counts as within the time.
    for (const keeper of keepers) keeper.flush();
  }

  const firsts = firstOfEach(parts.map(({ passage }) => passage));
  const progress = parts.map(({ passage }, i) =>
    answeredText(countAnswered(answers[i]!), passage.questionCount),
  );
  const total = parts.reduce((n, { passage }) => n + passage.questionCount, 0);
  const empty = parts.flatMap(({ passage }, i) =>
    questionIds(passage.groups).flatMap((question, q) =>
      Object.hasOwn(answers[i]!, question) ? [] : [firsts[i]! + q],
    ),
  );
  const { attempt, passage } = parts[current]!;

  return (
    <div ref={top} className="scroll-mt-12">
      <AttemptWorkspace
        key={attempt.id}
        timer={null}
        initialView="passage"
        parts={
          <div className="flex items-center justify-between gap-3">
            <div role="group" aria-label="Passages" className="flex gap-1.5 sm:gap-2">
              {parts.map((_, i) => (
                <Button
                  key={i}
                  id={partId(i + 1)}
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={i === current}
                  aria-label={`Passage ${i + 1}, ${progress[i]}`}
                  onClick={() => setCurrent(i)}
                  className={cn(
                    "max-sm:size-control-lg max-sm:p-0",
                    i === current && "border-ink bg-ink-soft text-ink-strong hover:bg-ink-soft",
                  )}
                >
                  <span className="max-sm:hidden">Passage</span> {i + 1}
                </Button>
              ))}
            </div>
            <SittingClock sittingId={id} initialRemainingMs={remainingMs} onTimeUp={onTimeUp} />
          </div>
        }
        passage={
          <PassageText
            title={`Passage ${current + 1}: ${passage.title}`}
            note={passage.opinion ? "An opinion piece" : undefined}
            paragraphs={passage.paragraphs}
            lettered={hasLetters(passage.groups)}
          />
        }
        questions={
          <AnswerFields
            key={attempt.id}
            keeper={keepers[current]!}
            groups={passage.groups}
            paragraphCount={passage.paragraphs.length}
            firstNumber={firsts[current]!}
            savedHref={sittingHref(id)}
          >
            {({ ready }) => (
              <div className="space-y-4 border-t border-border-subtle pt-4">
                <ul className="space-y-1 type-body text-foreground">
                  {progress.map((text, i) => (
                    <li key={i}>
                      <span className="type-label">Passage {i + 1}:</span> {text}
                    </li>
                  ))}
                </ul>
                {timeUp ? (
                  <p className="type-body text-foreground">
                    The 60 minutes are over. Nothing is locked: you can hand in now or go on, and
                    the result shows your score within the time and at the end.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  {current < parts.length - 1 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => setCurrent(current + 1)}
                    >
                      Go to passage {current + 2}
                    </Button>
                  ) : null}
                  <CheckAnswers
                    resultId={id}
                    onCheck={() =>
                      handInSitting(
                        id,
                        parts.map((part, i) => ({
                          attemptId: part.attempt.id,
                          keeper: keepers[i]!,
                        })),
                      )
                    }
                    label="Hand in"
                    title="Hand in all three passages?"
                    ready={ready}
                  >
                    {emptyOfMany(empty, total)} You can’t change your answers afterwards.
                  </CheckAnswers>
                </div>
              </div>
            )}
          </AnswerFields>
        }
      />
    </div>
  );
}
