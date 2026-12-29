import { integer, pgEnum, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

import { users } from "./auth";

/**
 * Per-user limits on state-changing requests (Phase 5 D17, specification §9.3 and §21). One row
 * per learner per action, holding the current one-minute window and how many requests it has
 * counted, so the table never grows beyond users × actions and needs no clean-up. Anonymous
 * public search is limited at the edge by Vercel Firewall, not here.
 */
export const limitedAction = pgEnum("limited_action", [
  // Saving and removing a sense (PUT / DELETE /api/bank/saved/[senseId]).
  "bank_write",
  // Review answers (POST /api/review/answers, Phase 5 Step 5).
  "review_answer",
  // Phase 8 (P8.9b): added before their endpoints, as review_answer was. Append new values at the
  // end: a value inserted mid-list makes drizzle-kit emit ADD VALUE … BEFORE.
  // Creating, deleting, completing and assessing a writing attempt (P9.4, P9.9b, P10.9, P10.7a).
  "writing_attempt_write",
  // Draft autosave (PATCH /api/writing/attempts/[id], P9.6a): its own bucket, so typing can't use up
  // the limit for creating or assessing.
  "writing_draft_save",
  // Rule-based analysis of a draft (POST /api/writing/analyze, P10.4): limited, though it stores
  // nothing.
  "writing_analyze",
  // Creating, updating and deleting a speaking attempt (/api/speaking/attempts, P11.7, P11.8).
  "speaking_attempt_write",
  "reading_attempt_write",
  "reading_answer_save",
]);

export const requestLimits = pgTable(
  "request_limits",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: limitedAction().notNull(),
    /** Start of the minute this row is counting. */
    windowStart: timestamp({ withTimezone: true }).notNull(),
    count: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.action] })],
);
