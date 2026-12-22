import type { Metadata } from "next";

import { loadExpressions, loadQuestion } from "@/features/speaking/load-question";
import {
  SpeakingQuestionUnavailable,
  SpeakingQuestionView,
} from "@/features/speaking/question-view";
import { requireSession } from "@/server/auth/session";

type Props = PageProps<"/speaking/questions/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireSession();
  const { id } = await props.params;
  return { title: (await loadQuestion(id))?.question ?? "Speaking question" };
}

// No loading.tsx above this page, and nothing streams before the question is found: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
// Its 404 renders speaking/not-found.tsx, inside the shell.
export default async function SpeakingQuestionPage(props: Props) {
  const { user } = await requireSession();
  const { id } = await props.params;
  const question = await loadQuestion(id);
  if (!question) return <SpeakingQuestionUnavailable id={id} />;
  return (
    <SpeakingQuestionView
      learnerId={user.id}
      question={question}
      expressions={loadExpressions(question)}
    />
  );
}
