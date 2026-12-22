import "server-only";

import { generateExercises } from "@/learning/exercises";
import { practiceReasonText } from "@/learning/selection";
import { reviewStatus, type NextReview, type ReviewStatus } from "@/learning/status";
import { languageHref } from "@/language/links";
import type { ItemKind } from "@/language/schema/vocabulary";
import { db } from "@/server/db/client";
import { bankPath, type BankFilter } from "@/server/learning/bank";
import { describeEvidence, type MistakeEvidence } from "@/server/learning/evidence";
import { loadSessionPlan, type SessionPlan } from "@/server/learning/review";
import { loadMistakeNotes, loadPracticeMaterial } from "@/server/repositories/language/practice";
import { latestUnfinishedAttempt, type UnfinishedAttempt } from "@/server/repositories/progress";
import {
  bankCounts,
  recentlySaved,
  recurringMistakes,
  type BankCounts,
  type RecurringMistake,
} from "@/server/repositories/review-cards";

/**
 * Home (Phase 5 specification §18, D15; Phase 7.4, decision #94): only numbers that are persisted
 * or derived from persisted data, each one changing what the learner does next. No sample data,
 * percentages, streaks or "reviewed today". Nothing here schedules or writes.
 *
 * Home interprets nothing itself. What is ready, and why, comes from the session plan Practice
 * opens (`loadSessionPlan`); the bank line uses the bank's own filter counts and links to those
 * filters. Home never offers a review before it's due: its only review action opens /practice.
 */
const RECENT = 4;
const MISTAKES = 3;
/** Recurring mistakes whose senses are read at once: room for a few that can't be shown. */
const MISTAKE_BATCH = 6;

export type HomeRecent = {
  senseId: string;
  term: string;
  kind: ItemKind;
  senseLabel: string | null;
  /** The sense's authored best-when: a usage line, not a definition. */
  context: string;
  href: string;
  status: ReviewStatus;
};

export type HomeMistake = MistakeEvidence & { term: string; href: string };

/** One reason in the next session, in Practice's words, and how many items have it. */
export type HomeReason = { text: string; count: number };

export type HomeReady =
  | {
      kind: "session";
      /** Due senses Practice can offer now; `atLeast` when the backlog may be larger. */
      count: number;
      atLeast: boolean;
      /** The next session's reasons, in its order: what Practice will show, grouped. */
      reasons: HomeReason[];
    }
  /** Nothing Practice can offer now, and when the next review comes, if one is scheduled. */
  | { kind: "caught_up"; nextReview: NextReview | null };

/** A bank-line count: the bank's own filter count and its filtered view. */
export type HomeBankLink = { filter: BankFilter; count: number; label: string; href: string };

export type Home =
  | { kind: "empty"; unfinished: UnfinishedAttempt | null }
  | {
      kind: "learner";
      /** The latest unfinished Writing or Speaking attempt of the last 14 days (P12.7). */
      unfinished: UnfinishedAttempt | null;
      ready: HomeReady;
      /** Saved, then learning, known and due when there are any: the bank's chip counts. */
      bank: HomeBankLink[];
      recent: HomeRecent[];
      /** Up to three recurring mistakes (§16), most recent first. */
      mistakes: HomeMistake[];
    };

const BANK_LINE: { filter: BankFilter; label: string }[] = [
  { filter: "all", label: "saved" },
  { filter: "learning", label: "learning" },
  { filter: "known", label: "known" },
  { filter: "due", label: "due" },
];

/** The bank line from the bank's filter counts: "saved" always, the others when not zero. */
export function bankLinks(counts: BankCounts): HomeBankLink[] {
  return BANK_LINE.flatMap(({ filter, label }) => {
    const count = counts.filters[filter];
    return filter === "all" || count > 0 ? [{ filter, count, label, href: bankPath(filter) }] : [];
  });
}

