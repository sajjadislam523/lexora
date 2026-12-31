import type { Metadata } from "next";

import { loadOpenSitting, loadTest } from "@/features/reading/load-sittings";
import { ReadingTestUnavailable, ReadingTestView } from "@/features/reading/test-view";
import { requireSession } from "@/server/auth/session";

type Props = PageProps<"/reading/tests/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireSession();
  const { id } = await props.params;
  return { title: (await loadTest(id))?.title ?? "Full reading practice" };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
export default async function ReadingTestPage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const test = await loadTest(id);
  if (!test) return <ReadingTestUnavailable id={id} />;
  return <ReadingTestView test={test} open={await loadOpenSitting(session.user.id, test.id)} />;
}
