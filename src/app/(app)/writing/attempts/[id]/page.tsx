import type { Metadata } from "next";

import { WritingAttemptUnavailable, WritingAttemptView } from "@/features/writing/attempt-view";
import { loadAssessments } from "@/features/writing/load-assessments";
import { loadAttempt } from "@/features/writing/load-attempt";
import { loadComparison } from "@/features/writing/load-comparison";
import { loadModelAnswers } from "@/features/writing/load-model-answers";
import { requireSession } from "@/server/auth/session";
import { showDrafts, visibleContentStatuses } from "@/server/content/draft-preview";

type Props = PageProps<"/writing/attempts/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const session = await requireSession();
  const { id } = await props.params;
  const found = await loadAttempt(session.user.id, id);
  // "Your attempt" tells this tab from the prompt's own.
  return {
    title: found ? `Your attempt: ${found.attempt.title ?? found.prompt.title}` : "Writing attempt",
  };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
// Its 404 renders writing/not-found.tsx, inside the shell.
export default async function WritingAttemptPage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const found = await loadAttempt(session.user.id, id);
  if (!found) return <WritingAttemptUnavailable id={id} />;
  // Read only once the attempt is known to be the learner's: a 404 reads nothing more (P10.8b).
  const [modelAnswers, assessments, comparison] = await Promise.all([
    loadModelAnswers(found.prompt.id),
    loadAssessments(session.user.id, found.attempt.id),
    // Only finished answers are compared, so nothing about it changes while the learner writes.
    found.attempt.status === "completed"
      ? loadComparison(session.user.id, found.attempt)
      : undefined,
  ]);
  return (
    <WritingAttemptView
      {...found}
      modelAnswers={modelAnswers}
      assessments={assessments}
      comparison={comparison}
      canStartAgain={visibleContentStatuses(showDrafts()).includes(found.prompt.status)}
      now={new Date()}
    />
  );
}
