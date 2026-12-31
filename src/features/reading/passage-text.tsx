"use client";

import { Button } from "@/components/ui/button";
import { PARAGRAPH_IDS } from "@/reading/schema/vocabulary";

import { EVIDENCE_ID, paragraphId, useWorkspace } from "./attempt-workspace";

/**
 * The passage as the learner reads it, with its paragraphs' letters when a question names one
 * (P34.3). After checking, it highlights the words that show the answer to the question the learner
 * asked about (P31.4), or a useful expression (P32.3). The way back is under that paragraph, or
 * under the one a question asked the learner to read.
 */
export function PassageText({
  title = "Passage",
  note,
  paragraphs,
  lettered,
}: {
  /** In a full practice: "Passage 2: …". */
  title?: string;
  note?: string;
  paragraphs: readonly string[];
  lettered: boolean;
}) {
  const { evidence, goBack } = useWorkspace();
  return (
    <section aria-labelledby="passage-title" className="space-y-4">
      <h2 id="passage-title" className="type-subheading text-foreground">
        {title}
      </h2>
      {note ? <p className="type-caption text-muted-foreground">{note}</p> : null}
      {paragraphs.map((paragraph, i) => {
        const letter = PARAGRAPH_IDS[i]!;
        const text = evidence && "text" in evidence ? evidence.text : null;
        // Exact and found once: the content check makes sure (src/reading/schema/content.ts).
        const at = text === null ? -1 : paragraph.indexOf(text);
        const here =
          at !== -1 || (evidence && "paragraph" in evidence && evidence.paragraph === letter);
        return (
          <div key={i} className="space-y-2">
            <p
              {...(lettered ? { id: paragraphId(letter), tabIndex: -1 } : {})}
              // Below the top bar and the bar with the switch, which may take two lines.
              className="max-w-prose scroll-mt-40 rounded-xs type-reading text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring xl:scroll-mt-6"
            >
              {lettered ? (
                <span className="mr-2 font-semibold">
                  <span className="sr-only">Paragraph </span>
                  {letter.toUpperCase()}
                </span>
              ) : null}
              {evidence && text !== null && at !== -1 ? (
                <>
                  {paragraph.slice(0, at)}
                  <mark
                    id={EVIDENCE_ID}
                    tabIndex={-1}
                    className="rounded-xs bg-highlight px-0.5 text-highlight-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="sr-only">{evidence.label}: </span>
                    {text}
                  </mark>
                  {paragraph.slice(at + text.length)}
                </>
              ) : (
                paragraph
              )}
            </p>
            {evidence && here ? (
              <Button type="button" variant="outline" size="sm" onClick={goBack}>
                Back to {evidence.name}
              </Button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
