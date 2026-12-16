import { Check, TriangleAlert } from "lucide-react";

import { wordTotal } from "./attempt-presentation";

/**
 * An answer's length against its prompt's minimum (P9.7). It warns only once something is written,
 * and reaching the minimum is stated plainly, without praise: length says nothing about quality.
 * The words carry the meaning, never the icon or the colour alone.
 */
export function WordCountIndicator({ count, minimum }: { count: number; minimum: number }) {
  return (
    <p data-slot="word-count" className="type-label text-muted-foreground tabular-nums">
      <span className="text-foreground">{wordTotal(count)}</span>
      {" · "}
      {count === 0 ? (
        `Minimum ${minimum}`
      ) : count < minimum ? (
        <span className="whitespace-nowrap text-warning">
          <TriangleAlert aria-hidden className="mr-1 inline size-3.5 align-text-bottom" />
          {`${minimum - count} below the minimum of ${minimum}`}
        </span>
      ) : (
        <span className="whitespace-nowrap">
          <Check aria-hidden className="mr-1 inline size-3.5 align-text-bottom" />
          {`Minimum of ${minimum} reached`}
        </span>
      )}
    </p>
  );
}
