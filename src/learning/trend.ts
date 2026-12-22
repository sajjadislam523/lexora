/**
 * The one trend on Progress (P12.6): of the review answers in each of the last weeks, how many were
 * right. It is recall, the thing Lexora practises, and not a self-assessment or a band.
 */

export const TREND_WEEKS = 8;
/** A week with fewer answers says too little to draw. */
export const TREND_MIN_ANSWERS = 5;
/** Fewer weeks than this is no trend. */
export const TREND_MIN_POINTS = 3;

export type TrendPoint = { weeksAgo: number; answers: number; correct: number };

/** The weeks to draw, oldest first, or null when there are too few to show a trend. */
export function recallTrend(weeks: readonly TrendPoint[]): TrendPoint[] | null {
  const points = weeks
    .filter((week) => week.answers >= TREND_MIN_ANSWERS && week.weeksAgo < TREND_WEEKS)
    .sort((a, b) => b.weeksAgo - a.weeksAgo);
  return points.length < TREND_MIN_POINTS ? null : points;
}
