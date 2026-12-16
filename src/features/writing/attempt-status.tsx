import { cn } from "@/lib/utils";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

import { attemptStatusLabel } from "./attempt-presentation";

/** Where the attempt stands, as a pill (DESIGN.md §9.6): text and a dot, never colour alone. */
export function AttemptStatus({ status }: { status: WritingAttemptSummary["status"] }) {
  const completed = status === "completed";
  return (
    <span
      data-slot="attempt-status"
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 type-micro whitespace-nowrap",
        completed ? "bg-success-soft text-success" : "bg-ink-soft text-ink-strong",
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", completed ? "bg-success" : "bg-ink")}
      />
      {attemptStatusLabel(status)}
    </span>
  );
}
