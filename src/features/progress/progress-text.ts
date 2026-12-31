import { daysAgo } from "@/learning/days-ago";
import type {
  ActivityEvent,
  ReadingCounts,
  ReadingResultEntry,
  RecentPractice,
  SpeakingAssessmentEntry,
  SpeakingPartProgress,
  WritingAssessmentEntry,
  WritingTaskProgress,
} from "@/server/repositories/progress";
import { inTimeText } from "@/reading/sitting";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";
import { SPEAKING_CRITERIA, SPEAKING_CRITERION_GUIDE } from "@/speaking/self-assessment";
import { CRITERIA, criterionGuide } from "@/writing/criteria";
import type { WritingTaskType } from "@/writing/schema/vocabulary";
import { timedText } from "@/writing/timer";

/** The words Progress uses. Pure: the caller passes the time. */

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const taskLabel = (task: WritingTaskType) => (task === "task_1" ? "Task 1" : "Task 2");
const partLabel = (part: SpeakingPart) => `Part ${part.slice(-1)}`;

export const writingAttemptHref = (id: string) => `/writing/attempts/${id}`;
export const speakingAttemptHref = (id: string) => `/speaking/attempts/${id}`;
/** A Reading attempt, or a sitting of a full practice. */
export const readingAttemptHref = ({
  attemptId,
  sitting,
}: {
  attemptId: string;
  sitting: boolean;
}) => `/reading/${sitting ? "sittings" : "attempts"}/${attemptId}`;

/** "12 review answers · 2 Writing attempts · 1 Speaking attempt · 1 Reading attempt", without zeros. Null for none. */
export function recentPracticeText({ reviews, writing, speaking, reading }: RecentPractice) {
  const parts = [
    reviews && plural(reviews, "review answer"),
    writing && plural(writing, "Writing attempt"),
    speaking && plural(speaking, "Speaking attempt"),
    reading && plural(reading, "Reading attempt"),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** "Task 1: 3 attempts, 1 finished". */
export const writingTaskText = ({ taskType, attempts, completed }: WritingTaskProgress) =>
  `${taskLabel(taskType)}: ${plural(attempts, "attempt")}, ${completed} finished`;

/** "Part 2: 3 attempts, 2 recorded". */
export const speakingPartText = ({ part, attempts, recorded }: SpeakingPartProgress) =>
  `${partLabel(part)}: ${plural(attempts, "attempt")}, ${recorded} recorded`;

/** "3 attempts, 2 checked". */
export const readingCountsText = ({ attempts, checked }: ReadingCounts) =>
  `${plural(attempts, "attempt")}, ${checked} checked`;

/** "9 of 13 correct · Timed for 24 minutes · Checked 3 days ago". Without the timer, no time. A full practice handed in
 * late: "28 of 40 correct, 24 within the time · Checked 3 days ago". */
export const readingResultText = (entry: ReadingResultEntry, now: Date) =>
  `${entry.correctCount} of ${entry.questionCount} correct${inTimeText(entry)}${entry.elapsedSeconds > 0 ? ` · ${timedText(entry.elapsedSeconds)}` : ""} · Checked ${daysAgo(entry.checkedAt, now)}`;

/** "Fluency 6 (was 5)": the earlier rating only when it differs. The number stays with its name. */
function ratingText(name: string, rating: number, previous: number | undefined) {
  return previous === undefined || previous === rating
    ? `${name}\u00a0${rating}`
    : `${name}\u00a0${rating} (was\u00a0${previous})`;
}

export function writingEstimate(entry: WritingAssessmentEntry, now: Date) {
  return [
    `${taskLabel(entry.taskType)} · Assessed ${daysAgo(entry.createdAt, now)}`,
    CRITERIA.map((criterion) =>
      ratingText(
        criterionGuide(criterion, entry.taskType).name,
        entry.ratings[criterion],
        entry.previous?.[criterion],
      ),
    ).join(" · "),
  ];
}

export function speakingEstimate(entry: SpeakingAssessmentEntry, now: Date) {
  return [
    `${partLabel(entry.part)} · Saved ${daysAgo(entry.createdAt, now)}`,
    SPEAKING_CRITERIA.map((criterion) =>
      ratingText(
        SPEAKING_CRITERION_GUIDE[criterion].name,
        entry.ratings[criterion],
        entry.previous?.[criterion],
      ),
    ).join(" · "),
  ];
}

const WRITING_EVENT = {
  writing_started: "Started",
  writing_finished: "Finished",
  writing_assessed: "Assessed",
} as const;

/** One event of the activity list: what happened, more about it, and where it leads. */
export function activityRow(event: ActivityEvent, now: Date) {
  const when = daysAgo(event.at, now);
  switch (event.kind) {
    case "reviewed":
      return {
        name: `Answered ${plural(event.answers, "review question")}`,
        details: `${event.correct} right · ${when}`,
        href: "/practice",
      };
    case "saved":
      return {
        name: `Saved ${plural(event.meanings, "meaning")}`,
        details: `“${event.latest}”${event.meanings > 1 ? ` and ${plural(event.meanings - 1, "other")}` : ""} · ${when}`,
        href: "/bank",
      };
    case "speaking_saved":
      return {
        name: `Answered “${event.question}”`,
        details: `Speaking ${partLabel(event.part)} · ${when}`,
        href: speakingAttemptHref(event.attemptId),
      };
    case "reading_started":
    case "reading_checked":
      return {
        name: `${event.kind === "reading_started" ? "Started" : "Checked"} “${event.title}”`,
        details: `Reading · ${when}`,
        href: readingAttemptHref(event),
      };
    default:
      return {
        name: `${WRITING_EVENT[event.kind]} “${event.title}”`,
        details: `Writing ${taskLabel(event.taskType)} · ${when}`,
        href: writingAttemptHref(event.attemptId),
      };
  }
}
