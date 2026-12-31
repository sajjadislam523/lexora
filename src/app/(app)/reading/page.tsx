import type { Metadata } from "next";

import { loadRecentAttempts } from "@/features/reading/load-attempts";
import { loadPassages } from "@/features/reading/load-passages";
import { loadTests } from "@/features/reading/load-sittings";
import { ReadingDashboard } from "@/features/reading/reading-dashboard";
import { requireSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Reading Lab" };

// No loading.tsx in (app)/reading: it would wrap every Reading page and turn their 404s into 200s.
export default async function ReadingPage() {
  // The learner comes from the session, never from the request. It is checked before anything is
  // sent, so an ended session still gets a 307.
  const session = await requireSession();
  // Awaited inside the dashboard's Suspense boundary.
  const attempts = loadRecentAttempts(session.user.id);
  const [passages, tests] = await Promise.all([loadPassages(), loadTests()]);
  return (
    <ReadingDashboard passages={passages} tests={tests} attempts={attempts} now={new Date()} />
  );
}
