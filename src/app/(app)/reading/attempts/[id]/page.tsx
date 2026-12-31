import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReadingAttemptUnavailable, ReadingAttemptView } from "@/features/reading/attempt-view";
import { sittingHref } from "@/features/reading/attempt-presentation";
import { loadAttempt } from "@/features/reading/load-attempts";
import { loadSitting } from "@/features/reading/load-sittings";
import { firstOfEach } from "@/reading/sitting";
import { requireSession } from "@/server/auth/session";
import { showDrafts, visibleContentStatuses } from "@/server/content/draft-preview";
import { readPassageLanguage } from "@/server/reading/passage-language";

type Props = PageProps<"/reading/attempts/[id]">;

/** Next runs this beside the layout and the page, so it checks the session itself. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const session = await requireSession();
  const { id } = await props.params;
  const found = await loadAttempt(session.user.id, id);
  // "Your attempt" tells this tab from the passage's own.
  return { title: found ? `Your attempt: ${found.passage.title}` : "Reading attempt" };
}

// No loading.tsx or Suspense above this page: it would turn a 404 into a 200 (ARCHITECTURE.md §11).
// Its 404 renders reading/not-found.tsx, inside the shell.
export default async function ReadingAttemptPage(props: Props) {
  // The learner comes from the session, never from the request.
  const session = await requireSession();
  const { id } = await props.params;
  const found = await loadAttempt(session.user.id, id);
  if (!found) return <ReadingAttemptUnavailable id={id} />;
  const { sittingId, ...rest } = found;
  // Part of a full practice: worked on only in the sitting, and shown here once that is handed in.
  if (sittingId && !found.result) redirect(sittingHref(sittingId));
  const sitting = sittingId ? await loadSitting(session.user.id, sittingId) : null;
  if (sittingId && !sitting) return <ReadingAttemptUnavailable id={id} />;
  const index = sitting?.parts.findIndex(({ attempt }) => attempt.id === found.attempt.id) ?? 0;
  // Only a checked attempt has any: before checking, the list never leaves the database.
  const expressions = await readPassageLanguage(
    found.passage.paragraphs,
    found.result?.expressions ?? [],
  );
  return (
    <ReadingAttemptView
      {...rest}
      sitting={
        sitting && {
          id: sitting.id,
          position: index + 1,
          firstNumber: firstOfEach(sitting.parts.map(({ passage }) => passage))[index]!,
        }
      }
      expressions={expressions}
      canStartAgain={
        !sitting && visibleContentStatuses(showDrafts()).includes(found.passage.status)
      }
      now={new Date()}
    />
  );
}
