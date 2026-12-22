import "server-only";

import {
  listWritingAssessments,
  type WritingAssessment,
} from "@/server/repositories/writing-attempts";
import { CRITERIA } from "@/writing/criteria";
import type { Ratings, SavedAssessment } from "@/writing/self-assessment";

/** What the page may show of a stored assessment: never the user or attempt ID. */
export function assessmentView(row: WritingAssessment): SavedAssessment {
  return {
    id: row.id,
    ratings: Object.fromEntries(
      CRITERIA.map((criterion) => [criterion, row[criterion]]),
    ) as Ratings,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * The learner's self-assessments of their attempt, newest first (P10.7b), or null when they couldn't
 * be read: the attempt still works, and the form still saves. Call it only once the attempt is known
 * to be the learner's; the user ID comes from the session.
 */
export async function loadAssessments(
  userId: string,
  attemptId: string,
): Promise<SavedAssessment[] | null> {
  try {
    return (await listWritingAssessments(userId, attemptId)).map(assessmentView);
  } catch (error) {
    console.error(
      "Writing assessments failed to load",
      error instanceof Error ? error.name : "error",
    );
    return null;
  }
}
