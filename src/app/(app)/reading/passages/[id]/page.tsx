import type { Metadata } from "next";

import { loadOpenAttempt } from "@/features/reading/load-attempts";
import { loadPassage } from "@/features/reading/load-passages";
import { ReadingPassageUnavailable, ReadingPassageView } from "@/features/reading/passage-view";
import { requireSession } from "@/server/auth/session";

type Props = PageProps<"/reading/passages/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireSession();
  const { id } = await props.params;
  return { title: (await loadPassage(id))?.title ?? "Reading passage" };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
// Its 404 renders reading/not-found.tsx, inside the shell.
export default async function ReadingPassagePage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const passage = await loadPassage(id);
  if (!passage) return <ReadingPassageUnavailable id={id} />;
  return (
    <ReadingPassageView
      passage={passage}
      open={await loadOpenAttempt(session.user.id, passage.id)}
      now={new Date()}
    />
  );
}
