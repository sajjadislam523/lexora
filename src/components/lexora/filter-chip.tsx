import { Check } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import { LANGUAGE_CATEGORIES, type LanguageCategory } from "./language-category";

type FilterChipProps = Omit<React.ComponentProps<"button">, "type"> & {
  pressed: boolean;
  /** Optional category: shows its colour dot (until pressed) so the chip links to result badges. */
  category?: LanguageCategory;
  count?: number;
};

const chipClass = (active: boolean) =>
  cn(
    "inline-flex h-control-sm shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 type-label whitespace-nowrap transition-[color,background-color,border-color] duration-120 ease-standard outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:text-disabled-foreground max-sm:h-8",
    active
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
  );

function ChipCount({ count, active }: { count: number; active: boolean }) {
  return (
    <span
      className={cn(
        "font-mono text-2xs tabular-nums",
        active ? "text-primary-foreground/75" : "text-subtle-foreground",
      )}
    >
      {count}
    </span>
  );
}

/**
 * Toggleable filter pill (e.g. Finder category filters). One of the few pill shapes in Lexora.
 * Inactive: hairline outline. Active: charcoal fill and a tick (in place of the category dot), so
 * colour isn't the only signal. State is exposed with aria-pressed.
 */
export function FilterChip({
  pressed,
  category,
  count,
  className,
  children,
  ...props
}: FilterChipProps) {
  const config = category ? LANGUAGE_CATEGORIES[category] : null;

  return (
    <button
      type="button"
      data-slot="filter-chip"
      aria-pressed={pressed}
      className={cn(chipClass(pressed), className)}
      {...props}
    >
      {pressed ? (
        <Check aria-hidden className="size-3.5 shrink-0" />
      ) : config ? (
        <span aria-hidden className={cn("size-1.5 rounded-full", config.dot)} />
      ) : null}
      {children ?? config?.label}
      {count !== undefined ? <ChipCount count={count} active={pressed} /> : null}
    </button>
  );
}

/**
 * A filter pill that navigates: one of a single-select set of links that each show a filtered
 * view (the language bank's learning-state filters). It looks like a FilterChip; the current one
 * is marked with aria-current, since following a link is navigation, not a toggle, and shows a tick
 * beside its charcoal fill.
 */
export function FilterChipLink({
  current,
  count,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Link> & { current: boolean; count?: number }) {
  return (
    <Link
      data-slot="filter-chip"
      aria-current={current ? "page" : undefined}
      className={cn(chipClass(current), className)}
      {...props}
    >
      {current ? <Check aria-hidden className="size-3.5 shrink-0" /> : null}
      {children}
      {count !== undefined ? <ChipCount count={count} active={current} /> : null}
    </Link>
  );
}
