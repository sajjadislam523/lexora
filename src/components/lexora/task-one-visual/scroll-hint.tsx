import { cn } from "@/lib/utils";

/**
 * Says that part of a visual is out of view, because a phone hides the scrollbar and the cut can
 * fall neatly between two columns. The scroller's name already says it to screen readers.
 */
export function ScrollHint({
  whole,
  className,
}: {
  whole: string;
  /** Where it goes, when that isn't the width of a phone. */
  className?: string;
}) {
  return (
    <p
      aria-hidden
      className={cn("mb-2 type-caption text-muted-foreground", className ?? "sm:hidden")}
    >
      Scroll sideways to see {whole}.
    </p>
  );
}
