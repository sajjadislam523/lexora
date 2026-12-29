import type { Metadata } from "next";

import { loadPassages } from "@/features/reading/load-passages";
import { ReadingDashboard } from "@/features/reading/reading-dashboard";
import { requireSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Reading Lab" };

// No loading.tsx in (app)/reading: it would wrap every Reading page and turn their 404s into 200s.
export default async function ReadingPage() {
  await requireSession();
  return <ReadingDashboard passages={await loadPassages()} />;
}
