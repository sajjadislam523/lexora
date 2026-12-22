import type { Metadata } from "next";

import { SpeakingDashboard } from "@/features/speaking/speaking-dashboard";
import { requireSession } from "@/server/auth/session";
import { listSpeakingAttempts } from "@/server/repositories/speaking-attempts";

export const metadata: Metadata = { title: "Speaking Lab" };

const RECENT_ATTEMPTS = 5;

export default async function SpeakingPage() {
  // The learner comes from the session, never from the request. It is checked before anything is
  // sent, so an ended session still gets a 307.
  const session = await requireSession();
  // Awaited inside the dashboard's Suspense boundary. No loading.tsx in (app)/speaking: it would
  // wrap every Speaking page and turn their 404s into 200s.
  const attempts = listSpeakingAttempts(session.user.id, { limit: RECENT_ATTEMPTS }).catch(
    (error: unknown) => {
      console.error(
        "Speaking attempts failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    },
  );
  return <SpeakingDashboard attempts={attempts} now={new Date()} />;
}
