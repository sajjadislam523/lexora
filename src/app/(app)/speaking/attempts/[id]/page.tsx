import type { Metadata } from "next";

import { SpeakingAttemptUnavailable, SpeakingAttemptView } from "@/features/speaking/attempt-view";
import { loadAttempt, loadComparison, loadExpressionsUsed } from "@/features/speaking/load-attempt";
import { loadModelAnswers } from "@/features/speaking/load-model-answers";
import { requireSession } from "@/server/auth/session";
import { showDrafts, visibleContentStatuses } from "@/server/content/draft-preview";

type Props = PageProps<"/speaking/attempts/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const session = await requireSession();
  const { id } = await props.params;
  const found = await loadAttempt(session.user.id, id);
  // "Your attempt" tells this tab from the question's own.
  return { title: found ? `Your attempt: ${found.question.question}` : "Speaking attempt" };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
// Its 404 renders speaking/not-found.tsx, inside the shell.
export default async function SpeakingAttemptPage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const found = await loadAttempt(session.user.id, id);
  if (!found) return <SpeakingAttemptUnavailable id={id} />;
  const [comparison, expressions, modelAnswers] = await Promise.all([
    loadComparison(session.user.id, found.attempt),
    loadExpressionsUsed(found.attempt, found.question),
    loadModelAnswers(found.question.id),
  ]);
  return (
    <SpeakingAttemptView
      {...found}
      comparison={comparison}
      expressions={expressions}
      modelAnswers={modelAnswers}
      canPractiseAgain={visibleContentStatuses(showDrafts()).includes(found.question.status)}
      now={new Date()}
    />
  );
}
