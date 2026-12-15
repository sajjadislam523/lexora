import type { Metadata } from "next";

import { loadPromptLibrary } from "@/features/writing/load-prompt-library";
import { PromptLibraryView } from "@/features/writing/prompt-library-view";
import { requireSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Writing Task 2 prompts" };

export default async function WritingTask2Page(props: PageProps<"/writing/task-2">) {
  await requireSession();
  return <PromptLibraryView {...await loadPromptLibrary("task_2", props.searchParams)} />;
}
