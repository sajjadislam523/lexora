import type { Topic } from "@/language/schema/vocabulary";
import { topicFilters } from "@/language/topic-library";

import { FilterChipLink } from "./filter-chip";

/** A library's topics as one row of links with their counts, as the bank's filters work. */
export function TopicFilters({
  items,
  current,
  href,
}: {
  /** Everything in the library before this filter, though another may have been applied. */
  items: { topic: Topic }[];
  current: Topic | null;
  href: (topic: Topic | null) => string;
}) {
  return (
    <nav aria-label="Filter by topic">
      <ul className="flex flex-wrap gap-2">
        {topicFilters(items, current).map(({ topic, label, count }) => (
          <li key={label}>
            <FilterChipLink href={href(topic)} current={topic === current} count={count}>
              {label}
              <span className="sr-only">, </span>
            </FilterChipLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
