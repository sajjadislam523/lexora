"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { AutosaveIndicator, type StoppedTexts } from "@/components/lexora/autosave-indicator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { DraftKeeper } from "@/lib/draft-keeper";
import { openAttemptTimer } from "@/lib/timer-keeper";
import { countAnswered, packAnswers, type ReadingAnswers, unpackAnswers } from "@/reading/answers";
import { paragraphName, TRUTH_LABEL, VIEW_LABEL } from "@/reading/labels";
import { firstNumbers, gapSentence, type OpenQuestionGroup } from "@/reading/questions";
import {
  ANSWER_MAX_CHARS,
  GAP,
  HEADING_IDS,
  OPTION_IDS,
  PARAGRAPH_IDS,
  type ParagraphId,
  TRUTH_VALUES,
  VIEW_VALUES,
} from "@/reading/schema/vocabulary";
import { saveStatus } from "@/writing/autosave";

import { answeredText, attemptHref, emptyText } from "./attempt-presentation";
import { checkAttempt, openAnswers } from "./attempt-requests";
import { useWorkspace } from "./attempt-workspace";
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

/** Every question's ID, in order. */
export const questionIds = (groups: readonly OpenQuestionGroup[]) =>
  groups.flatMap((group) => group.questions.map((question) => question.id));

/**
 * The questions of a passage practised by itself (P31.3), and their check. The stored answers are
 * read only when the page opens: a later refresh never changes what the learner gave. Each save and
 * the check carry the time of the attempt's timer (P33.4); time alone never saves.
 */
export function AnswerSheet({
  attemptId,
  groups,
  paragraphCount,
  initialAnswers,
  initialRevision,
  suggestedMinutes,
  initialElapsedSeconds,
}: {
  attemptId: string;
  groups: OpenQuestionGroup[];
  /** How many paragraphs a question may choose from. */
  paragraphCount: number;
  initialAnswers: ReadingAnswers;
  initialRevision: number;
  suggestedMinutes: number;
  /** The time stored when the page was read, in seconds. */
  initialElapsedSeconds: number;
}) {
  const ids = questionIds(groups);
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
  return (
    <AnswerFields
      keeper={keeper}
      groups={groups}
      paragraphCount={paragraphCount}
      savedHref={attemptHref(attemptId)}
    >
      {({ empty, ready }) => (
        <CheckAnswers
          resultId={attemptId}
          onCheck={() => checkAttempt(attemptId, keeper, timer.elapsedSeconds)}
          label="Check answers"
          title="Check your answers?"
          ready={ready}
        >
          {emptyText(empty)} You can’t change your answers afterwards, but you can start the passage
          again.
        </CheckAnswers>
      )}
    </AnswerFields>
  );
}

/**
 * A passage's questions, and the answers that save themselves (P31.3). A keeper outside React holds
 * the answers, as in the Writing editor, so leaving the page loses nothing, and neither does going to
 * another passage of a full practice (P35.3).
 */
export function AnswerFields({
  keeper,
  groups,
  paragraphCount,
  firstNumber = 1,
  savedHref,
  children,
}: {
  keeper: DraftKeeper;
  groups: OpenQuestionGroup[];
  /** How many paragraphs a question may choose from. */
  paragraphCount: number;
  /** The number of the passage's first question. */
  firstNumber?: number;
  /** Where the saved answers open. */
  savedHref: string;
  /** What follows the answers' own state: how to have them checked. */
  children: (state: {
    /** The numbers of the questions without an answer. */
    empty: number[];
    /** False until React has taken over the page. */
    ready: boolean;
  }) => React.ReactNode;
}) {
  const ids = questionIds(groups);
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
  const firsts = firstNumbers(groups, firstNumber);
  const empty = ids.flatMap((id, i) => (Object.hasOwn(answers, id) ? [] : [firstNumber + i]));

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
          <GroupQuestions
            group={group}
            paragraphCount={paragraphCount}
            first={firsts[g]!}
            answers={answers}
            ready={hydrated}
            onAnswer={answer}
            onLeave={keeper.flush}
          />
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
          savedHref={savedHref}
          labHref="/reading"
          field={heading}
          onRetry={keeper.retry}
        />
        {children({ empty, ready: hydrated })}
      </div>
    </section>
  );
}

