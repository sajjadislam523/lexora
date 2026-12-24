import { FilterChipLink } from "@/components/lexora/filter-chip";
import type { EssayType } from "@/writing/schema/vocabulary";

import { essayTypeFilters } from "./prompt-library";

/** Task 2's essay types as one row of links with their counts, like `TopicFilters`. */
export function EssayTypeFilters({
  items,
  current,
  href,
}: {
  /** The prompts that match the other filter, before this one. */
  items: { essayType: EssayType | null }[];
  current: EssayType | null;
  href: (essayType: EssayType | null) => string;
}) {
  return (
    <nav aria-label="Filter by essay type">
      <ul className="flex flex-wrap gap-2">
        {essayTypeFilters(items, current).map(({ essayType, label, count }) => (
          <li key={label}>
            <FilterChipLink href={href(essayType)} current={essayType === current} count={count}>
              {label}
              <span className="sr-only">, </span>
            </FilterChipLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
