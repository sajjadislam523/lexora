import type { Metadata } from "next";

import { PageContainer } from "@/components/shell/page-container";
import { practiceFocusOf } from "@/features/practice/practice-path";
import { PracticeError, PracticeView } from "@/features/practice/practice-view";
import { requireSession } from "@/server/auth/session";
import { loadReviewSession } from "@/server/learning/review";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  // A drill (Phase 15 §3); any other value is the default session.
  const focus = practiceFocusOf((await searchParams).focus);
  const now = new Date();
  // Only the data load is guarded; rendering errors go to the (app) error boundary.
  const review = await loadReviewSession(session.user.id, now, focus).catch((error: unknown) => {
    console.error("Practice failed to load", error instanceof Error ? error.name : "error");
    return null;
  });
  return (
    <PageContainer>
      <div className="mx-auto max-w-reading">
        {review ? (
          <PracticeView session={review} focus={focus} loadedAt={now.toISOString()} />
        ) : (
          <PracticeError focus={focus} />
        )}
      </div>
    </PageContainer>
  );
}
