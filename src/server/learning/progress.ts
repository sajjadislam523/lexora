import "server-only";

import { recallTrend, TREND_WEEKS, type TrendPoint } from "@/learning/trend";
import { db } from "@/server/db/client";
import {
  bankLinks,
  loadMistakes,
  type HomeBankLink,
  type HomeMistake,
} from "@/server/learning/home";
import {
  readingCounts,
  readingResults,
  recentActivity,
  recentPractice,
  reviewWeeks,
  speakingAssessmentHistory,
  speakingByPart,
  writingAssessmentHistory,
  writingByTask,
  type ActivityEvent,
  type ReadingCounts,
  type ReadingResultEntry,
  type RecentPractice,
  type SpeakingAssessmentEntry,
  type SpeakingPartProgress,
  type WritingAssessmentEntry,
  type WritingTaskProgress,
} from "@/server/repositories/progress";
import { bankCounts, recurringMistakes } from "@/server/repositories/review-cards";

/** How much of each list the page shows. */
const ACTIVITY = 12;
const ASSESSMENTS = 5;
const RESULTS = 5;

export type Progress = {
  recent: RecentPractice;
  /** The bank's own counts and filters, as on Home. Null when nothing is saved. */
  bank: HomeBankLink[] | null;
  mistakes: HomeMistake[];
  /** Null when there are too few answers to show one. */
  trend: TrendPoint[] | null;
  writing: { tasks: WritingTaskProgress[]; assessments: WritingAssessmentEntry[] };
  speaking: { parts: SpeakingPartProgress[]; assessments: SpeakingAssessmentEntry[] };
  reading: { counts: ReadingCounts; results: ReadingResultEntry[] };
  activity: ActivityEvent[];
};

/**
 * The learner's Progress at `now` (Phase 12), or null before they have done anything. Read from the
 * records each feature already keeps: the bank's counts and the recurring mistakes come from the
 * same functions Home uses, so the pages can't disagree.
 */
export async function loadProgress(userId: string, now: Date): Promise<Progress | null> {
  const [counts, mistakes, weeks, recent, tasks, written, parts, spoken, read, results, activity] =
    await Promise.all([
      bankCounts(userId, now),
      recurringMistakes(db, userId, null, now).then(loadMistakes),
      reviewWeeks(userId, now, TREND_WEEKS),
      recentPractice(userId, now),
      writingByTask(userId),
      writingAssessmentHistory(userId, ASSESSMENTS),
      speakingByPart(userId),
      speakingAssessmentHistory(userId, ASSESSMENTS),
      readingCounts(userId),
      readingResults(userId, RESULTS),
      recentActivity(userId, ACTIVITY),
    ]);
  // Everything a learner can do here leaves an event.
  if (activity.length === 0) return null;
  return {
    recent,
    bank: counts.total > 0 ? bankLinks(counts) : null,
    mistakes,
    trend: recallTrend(weeks),
    writing: { tasks, assessments: written },
    speaking: { parts, assessments: spoken },
    reading: { counts: read, results },
    activity,
  };
}
