import { cn } from "@/lib/utils";

/**
 * The frame every Task 1 visual shares: its title, a summary for screen readers, the drawing and,
 * when the drawing isn't already text (a table or a process), the exact figures. It knows nothing
 * about chart kinds.
 */
export function VisualFigure({
  title,
  summary,
  table,
  children,
  className,
}: {
  title: string;
  /** The authored text alternative. Screen readers only: it gives away part of the answer. */
  summary: string;
  table?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("space-y-4", className)}>
      <figcaption className="type-subheading wrap-break-word text-foreground">{title}</figcaption>
      <p className="sr-only">{summary}</p>
      {children}
      {table}
    </figure>
  );
}
