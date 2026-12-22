import type { Metadata } from "next";

import { ProgressView } from "@/features/progress/progress-view";
import { requireSession } from "@/server/auth/session";
import { loadProgress } from "@/server/learning/progress";

export const metadata: Metadata = { title: "Progress" };

export default async function ProgressPage() {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const now = new Date();
  // Only the data load is guarded; rendering errors go to the (app) error boundary.
  const progress = await loadProgress(session.user.id, now).catch((error: unknown) => {
    console.error("Progress failed to load", error instanceof Error ? error.name : "error");
    return "unavailable" as const;
  });
  return <ProgressView progress={progress} now={now} />;
}
