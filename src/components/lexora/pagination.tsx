import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/** _Previous_, "Page 2 of 3" and _Next_ under a list, or nothing when it has one page. */
export function Pagination({
  page,
  pages,
  hrefOf,
}: {
  page: number;
  pages: number;
  hrefOf: (page: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      <PageLink
        href={page > 1 ? hrefOf(page - 1) : undefined}
        label={`Previous page, page ${page - 1} of ${pages}`}
      >
        <ChevronLeft aria-hidden className="size-4" />
        Previous
      </PageLink>
      <p className="type-caption text-muted-foreground">
        Page {page} of {pages}
      </p>
      <PageLink
        href={page < pages ? hrefOf(page + 1) : undefined}
        label={`Next page, page ${page + 1} of ${pages}`}
      >
        Next
        <ChevronRight aria-hidden className="size-4" />
      </PageLink>
    </nav>
  );
}

/** A page link, or a dimmed placeholder at either end so the controls don't move. */
function PageLink({
  href,
  label,
  children,
}: {
  href?: string;
  label: string;
  children: React.ReactNode;
}) {
  const shape =
    "inline-flex h-control-md items-center gap-1.5 rounded-md border px-3 type-label max-sm:h-11";
  if (!href) {
    return (
      <span aria-hidden className={cn(shape, "border-border text-disabled-foreground")}>
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        shape,
        "border-border bg-card text-foreground transition-colors duration-120 ease-standard outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {children}
    </Link>
  );
}
