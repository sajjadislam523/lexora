import { ExternalLink } from "lucide-react";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { HighlightedText } from "@/components/lexora/highlighted-text";
import type { AnnotationKind } from "@/writing/schema/vocabulary";

import type { ModelAnswerNote, ModelAnswerView } from "./load-model-answers";

const KIND_LABEL: Record<AnnotationKind, string> = {
  vocabulary: "Vocabulary",
  linking: "Linking",
  grammar: "Grammar",
  structure: "Structure",
};

/** "band 7.5": Lexora's own estimate, never called an official score. */
export function estimateText(band: number | null) {
  return band === null ? null : `Lexora’s estimate: band ${band.toFixed(band % 1 === 0 ? 0 : 1)}`;
}

/**
 * The prompt's model answers on the attempt page (P10.8b), each closed at first, so the learner
 * chooses when to read one. Opening one changes nothing about the draft: this is plain markup, with
 * no client code, beside the editor. `null` means they couldn't be read; the attempt still works.
 */
export function ModelAnswers({
  answers,
  headingId = "model-answers-title",
}: {
  answers: ModelAnswerView[] | null;
  /** Unique on the page; only the design system shows this section twice. */
  headingId?: string;
}) {
  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <h2 id={headingId} className="type-subheading text-foreground">
        Model answers
      </h2>
      {answers === null ? (
        <Callout tone="warning" title="Model answers aren’t available right now">
          <p>Your answer isn’t affected. Reload the page later to see them.</p>
        </Callout>
      ) : answers.length === 0 ? (
        <p className="type-body text-muted-foreground">No model answer for this prompt yet.</p>
      ) : (
        <>
          <p className="type-caption text-muted-foreground">
            Written by Lexora to show one good way to answer. Reading one before you finish will
            shape your own answer.
          </p>
          {answers.map((answer, index) => (
            <ModelAnswer
              key={answer.id}
              answer={answer}
              name={answers.length > 1 ? `Model answer ${index + 1}` : "Model answer"}
            />
          ))}
        </>
      )}
    </section>
  );
}

function ModelAnswer({ answer, name }: { answer: ModelAnswerView; name: string }) {
  const estimate = estimateText(answer.estimatedBand);
  return (
    <details className="group rounded-lg border border-border bg-card px-4 py-3 sm:px-5">
      <summary className="cursor-pointer rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 align-middle">
          <span className="type-label text-foreground">{name}</span>
          {estimate ? <span className="type-caption text-muted-foreground">{estimate}</span> : null}
          {answer.status === "draft" ? <DraftBadge /> : null}
        </span>
      </summary>
      <div className="mt-4 space-y-4">
        {answer.intro ? <p className="type-body text-muted-foreground">{answer.intro}</p> : null}
        <div className="space-y-3">
          {answer.paragraphs.map((paragraph, index) => (
            <HighlightedText
              key={index}
              text={paragraph}
              spans={answer.notes.flatMap((note) =>
                note.span?.paragraph === index
                  ? [{ start: note.span.start, end: note.span.end }]
                  : [],
              )}
              className="block type-reading text-foreground"
            />
          ))}
        </div>
        {answer.notes.length > 0 ? (
          <div className="space-y-2">
            <h3 className="type-label text-foreground">Why it works</h3>
            <ul className="space-y-3">
              {answer.notes.map((note) => (
                <Note key={note.id} note={note} />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </details>
  );
}

function Note({ note }: { note: ModelAnswerNote }) {
  return (
    <li className="space-y-1 border-l-2 border-border-subtle pl-3">
      <p className="type-label text-foreground">
        “{note.phrase}”{" "}
        <span className="type-caption text-subtle-foreground">· {KIND_LABEL[note.kind]}</span>
      </p>
      <p className="type-body text-muted-foreground">{note.note}</p>
      {note.link ? (
        // A new tab: the draft on this page may hold unsaved text (as the save callout's links do).
        <a
          href={note.link.href}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 rounded-xs type-label text-ink-strong underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          See “{note.link.label}” in Lexora
          <ExternalLink aria-hidden className="size-3.5" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : null}
    </li>
  );
}