/** A group's questions, with the control its type needs. */
function GroupQuestions({
  group,
  paragraphCount,
  first,
  answers,
  ready,
  onAnswer,
  onLeave,
}: {
  group: OpenQuestionGroup;
  paragraphCount: number;
  /** The number of its first question. */
  first: number;
  answers: ReadingAnswers;
  ready: boolean;
  onAnswer: (id: string, value: string) => void;
  /** Saves what was typed when the learner leaves a field. */
  onLeave: () => void;
}) {
  const shared = (id: string, index: number) => ({ id, number: first + index });
  const choice = (id: string, index: number) => ({
    ...shared(id, index),
    chosen: answers[id],
    disabled: !ready,
    onChoose: (value: string) => onAnswer(id, value),
  });
  const typed = (id: string, index: number) => ({
    ...shared(id, index),
    value: answers[id] ?? "",
    readOnly: !ready,
    onType: (value: string) => onAnswer(id, value),
    onLeave,
  });

  switch (group.type) {
    case "true_false_not_given":
      return group.questions.map(({ id, statement }, q) => (
        <ChoiceQuestion key={id} {...choice(id, q)} text={statement} options={TRUTH_OPTIONS} row />
      ));
    case "yes_no_not_given":
      return group.questions.map(({ id, statement }, q) => (
        <ChoiceQuestion key={id} {...choice(id, q)} text={statement} options={VIEW_OPTIONS} row />
      ));
    case "multiple_choice":
      return group.questions.map(({ id, question, options }, q) => (
        <ChoiceQuestion
          key={id}
          {...choice(id, q)}
          text={question}
          options={OPTION_IDS.map((value) => ({
            value,
            letter: value.toUpperCase(),
            label: options[value],
          }))}
        />
      ));
    case "sentence_completion":
      return group.questions.map(({ id, sentence }, q) => (
        <GapQuestion key={id} {...typed(id, q)} sentence={sentence} />
      ));
    case "matching_headings":
      return group.questions.map(({ id, paragraph }, q) => (
        <SelectQuestion
          key={id}
          {...choice(id, q)}
          text={paragraphName(paragraph)}
          hint="Choose a heading"
          options={group.headings.map((heading, i) => ({
            value: HEADING_IDS[i]!,
            label: `${HEADING_IDS[i]}: ${heading}`,
          }))}
          paragraph={paragraph}
        />
      ));
    case "matching_information":
      return group.questions.map(({ id, statement }, q) => (
        <SelectQuestion
          key={id}
          {...choice(id, q)}
          text={statement}
          hint="Choose a paragraph"
          options={PARAGRAPH_IDS.slice(0, paragraphCount).map((value) => ({
            value,
            label: paragraphName(value),
          }))}
        />
      ));
    case "summary_completion":
      return (
        <SummaryQuestions
          title={group.title}
          text={group.text}
          first={first}
          gaps={group.questions.map(({ id }, q) => typed(id, q))}
        />
      );
  }
}

const TRUTH_OPTIONS = TRUTH_VALUES.map((value) => ({ value, label: TRUTH_LABEL[value] }));
const VIEW_OPTIONS = VIEW_VALUES.map((value) => ({ value, label: VIEW_LABEL[value] }));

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

/**
 * One question answered from a list (P34.3): the browser's own control, so a phone shows its
 * picker. The empty choice takes an answer back. A question about a paragraph leads to it.
 */
function SelectQuestion({
  id,
  number,
  text,
  hint,
  options,
  paragraph,
  chosen,
  disabled,
  onChoose,
}: {
  id: string;
  number: number;
  text: string;
  /** The empty choice: "Choose a heading". */
  hint: string;
  options: { value: string; label: string }[];
  paragraph?: ParagraphId;
  chosen: string | undefined;
  disabled: boolean;
  onChoose: (value: string) => void;
}) {
  const { showEvidence } = useWorkspace();
  const field = `answer-${id}`;
  const button = `read-${id}`;
  return (
    <li className="space-y-2">
      <label htmlFor={field} className={`block ${QUESTION}`}>
        <span className={NUMBER}>{number}</span>
        {text}
      </label>
      <NativeSelect
        id={field}
        size="lg"
        value={chosen ?? ""}
        disabled={disabled}
        onChange={(event) => onChoose(event.target.value)}
      >
        <option value="">{hint}</option>
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </NativeSelect>
      {paragraph ? (
        <Button
          id={button}
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            showEvidence({
              paragraph,
              label: `Question ${number}`,
              name: `question ${number}`,
              buttonId: button,
            })
          }
        >
          Read paragraph {paragraph.toUpperCase()}
        </Button>
      ) : null}
    </li>
  );
}

type TypedAnswer = {
  id: string;
  number: number;
  value: string;
  readOnly: boolean;
  onType: (value: string) => void;
  onLeave: () => void;
};

/** Where a gap's words are typed. */
function GapInput({
  answer: { id, value, readOnly, onType, onLeave },
  ...props
}: { answer: TypedAnswer } & Pick<React.ComponentProps<"input">, "className" | "aria-label">) {
  return (
    <Input
      id={`answer-${id}`}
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
      {...props}
    />
  );
}

/** One sentence to complete. The sentence is the field's name, with "blank" where the gap is. */
function GapQuestion({ sentence, ...answer }: TypedAnswer & { sentence: string }) {
  return (
    <li className="space-y-2">
      <label htmlFor={`answer-${answer.id}`} className={`block ${QUESTION}`}>
        <span className={NUMBER}>{answer.number}</span>
        <GapText sentence={sentence} />
      </label>
      <GapInput answer={answer} className="sm:max-w-xs" />
    </li>
  );
}

/**
 * A summary with its gaps in the text (P34.2), each with its question's number. A screen reader
 * hears the number and the gap's own sentence as the field's name.
 */
function SummaryQuestions({
  title,
  text,
  first,
  gaps,
}: {
  title: string;
  text: string;
  first: number;
  gaps: TypedAnswer[];
}) {
  return (
    <div className="space-y-2 rounded-md border border-border p-4">
      <h4 className="type-label text-foreground">{title}</h4>
      {/* Room between the lines for the fields in them. */}
      <p className={`${QUESTION} leading-12`}>
        {text.split(GAP).map((words, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <span className="inline-flex items-center gap-1.5 align-middle whitespace-nowrap">
                <span aria-hidden className="type-label tabular-nums">
                  {gaps[i - 1]!.number}
                </span>
                <GapInput
                  answer={gaps[i - 1]!}
                  aria-label={`Question ${gaps[i - 1]!.number}: ${gapSentence(text, i - 1, first).replace(GAP, "blank")}`}
                  className="w-40"
                />
              </span>
            ) : null}
            {words}
          </Fragment>
        ))}
      </p>
    </div>
  );
}
