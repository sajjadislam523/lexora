import type { Metadata } from "next";

import { ReadingHistory } from "@/features/reading/reading-history";
import { HISTORY_PAGE_SIZE, pageParam, readPage } from "@/lib/paging";
import { requireSession } from "@/server/auth/session";
import { countReadingAttempts, listReadingAttempts } from "@/server/repositories/reading-attempts";

export const metadata: Metadata = { title: "Reading attempt history" };

export default async function ReadingHistoryPage(props: PageProps<"/reading/history">) {
  // The learner comes from the session, never from the request. Nothing here may answer 404 or
  // redirect, because the page streams after its loading.tsx: a page past the end shows the last one.
  const { user } = await requireSession();
  const attempts = await readPage(
    pageParam((await props.searchParams).page),
    HISTORY_PAGE_SIZE,
    () => countReadingAttempts(user.id),
    (range) => listReadingAttempts(user.id, range),
  ).catch((error: unknown) => {
    console.error("Reading attempts failed to load", error instanceof Error ? error.name : "error");
    return null;
  });
  return <ReadingHistory attempts={attempts} now={new Date()} />;
}
