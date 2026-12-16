import type { Metadata } from "next";

import { loadPromptDetail } from "@/features/writing/load-prompt-detail";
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
export default async function WritingPromptPage(props: Props) {
  await requireSession();
  const { id } = await props.params;
  const prompt = await loadPromptDetail(id);
  return prompt ? <WritingPromptDetail prompt={prompt} /> : <WritingPromptUnavailable id={id} />;
}
