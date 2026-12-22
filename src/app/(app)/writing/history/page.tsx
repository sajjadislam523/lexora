import type { Metadata } from "next";

import { WritingHistory } from "@/features/writing/writing-history";
import { requireSession } from "@/server/auth/session";
import { listWritingAttempts } from "@/server/repositories/writing-attempts";

export const metadata: Metadata = { title: "Writing attempt history" };

export default async function WritingHistoryPage() {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  // Every attempt: pagination comes with P13.6. Only the data load is guarded; rendering errors go
  // to the Writing error boundary (writing/error.tsx).
  const attempts = await listWritingAttempts(session.user.id).catch((error: unknown) => {
    console.error("Writing attempts failed to load", error instanceof Error ? error.name : "error");
    return null;
  });
  return <WritingHistory attempts={attempts} now={new Date()} />;
}