/** What the session plan says is ready, with the next session's reasons grouped in order. */
export function readyFrom(plan: SessionPlan): HomeReady {
  if (plan.kind !== "session") {
    return { kind: "caught_up", nextReview: plan.kind === "caught_up" ? plan.nextReview : null };
  }
  const reasons: HomeReason[] = [];
  for (const item of plan.items) {
    const text = practiceReasonText(item.reason);
    const group = reasons.find((reason) => reason.text === text);
    if (group) group.count += 1;
    else reasons.push({ text, count: 1 });
  }
  return {
    kind: "session",
    count: plan.available?.count ?? plan.items.length,
    atLeast: plan.available?.atLeast ?? plan.more,
    reasons,
  };
}

/**
 * Up to three recurring mistakes, most recent first, each named from its sense's content: read
 * a few senses at a time (a mistake whose content is gone can't be shown), so a long list costs
 * no more than a short one.
 */
export async function loadMistakes(recurring: RecurringMistake[]) {
  const mistakes: HomeMistake[] = [];
  for (let start = 0; start < recurring.length; start += MISTAKE_BATCH) {
    const batch = recurring.slice(start, start + MISTAKE_BATCH);
    const read = await loadMistakeNotes(
      db,
      batch.map((r) => r.senseId),
    );
    const notes = new Map(read.map((n) => [n.senseId, n]));
    for (const r of batch) {
      const sense = notes.get(r.senseId);
      const evidence = describeEvidence(r, sense);
      if (!sense || !evidence) continue;
      const href = languageHref(sense.slug, { id: r.senseId, label: sense.label ?? undefined });
      mistakes.push({ ...evidence, term: sense.term, href });
      if (mistakes.length === MISTAKES) return mistakes;
    }
  }
  return mistakes;
}

/** The bank's counts, the latest saves and up to three recurring mistakes, with their content. */
async function loadOwnReads(userId: string, now: Date, allRecurring: Promise<RecurringMistake[]>) {
  const [counts, recent, recurring] = await Promise.all([
    bankCounts(userId, now),
    recentlySaved(userId, RECENT),
    allRecurring,
  ]);
  // A save's status needs its material only if the importer hasn't stored `has_exercise` yet.
  const [mistakes, materials] = await Promise.all([
    loadMistakes(recurring),
    loadPracticeMaterial(
      db,
      recent.filter((entry) => entry.hasExercise === null).map((entry) => entry.senseId),
    ),
  ]);
  return { counts, recent, mistakes, materials };
}

/**
 * The learner's Home at `now`: the session plan (shared with Practice) alongside Home's own
 * reads — the bank's counts, the latest saves and the recurring mistakes, then the content that
 * names the mistakes shown. Bounded, batched, no read per saved sense. The recurring mistakes are
 * read once: the plan re-asks from the same read (Phase 7.5) instead of reading its own.
 */
export async function loadHome(userId: string, now: Date): Promise<Home> {
  const recurring = recurringMistakes(db, userId, null, now);
  const [plan, { counts, recent, mistakes, materials }, unfinished] = await Promise.all([
    loadSessionPlan(userId, now, { countAvailable: true, recurring }),
    loadOwnReads(userId, now, recurring),
    latestUnfinishedAttempt(userId, now),
  ]);
  if (counts.total === 0) return { kind: "empty", unfinished };

  const material = new Map(materials.map((m) => [m.senseId, m]));

  return {
    kind: "learner",
    unfinished,
    ready: readyFrom(plan),
    bank: bankLinks(counts),
    recent: recent.map((entry) => {
      const senseMaterial = entry.hasExercise === null ? material.get(entry.senseId) : undefined;
      return {
        senseId: entry.senseId,
        term: entry.headword,
        kind: entry.kind,
        senseLabel: entry.senseLabel,
        context: entry.bestWhen,
        href: languageHref(entry.slug, {
          id: entry.senseId,
          label: entry.senseLabel ?? undefined,
        }),
        status: reviewStatus(
          {
            card: entry.card,
            retired: false,
            hasExercise:
              entry.hasExercise ??
              (senseMaterial ? generateExercises(senseMaterial).length > 0 : false),
          },
          now,
        ),
      };
    }),
    mistakes,
  };
}
