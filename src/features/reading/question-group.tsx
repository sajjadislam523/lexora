import { QUESTION_TYPE_LABEL } from "@/reading/labels";
import type { OpenQuestionGroup } from "@/reading/questions";

const NUMBER_WORDS = ["", "one word", "two words", "three words"];

/** What to do, in Lexora's own words. */
function Instructions({ group }: { group: OpenQuestionGroup }) {
  switch (group.type) {
    case "true_false_not_given":
      return (
        <>
          <p>Compare each statement with the passage, then choose:</p>
          <ul className="mt-1 space-y-0.5">
            <li>
              <strong className="type-label">True</strong> if the passage says the same
            </li>
            <li>
              <strong className="type-label">False</strong> if the passage says the opposite
            </li>
            <li>
              <strong className="type-label">Not Given</strong> if the passage doesn’t say
            </li>
          </ul>
        </>
      );
    case "yes_no_not_given":
      return (
        <>
          <p>Compare each statement with what the writer thinks, then choose:</p>
          <ul className="mt-1 space-y-0.5">
            <li>
              <strong className="type-label">Yes</strong> if the writer agrees with it
            </li>
            <li>
              <strong className="type-label">No</strong> if the writer disagrees with it
            </li>
            <li>
              <strong className="type-label">Not Given</strong> if you can’t tell what the writer
              thinks about it
            </li>
          </ul>
        </>
      );
    case "multiple_choice":
      return <p>Choose the best answer: A, B, C or D.</p>;
    case "sentence_completion":
    case "summary_completion":
      return (
        <p>
          Complete {group.type === "summary_completion" ? "the summary" : "each sentence"} with
          words from the passage. Write{" "}
          <strong className="type-label">
            {group.maxWords === 1 ? "" : "no more than "}
            {NUMBER_WORDS[group.maxWords]}
          </strong>{" "}
          for each answer.
        </p>
      );
  }
}

/** A group's heading, "Questions 1–5", its type, and what to do; then its questions. */
export function QuestionGroupSection({
  group,
  first,
  instructions = true,
  children,
}: {
  group: OpenQuestionGroup;
  /** The number of its first question. */
  first: number;
  /** What to do. Not needed once the answers are checked. */
  instructions?: boolean;
  children: React.ReactNode;
}) {
  const id = `questions-${first}`;
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="space-y-1.5">
        <h3 id={id} className="type-subheading text-foreground">
          Questions {first}–{first + group.questions.length - 1}
        </h3>
        <p className="type-caption text-muted-foreground">{QUESTION_TYPE_LABEL[group.type]}</p>
        {instructions ? (
          <div className="type-body text-foreground">
            <Instructions group={group} />
          </div>
        ) : null}
      </div>
      {/* A summary is one text, not a list, until its answers are checked. */}
      {group.type === "summary_completion" && instructions ? (
        children
      ) : (
        <ol className="space-y-6">{children}</ol>
      )}
    </section>
  );
}

/** A sentence with its gap, drawn as a line. Screen readers hear "blank". */
export function GapText({ sentence }: { sentence: string }) {
  const [before, after] = sentence.split("___");
  return (
    <>
      {before}
      <span aria-hidden className="mx-0.5 inline-block w-16 border-b border-foreground" />
      <span className="sr-only">blank</span>
      {after}
    </>
  );
}
