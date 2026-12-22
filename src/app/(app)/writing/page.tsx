import type { Metadata } from "next";

import { WritingDashboard } from "@/features/writing/writing-dashboard";
import { requireSession } from "@/server/auth/session";
import { listWritingAttempts } from "@/server/repositories/writing-attempts";

export const metadata: Metadata = { title: "Writing Lab" };

const RECENT_ATTEMPTS = 5;

export default async function WritingPage() {
  // The learner comes from the session, never from the request. It is checked before anything is
  // sent, so an ended session still gets a 307.
  const session = await requireSession();
  // The read starts here and is awaited inside the dashboard's Suspense boundary, so the header and
  // the tasks go out at once (P9.10b). No loading.tsx in (app)/writing: it would wrap every Writing
  // page and turn their 404s into 200s. Only the data load is guarded; rendering errors go to the
  // Writing error boundary (writing/error.tsx).
  const attempts = listWritingAttempts(session.user.id, { limit: RECENT_ATTEMPTS }).catch(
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
