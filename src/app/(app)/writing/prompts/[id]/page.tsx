import type { Metadata } from "next";

import { loadPromptDetail, loadUnfinishedAttempt } from "@/features/writing/load-prompt-detail";
import {
  WritingPromptDetail,
  WritingPromptUnavailable,
} from "@/features/writing/prompt-detail-view";
import { requireSession } from "@/server/auth/session";

type Props = PageProps<"/writing/prompts/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireSession();
  const { id } = await props.params;
  return { title: (await loadPromptDetail(id))?.title ?? "Writing prompt" };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
// Its 404 renders writing/not-found.tsx, inside the shell.
export default async function WritingPromptPage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const prompt = await loadPromptDetail(id);
  if (!prompt) return <WritingPromptUnavailable id={id} />;
  // After the prompt, not beside it: a 404 never reads the learner's attempts.
  const unfinished = await loadUnfinishedAttempt(session.user.id, prompt.id);
  return <WritingPromptDetail prompt={prompt} unfinished={unfinished} now={new Date()} />;
}
