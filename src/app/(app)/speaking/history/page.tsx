import type { Metadata } from "next";

import { SpeakingHistory } from "@/features/speaking/speaking-history";
import { HISTORY_PAGE_SIZE, pageParam, readPage } from "@/lib/paging";
import { requireSession } from "@/server/auth/session";
import {
  countSpeakingAttempts,
  listSpeakingAttempts,
} from "@/server/repositories/speaking-attempts";

export const metadata: Metadata = { title: "Speaking attempt history" };

export default async function SpeakingHistoryPage(props: PageProps<"/speaking/history">) {
  // The learner comes from the session, never from the request. This page streams after its
  // loading.tsx; the (app) layout checked the session above that boundary. Nothing here may answer
  // 404 or redirect, so a page past the end shows the last one.
  const session = await requireSession();
  const { user } = session;
  const attempts = await readPage(
    pageParam((await props.searchParams).page),
    HISTORY_PAGE_SIZE,
    () => countSpeakingAttempts(user.id),
    (range) => listSpeakingAttempts(user.id, range),
  ).catch((error: unknown) => {
    console.error(
      "Speaking attempts failed to load",
      error instanceof Error ? error.name : "error",
    );
    return null;
  });
  return <SpeakingHistory attempts={attempts} now={new Date()} />;
}
