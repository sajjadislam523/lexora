/**
 * Says that part of a visual is out of view, because a phone hides the scrollbar and the cut can
 * fall neatly between two columns. The scroller's name already says it to screen readers.
 */
export function ScrollHint({ whole }: { whole: string }) {
  return (
    <p aria-hidden className="mb-2 type-caption text-muted-foreground sm:hidden">
      Scroll sideways to see {whole}.
    </p>
  );
}
