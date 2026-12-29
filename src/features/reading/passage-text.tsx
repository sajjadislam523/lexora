"use client";

import { Button } from "@/components/ui/button";

import { EVIDENCE_ID, useWorkspace } from "./attempt-workspace";

/**
 * The passage as the learner reads it. After checking, it highlights the words that show the
 * answer to the question the learner asked about (P31.4), with the way back under that paragraph.
 */
export function PassageText({ paragraphs }: { paragraphs: readonly string[] }) {
  const { evidence, backToQuestion } = useWorkspace();
  return (
    <section aria-labelledby="passage-title" className="space-y-4">
      <h2 id="passage-title" className="type-subheading text-foreground">
        Passage
      </h2>
      {paragraphs.map((paragraph, i) => {
        // Exact and found once: the content check makes sure (src/reading/schema/content.ts).
        const at = evidence ? paragraph.indexOf(evidence.text) : -1;
        if (!evidence || at === -1) {
          return (
            <p key={i} className="max-w-prose type-reading text-foreground">
              {paragraph}
            </p>
          );
        }
        return (
          <div key={i} className="space-y-2">
            <p className="max-w-prose type-reading text-foreground">
              {paragraph.slice(0, at)}
              <mark
                id={EVIDENCE_ID}
                tabIndex={-1}
                className="rounded-xs bg-highlight px-0.5 text-highlight-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="sr-only">Question {evidence.number}: </span>
                {evidence.text}
              </mark>
              {paragraph.slice(at + evidence.text.length)}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={backToQuestion}>
              Back to question {evidence.number}
            </Button>
          </div>
        );
      })}
    </section>
  );
}
