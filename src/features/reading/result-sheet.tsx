import { daysAgo } from "@/learning/days-ago";
import { paragraphName, TRUTH_LABEL, VIEW_LABEL } from "@/reading/labels";
import type { QuestionResult } from "@/reading/marking";
import type { PassageLanguage } from "@/reading/passage-language";
import { firstNumbers, gapSentence, type OpenQuestionGroup } from "@/reading/questions";
import {
  OPTION_IDS,
  HEADING_IDS,
  type HeadingId,
  type OptionId,
  type TruthValue,
  type ViewValue,
} from "@/reading/schema/vocabulary";
import type { ReadingResult } from "@/server/repositories/reading-attempts";
import { timedText } from "@/writing/timer";

import { scoreText } from "./attempt-presentation";
import { PassageExpressions, PassageExpressionsLink } from "./passage-expressions";
import { passageHref } from "./passage-presentation";
import { GapText, QuestionGroupSection } from "./question-group";
import { QuestionVerdict } from "./question-verdict";
import { ResultHeading } from "./result-heading";
import { StartAttemptButton } from "./start-attempt-button";

/** A choice in the learner's words: "True", or "B: the option". A value nobody offered stays as is. */
function choiceText(group: OpenQuestionGroup, index: number, value: string) {
  if (group.type === "true_false_not_given") {
    return Object.hasOwn(TRUTH_LABEL, value) ? TRUTH_LABEL[value as TruthValue] : value;
  }
  if (group.type === "yes_no_not_given") {
    return Object.hasOwn(VIEW_LABEL, value) ? VIEW_LABEL[value as ViewValue] : value;
  }
  if (value !== "" && group.type === "matching_information") return paragraphName(value);
  if (group.type === "matching_headings") {
    const heading = group.headings[HEADING_IDS.indexOf(value as HeadingId)];
    return heading ? `${value}: ${heading}` : value;
  }
  if (group.type === "multiple_choice" && OPTION_IDS.includes(value as OptionId)) {
    return `${value.toUpperCase()}: ${group.questions[index]!.options[value as OptionId]}`;
  }
  return value;
}

/** Why a typed answer over the limit is wrong, whatever its words. */
const limitText = (maxWords: number) =>
  `Your answer is longer than ${maxWords === 1 ? "one word" : `${maxWords} words`}, so it’s marked wrong.`;

/** The checked attempt (P31.4): the score, and for each question its answer, reason and evidence;
 * then the passage's useful expressions (P32.3). */
export function ResultSheet({
  attemptId,
  passageId,
  groups,
  result,
  elapsedSeconds,
  firstNumber,
  expressions,
  canStartAgain,
  now,
}: {
  attemptId: string;
  passageId: string;
  groups: OpenQuestionGroup[];
  result: ReadingResult;
  /** How long the timer ran (P33.4); 0 when it never did. Null in a full practice, which has its own clock. */
  elapsedSeconds: number | null;
  /** The number of the first question, in a full practice. */
  firstNumber?: number;
  /** The passage's useful expressions. Null when they couldn't be read. */
  expressions: PassageLanguage[] | null;
  /** False when the passage was retired since. */
  canStartAgain: boolean;
  now: Date;
}) {
  const firsts = firstNumbers(groups, firstNumber);
  return (
    <section aria-labelledby="questions-title" className="space-y-8">
      <div className="space-y-3">
        <ResultHeading attemptId={attemptId}>
          {scoreText(result.correctCount, result.questionCount)}
        </ResultHeading>
        <p className="type-caption text-muted-foreground">
          {elapsedSeconds === null ? null : `${timedText(elapsedSeconds)} · `}Checked{" "}
          {daysAgo(result.checkedAt, now)}. This attempt can’t be changed.
        </p>
        <p className="type-body text-foreground">
          One mark for each right answer. In a typed answer, spelling counts, but capital letters,
          extra spaces and a final full stop don’t. These are Lexora’s own rules, and the score
          isn’t an IELTS band.
        </p>
        {canStartAgain ? (
          <StartAttemptButton
            passageId={passageId}
            returnTo={passageHref(passageId)}
            label="Start this passage again"
            variant="outline"
          />
        ) : null}
        {expressions?.length ? (
          <p>
            <PassageExpressionsLink />
          </p>
        ) : null}
      </div>
      {groups.map((group, g) => (
        <QuestionGroupSection key={g} group={group} first={firsts[g]!} instructions={false}>
          {group.questions.map((question, q) => {
            const number = firsts[g]! + q;
            const outcome = Object.hasOwn(result.questions, question.id)
              ? result.questions[question.id]
              : undefined;
            return (
              <li key={question.id} className="space-y-2">
                <p className="type-body text-foreground">
                  <span className="mr-2 type-label tabular-nums">{number}</span>
                  <QuestionText group={group} index={q} first={firsts[g]!} />
                </p>
                {group.type === "multiple_choice" ? (
                  <ul className="space-y-0.5 type-body text-muted-foreground">
                    {OPTION_IDS.map((id) => (
                      <li key={id}>
                        <span className="type-label">{id.toUpperCase()}</span>{" "}
                        {group.questions[q]!.options[id]}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {outcome ? (
                  <Outcome
                    number={number}
                    outcome={outcome}
                    given={choiceText(group, q, outcome.answer)}
                    right={outcome.right.map((value) => choiceText(group, q, value))}
                    note={outcome.tooLong && "maxWords" in group ? limitText(group.maxWords) : null}
                  />
                ) : (
                  <p className="type-caption text-muted-foreground">
                    This question was added after you checked your answers.
                  </p>
                )}
              </li>
            );
          })}
        </QuestionGroupSection>
      ))}
      <PassageExpressions expressions={expressions} />
    </section>
  );
}

function QuestionText({
  group,
  index,
  first,
}: {
  group: OpenQuestionGroup;
  index: number;
  /** The number of the group's first question. */
  first: number;
}) {
  switch (group.type) {
    case "true_false_not_given":
    case "yes_no_not_given":
    case "matching_information":
      return group.questions[index]!.statement;
    case "matching_headings":
      return paragraphName(group.questions[index]!.paragraph);
    case "multiple_choice":
      return group.questions[index]!.question;
    case "sentence_completion":
      return <GapText sentence={group.questions[index]!.sentence} />;
    case "summary_completion":
      return <GapText sentence={gapSentence(group.text, index, first)} />;
  }
}

function Outcome({
  number,
  outcome,
  given,
  right,
  note,
}: {
  number: number;
  outcome: QuestionResult;
  given: string;
  right: string[];
  note: string | null;
}) {
  return (
    <QuestionVerdict
      number={number}
      state={outcome.correct ? "correct" : outcome.answer === "" ? "empty" : "wrong"}
      evidence={outcome.evidence}
    >
      {outcome.answer === "" ? null : (
        <p className="wrap-break-word">
          <span className="text-muted-foreground">Your answer:</span> {given}
        </p>
      )}
      {outcome.correct ? null : (
        <p className="wrap-break-word">
          <span className="text-muted-foreground">Right answer:</span>{" "}
          <strong className="type-label">{right[0]}</strong>
          {right.length > 1 ? ` (or ${right.slice(1).join(", ")})` : null}
        </p>
      )}
      {note ? <p>{note}</p> : null}
      <p>{outcome.reason}</p>
    </QuestionVerdict>
  );
}
