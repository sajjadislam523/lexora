"use client";

import { CircleCheck, CircleMinus, CircleX, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { evidenceButtonId, useWorkspace } from "./attempt-workspace";

const STATES: Record<
  "correct" | "wrong" | "empty",
  { label: string; icon: LucideIcon; tone: string; box: string }
> = {
  correct: {
    label: "Correct",
    icon: CircleCheck,
    tone: "text-success",
    box: "border-success/40",
  },
  wrong: { label: "Not correct", icon: CircleX, tone: "text-danger", box: "border-danger/40" },
  empty: {
    label: "No answer",
    icon: CircleMinus,
    tone: "text-muted-foreground",
    box: "border-border-strong",
  },
};

/** How one question went: the verdict in words with its icon, then why, then where it is shown. */
export function QuestionVerdict({
  number,
  state,
  evidence,
  children,
}: {
  number: number;
  state: keyof typeof STATES;
  /** The words of the passage that show the answer. */
  evidence: string;
  children: React.ReactNode;
}) {
  const { showEvidence } = useWorkspace();
  const { label, icon: Icon, tone, box } = STATES[state];
  return (
    <div
      data-slot="question-verdict"
      data-state={state}
      className={cn("rounded-md border px-3.5 py-3", box)}
    >
      <p className={cn("flex items-center gap-1.5 type-label", tone)}>
        <Icon aria-hidden className="size-4 shrink-0" />
        {label}
      </p>
      <div className="mt-1.5 space-y-1.5 type-body text-foreground">{children}</div>
      <Button
        id={evidenceButtonId(number)}
        type="button"
        variant="outline"
        size="sm"
        onClick={() => showEvidence({ number, text: evidence })}
        className="mt-3"
      >
        Show in the passage
        <span className="sr-only">for question {number}</span>
      </Button>
    </div>
  );
}
