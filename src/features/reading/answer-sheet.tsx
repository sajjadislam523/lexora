"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { AutosaveIndicator, type StoppedTexts } from "@/components/lexora/autosave-indicator";
import { Input } from "@/components/ui/input";
import { openAttemptTimer } from "@/lib/timer-keeper";
import { countAnswered, packAnswers, type ReadingAnswers, unpackAnswers } from "@/reading/answers";
import { TRUTH_LABEL } from "@/reading/labels";
import { firstNumbers, type OpenQuestionGroup } from "@/reading/questions";
import { ANSWER_MAX_CHARS, OPTION_IDS, TRUTH_VALUES } from "@/reading/schema/vocabulary";
import { saveStatus } from "@/writing/autosave";

import { answeredText, attemptHref } from "./attempt-presentation";
import { openAnswers } from "./attempt-requests";
import { CheckAnswers } from "./check-answers";
import { GapText, QuestionGroupSection } from "./question-group";

const noSubscription = () => () => {};

const STOPPED: StoppedTexts = {
  signed_out: {
    title: "Your session ended",
    text: "Your latest answers aren’t saved. Sign in again in a new tab, then come back here and they will be saved.",
  },
  conflict: {
    title: "Newer answers were saved somewhere else",
    text: "This attempt was changed in another tab or on another device, so saving has stopped here. Open the saved version in a new tab to carry on there. Reloading this page replaces your answers with the saved ones.",
  },
  finished: {
    title: "This attempt was already checked",
    text: "Its answers can’t be changed any more, so your latest ones aren’t saved. Reload the page to see the result.",
  },
  not_found: {
    title: "This attempt can’t be saved",
    text: "It may have been deleted, or you may be signed in to another account.",
  },
  refused: {
    title: "Your answers can’t be saved right now",
    text: "Something went wrong on our side. Note your latest answers, then reload the page.",
  },
};

/**
 * The questions, and the answers that save themselves (P31.3). A keeper outside React holds the
 * answers, as in the Writing editor, so leaving the page loses nothing. The stored answers are read
 * only when the page opens: a later refresh never changes what the learner gave. Each save and the
 * check carry the time of the attempt's timer (P33.4); time alone never saves.
 */
export function AnswerSheet({
  attemptId,
  groups,
  initialAnswers,
  initialRevision,
  suggestedMinutes,
  initialElapsedSeconds,
}: {
  attemptId: string;
  groups: OpenQuestionGroup[];
  initialAnswers: ReadingAnswers;
  initialRevision: number;
  suggestedMinutes: number;
  /** The time stored when the page was read, in seconds. */
  initialElapsedSeconds: number;
}) {
  const ids = groups.flatMap((group) => group.questions.map((question) => question.id));
  // The same timer as the one shown (reading-timer.tsx): this tab keeps one for each attempt.
  const [timer] = useState(() =>
    openAttemptTimer(attemptId, suggestedMinutes, initialElapsedSeconds),
  );
  const [keeper] = useState(() =>
    openAnswers(
      attemptId,
      { draft: packAnswers(ids, initialAnswers), revision: initialRevision },
      timer.elapsedSeconds,
    ),
  );
  const autosave = useSyncExternalStore(keeper.subscribe, keeper.read, keeper.read);
  const { refresh } = useRouter();
  useEffect(() => keeper.visit(refresh), [keeper, refresh]);
  // What React shows before it takes over the page can't be changed yet, or it would be lost.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const heading = useRef<HTMLHeadingElement>(null);

  const answers = unpackAnswers(autosave.text);
  const answer = (id: string, value: string) =>
    keeper.type(packAnswers(ids, { ...unpackAnswers(keeper.read().text), [id]: value }));
  const firsts = firstNumbers(groups);
  const empty = ids.flatMap((id, i) => (Object.hasOwn(answers, id) ? [] : [i + 1]));

  return (
    <section aria-labelledby="questions-title" className="space-y-8">
      <h2
        ref={heading}
        id="questions-title"
        tabIndex={-1}
        className="w-fit rounded-xs type-subheading text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Questions
      </h2>
      {groups.map((group, g) => (
        <QuestionGroupSection key={g} group={group} first={firsts[g]!}>
          {group.type === "true_false_not_given"
            ? group.questions.map((question, q) => (
                <ChoiceQuestion
                  key={question.id}
                  id={question.id}
                  number={firsts[g]! + q}
                  text={question.statement}
                  options={TRUTH_VALUES.map((value) => ({ value, label: TRUTH_LABEL[value] }))}
                  row
                  chosen={answers[question.id]}
                  disabled={!hydrated}
                  onChoose={(value) => answer(question.id, value)}
                />
              ))
            : group.type === "multiple_choice"
              ? group.questions.map((question, q) => (
                  <ChoiceQuestion
                    key={question.id}
                    id={question.id}
                    number={firsts[g]! + q}
                    text={question.question}
                    options={OPTION_IDS.map((value) => ({
                      value,
                      letter: value.toUpperCase(),
                      label: question.options[value],
                    }))}
                    chosen={answers[question.id]}
                    disabled={!hydrated}
                    onChoose={(value) => answer(question.id, value)}
                  />
                ))
              : group.questions.map((question, q) => (
                  <GapQuestion
                    key={question.id}
                    id={question.id}
                    number={firsts[g]! + q}
                    sentence={question.sentence}
                    value={answers[question.id] ?? ""}
                    readOnly={!hydrated}
                    onType={(value) => answer(question.id, value)}
                    onLeave={keeper.flush}
                  />
                ))}
        </QuestionGroupSection>
      ))}
      <div className="space-y-3 border-t border-border-subtle pt-4">
        <p className="type-label text-foreground">
          {answeredText(countAnswered(answers), ids.length)}
        </p>
        <AutosaveIndicator
          status={saveStatus(autosave)}
          saving={autosave.inFlight}
          recovered={autosave.recovered}
          newText="Saves as you answer"
          stoppedTexts={STOPPED}
          savedHref={attemptHref(attemptId)}
          labHref="/reading"
          field={heading}
          onRetry={keeper.retry}
        />
        <CheckAnswers
          attemptId={attemptId}
          keeper={keeper}
          elapsedSeconds={timer.elapsedSeconds}
          empty={empty}
          ready={hydrated}
        />
      </div>
    </section>
  );
}

