import type { Metadata } from "next";

import { WritingHistory } from "@/features/writing/writing-history";
import { requireSession } from "@/server/auth/session";
import {
  listLatestWritingAssessments,
  listWritingAttempts,
} from "@/server/repositories/writing-attempts";

export const metadata: Metadata = { title: "Writing attempt history" };

export default async function WritingHistoryPage() {
  // The learner comes from the session, never from the request. This page streams after its
  // loading.tsx; the (app) layout checked the session above that boundary, and this check (the same
  // cached one) can't redirect mid-stream. Nothing on this page may answer 404 or redirect.
  const session = await requireSession();
  // Every attempt: pagination comes with P13.6. Only the data load is guarded; rendering errors go
  // to the Writing error boundary (writing/error.tsx).
  const [attempts, latest] = await Promise.all([
    listWritingAttempts(session.user.id).catch((error: unknown) => {
      console.error(
        "Writing attempts failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    }),
    // The rows still show if only the estimates fail (P10.7c).
    listLatestWritingAssessments(session.user.id).catch((error: unknown) => {
      console.error(
        "Writing assessments failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    }),
  ]);
  const estimates = latest && Object.fromEntries(latest.map((row) => [row.attemptId, row]));
  return <WritingHistory attempts={attempts} estimates={estimates} now={new Date()} />;
}
