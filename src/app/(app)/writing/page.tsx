import type { Metadata } from "next";

import { WritingDashboard } from "@/features/writing/writing-dashboard";
import { requireSession } from "@/server/auth/session";
import { listWritingAttempts } from "@/server/repositories/writing-attempts";

export const metadata: Metadata = { title: "Writing Lab" };

const RECENT_ATTEMPTS = 5;

export default async function WritingPage() {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  // Only the data load is guarded; rendering errors go to the Writing error boundary
  // (writing/error.tsx).
  const attempts = await listWritingAttempts(session.user.id, { limit: RECENT_ATTEMPTS }).catch(
    (error: unknown) => {
      console.error(
        "Writing attempts failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    },
  );
  return <WritingDashboard attempts={attempts} now={new Date()} />;
}
