import type { Metadata } from "next";

import { SpeakingHistory } from "@/features/speaking/speaking-history";
import { requireSession } from "@/server/auth/session";
import { listSpeakingAttempts } from "@/server/repositories/speaking-attempts";

export const metadata: Metadata = { title: "Speaking attempt history" };

export default async function SpeakingHistoryPage() {
  // The learner comes from the session, never from the request. This page streams after its
  // loading.tsx; the (app) layout checked the session above that boundary. Nothing here may answer
  // 404 or redirect.
  const session = await requireSession();
  const attempts = await listSpeakingAttempts(session.user.id).catch((error: unknown) => {
    console.error(
      "Speaking attempts failed to load",
      error instanceof Error ? error.name : "error",
    );
    return null;
  });
  return <SpeakingHistory attempts={attempts} now={new Date()} />;
}
