import { ExternalLink } from "lucide-react";

/** An expression's language page, in a new tab: this page may hold something that isn't saved yet. */
export function ExpressionLink({ term, href }: { term: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-flex max-w-full items-center gap-1 rounded-xs type-term-sm wrap-break-word text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {term}
      <ExternalLink aria-hidden className="size-3.5 shrink-0 text-subtle-foreground" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
