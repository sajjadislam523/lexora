import type { Metadata } from "next";

import { loadSitting } from "@/features/reading/load-sittings";
import { ReadingSittingUnavailable, ReadingSittingView } from "@/features/reading/sitting-view";
import { requireSession } from "@/server/auth/session";

type Props = PageProps<"/reading/sittings/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const session = await requireSession();
  const { id } = await props.params;
  const sitting = await loadSitting(session.user.id, id);
  // "Your practice" tells this tab from the test's own page.
  return { title: sitting ? `Your practice: ${sitting.title}` : "Full reading practice" };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
export default async function ReadingSittingPage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const sitting = await loadSitting(session.user.id, id);
  if (!sitting) return <ReadingSittingUnavailable id={id} />;
  return <ReadingSittingView sitting={sitting} now={new Date()} />;
}
