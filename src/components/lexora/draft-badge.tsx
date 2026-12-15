import { FilePen } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Marks Writing or Speaking content that is still `status: draft`. It appears only in local draft
 * preview (`showDrafts()` in src/server/content/draft-preview.ts); callers render it when a row's
 * status is "draft". The word "Draft" is the signal, not the colour; screen readers also hear that
 * the content isn't published.
 */
export function DraftBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="draft-badge"
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-xs bg-warning-soft px-1.5 type-micro text-warning",
        className,
      )}
      {...props}
    >
      <FilePen aria-hidden className="size-3" />
      Draft
      <span className="sr-only">: not published, shown only in local draft preview</span>
    </span>
  );
}
