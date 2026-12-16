import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { TaskOneVisual } from "@/components/lexora/task-one-visual";
import { Card, CardContent } from "@/components/ui/card";
import type { WritingPrompt } from "@/server/repositories/writing-prompts";

import { promptLength } from "./prompt-library";

/** The parts the prompt's page and the attempt's page share. */

/** The way back, above a page's title. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    // In a block of its own, so the link's negative margin doesn't cancel the space below it.
    <div>
      <Link
        href={href}
        className="-my-1 inline-flex items-center gap-1.5 rounded-sm py-1 type-label text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {children}
      </Link>
    </div>
  );
}

/** What the learner works from: the question, how to answer it, and a Task 1 prompt's visual. */
export function PromptBrief({ prompt }: { prompt: WritingPrompt }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-5">
          <section className="space-y-2">
            <h2 className="type-subheading text-foreground">Question</h2>
            <p className="type-reading wrap-break-word whitespace-pre-line text-foreground">
              {prompt.prompt}
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="type-subheading text-foreground">How to answer</h2>
            <p className="type-body wrap-break-word whitespace-pre-line text-foreground">
              {prompt.instructions}
            </p>
            <p className="type-label text-foreground">{promptLength(prompt)}</p>
          </section>
        </CardContent>
      </Card>
      {prompt.visual ? (
        <Card>
          {/* No padding of its own: the visual's tables are sized for a plain card on a phone. */}
          <CardContent>
            <TaskOneVisual visual={prompt.visual} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
