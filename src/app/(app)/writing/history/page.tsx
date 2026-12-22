import type { Metadata } from "next";

import { WritingHistory } from "@/features/writing/writing-history";
import { HISTORY_PAGE_SIZE, pageParam, readPage } from "@/lib/paging";
import { requireSession } from "@/server/auth/session";
import {
  countWritingAttempts,
  listLatestWritingAssessments,
  listWritingAttempts,
} from "@/server/repositories/writing-attempts";

export const metadata: Metadata = { title: "Writing attempt history" };

export default async function WritingHistoryPage(props: PageProps<"/writing/history">) {
  // The learner comes from the session, never from the request. This page streams after its
  // loading.tsx; the (app) layout checked the session above that boundary, and this check (the same
  // cached one) can't redirect mid-stream. Nothing on this page may answer 404 or redirect: a page past the end shows the last one.
  const session = await requireSession();
  const { user } = session;
  // Only the data load is guarded; rendering errors go to the Writing error boundary
  // (writing/error.tsx).
  const attempts = await readPage(
    pageParam((await props.searchParams).page),
    HISTORY_PAGE_SIZE,
    () => countWritingAttempts(user.id),
    (range) => listWritingAttempts(user.id, range),
  ).catch((error: unknown) => {
    console.error("Writing attempts failed to load", error instanceof Error ? error.name : "error");
    return null;
  });
  // The rows still show if only the estimates fail (P10.7c).
  const latest = await listLatestWritingAssessments(
    user.id,
    attempts?.rows.map((attempt) => attempt.id) ?? [],
  ).catch((error: unknown) => {
    console.error(
      "Writing assessments failed to load",
      error instanceof Error ? error.name : "error",
    );
    return null;
  });
  const estimates = latest && Object.fromEntries(latest.map((row) => [row.attemptId, row]));
  return <WritingHistory attempts={attempts} estimates={estimates} now={new Date()} />;
}
