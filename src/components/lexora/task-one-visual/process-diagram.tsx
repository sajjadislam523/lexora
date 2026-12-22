import { ArrowDown, ChevronLeft } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ProcessData } from "@/writing/schema/content";

/**
 * A process as one column of numbered boxes. It is a real ordered list, so it needs no separate
 * text alternative. The content format has no branches: a side path is described in its stage.
 */
export function ProcessDiagram({ process }: { process: ProcessData }) {
  const { stages, cycle } = process;
  return (
    <div className={cn("relative", cycle && "pr-8")}>
      {/* Safari drops the list from an <ol> without markers, unless it says it is one. */}
      <ol role="list">
        {stages.map(({ id, label, description }, index) => {
          const isLast = index === stages.length - 1;
          return (
            <li key={id}>
              <div className="space-y-1 rounded-md border border-border-strong bg-muted p-3 wrap-break-word">
                <p className="type-label text-foreground">
                  <span className="sr-only">Stage </span>
                  {index + 1}. {label}
                </p>
                {description ? (
                  <p className="type-body text-muted-foreground">{description}</p>
                ) : null}
                {cycle && isLast ? (
                  <p className="type-label text-foreground">
                    Then back to stage 1: {stages[0]!.label}
                  </p>
                ) : null}
              </div>
              {isLast ? null : (
                <ArrowDown aria-hidden className="mx-auto my-1.5 size-4 text-muted-foreground" />
              )}
            </li>
          );
        })}
      </ol>
      {cycle ? (
        // The way back, from the last box up to the first. The last stage says it in words.
        <span
          aria-hidden
          className="absolute top-6 right-1 bottom-6 w-7 rounded-r-md border-y border-r border-muted-foreground"
        >
          <ChevronLeft className="absolute -top-2 -left-1.5 size-4 text-muted-foreground" />
        </span>
      ) : null}
    </div>
  );
}
