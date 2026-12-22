import { TaskOneVisual } from "@/components/lexora/task-one-visual";
import { Card, CardContent } from "@/components/ui/card";
import type { WritingPrompt } from "@/server/repositories/writing-prompts";

import { promptLength } from "./prompt-library";

/**
 * What the learner works from, on the prompt's page and the attempt's: the question, how to answer
 * it, and a Task 1 prompt's visual.
 */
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
