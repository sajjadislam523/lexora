import * as React from "react";
import { cn } from "cn";

/**
 * Multi-line text, matching Input. 16px at every width, because it holds prose (and so iOS doesn't
 * zoom in on focus). It doesn't grow with its text: give it a height, and it scrolls inside.
 */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-16 w-full min-w-0 rounded-md border border-input bg-card px-3 py-2.5 type-reading text-foreground transition-[color,border-color,box-shadow] duration-120 ease-standard outline-none placeholder:text-subtle-foreground hover:border-foreground/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-disabled-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
