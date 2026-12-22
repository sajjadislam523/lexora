import type { Metadata } from "next";

import { loadQuestionLibrary } from "@/features/speaking/load-question-library";
import { QuestionLibraryView } from "@/features/speaking/question-library-view";
import { requireSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Speaking Part 1 questions" };

export default async function SpeakingPart1Page(props: PageProps<"/speaking/part-1">) {
  await requireSession();
  return <QuestionLibraryView {...await loadQuestionLibrary("part_1", props.searchParams)} />;
}