const QUESTION = "type-body text-foreground";
const NUMBER = "mr-2 type-label tabular-nums";

/** One question with options: native radios, so the arrow keys and screen readers work as usual. */
function ChoiceQuestion({
  id,
  number,
  text,
  options,
  row = false,
  chosen,
  disabled,
  onChoose,
}: {
  id: string;
  number: number;
  text: string;
  options: { value: string; letter?: string; label: string }[];
  /** Short options, beside each other where there is room. */
  row?: boolean;
  chosen: string | undefined;
  disabled: boolean;
  onChoose: (value: string) => void;
}) {
  return (
    <li>
      <fieldset disabled={disabled} className="min-w-0 space-y-2">
        <legend className={QUESTION}>
          <span className={NUMBER}>{number}</span>
          {text}
        </legend>
        <div className={row ? "flex flex-wrap gap-2" : "space-y-2"}>
          {options.map(({ value, letter, label }) => (
            <label
              key={value}
              className={`flex min-h-control-lg cursor-pointer items-center gap-2.5 rounded-md border border-border-strong bg-card px-3 py-2 type-body text-foreground transition-[background-color,border-color] duration-120 ease-standard hover:border-input hover:bg-accent/40 has-checked:border-ink has-checked:bg-ink-soft has-focus-visible:ring-2 has-focus-visible:ring-ring ${row ? "sm:min-h-control-input" : "w-full"}`}
            >
              <input
                type="radio"
                name={`question-${id}`}
                value={value}
                checked={chosen === value}
                onChange={() => onChoose(value)}
                className="size-4 shrink-0 accent-ink outline-none"
              />
              {letter ? <span className="type-label">{letter}</span> : null}
              <span className="min-w-0 wrap-break-word">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </li>
  );
}

/** One sentence to complete. The sentence is the field's name, with "blank" where the gap is. */
function GapQuestion({
  id,
  number,
  sentence,
  value,
  readOnly,
  onType,
  onLeave,
}: {
  id: string;
  number: number;
  sentence: string;
  value: string;
  readOnly: boolean;
  onType: (value: string) => void;
  onLeave: () => void;
}) {
  const field = `answer-${id}`;
  return (
    <li className="space-y-2">
      <label htmlFor={field} className={`block ${QUESTION}`}>
        <span className={NUMBER}>{number}</span>
        <GapText sentence={sentence} />
      </label>
      <Input
        id={field}
        value={value}
        onChange={(event) => onType(event.target.value)}
        onBlur={onLeave}
        readOnly={readOnly}
        maxLength={ANSWER_MAX_CHARS}
        // The answer is the learner's own spelling, which counts.
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="none"
        autoComplete="off"
        className="sm:max-w-xs"
      />
    </li>
  );
}
