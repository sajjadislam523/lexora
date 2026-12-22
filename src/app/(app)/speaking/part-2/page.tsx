import type { Metadata } from "next";

import { loadQuestionLibrary } from "@/features/speaking/load-question-library";
import { QuestionLibraryView } from "@/features/speaking/question-library-view";
import { requireSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Speaking Part 2 cue cards" };

export default async function SpeakingPart2Page(props: PageProps<"/speaking/part-2">) {
  await requireSession();
  return <QuestionLibraryView {...await loadQuestionLibrary("part_2", props.searchParams)} />;
}
