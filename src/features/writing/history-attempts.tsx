"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AttemptList } from "@/components/lexora/attempt-list";
import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  LatestWritingAssessment,
  WritingAttemptSummary,
} from "@/server/repositories/writing-attempts";

import { WritingAttemptRow, NoAttempts } from "./attempt-list";
import {
  attemptHref,
  deleteAttemptLabel,
  deleteAttemptWarning,
  HISTORY_HREF,
  historyAttemptDetails,
  rowToFocusAfterDelete,
} from "./attempt-presentation";
import { deleteAttempt, type DeleteFailure } from "./delete-attempt";

/**
 * The history's rows, each with a button that deletes its attempt after asking first (P9.9c). The
 * list draws its own empty state, so it appears when the last row goes.
 *
 * Leaving while a delete is on its way (Back, or the command palette) skips the refresh, which must
 * never run while an editor may be open: the Writing Lab may list the attempt until it is read
 * again, and its own page opened before the answer ignores typing once it lands (an accepted gap).
 */
export function HistoryAttempts({
  attempts,
  estimates = {},
  now,
}: {
  attempts: WritingAttemptSummary[];
  /** The latest self-assessment of each attempt that has one, by attempt ID (P10.7c). */
  estimates?: Record<string, LatestWritingAssessment>;
  now: Date;
}) {
  const router = useRouter();
  // Deleted here, before the refreshed list arrives.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  // Kept after the dialog closes, so its text stays while it fades out.
  const [asked, setAsked] = useState<WritingAttemptSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<DeleteFailure | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Two clicks can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);
  const confirm = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** Set when a delete has worked: the row to focus once the dialog has gone. */
  const landing = useRef<{ next: string | null } | null>(null);

  const visible = attempts.filter((attempt) => !hidden.has(attempt.id));

  function ask(attempt: WritingAttemptSummary) {
    busy.current = false;
    setPending(false);
    setFailure(null);
    // Emptied, so that the next "Attempt deleted." is a change a screen reader reads.
    setAnnouncement("");
    setAsked(attempt);
    setOpen(true);
  }

  function onOpenChange(next: boolean) {
    // Escape and Cancel close it, but not while the request is on its way: it can't be called back,
    // and closing would hide how it ended. The request gives up after 15 seconds.
    if (!next && !busy.current) setOpen(false);
  }

  async function remove() {
    if (!asked || busy.current) return;
    const { id } = asked;
    busy.current = true;
    setFailure(null);
    setPending(true);
    const next = rowToFocusAfterDelete(
      visible.map((attempt) => attempt.id),
      id,
    );
    const result = await deleteAttempt(id);
    // The learner has left: the tab has already forgotten the attempt, and refreshing now could
    // reload a page with an editor.
    if (!mounted.current) return;
    if (!result.ok) {
      busy.current = false;
      setPending(false);
      setFailure(result);
      return;
    }
    // Busy until the next dialog opens: the fading dialog keeps saying "Deleting…" and can't send
    // again.
    landing.current = { next };
    setHidden((ids) => new Set(ids).add(id));
    setOpen(false);
    // Reads the history again, and drops the pages Back would show with the attempt still on them.
    router.refresh();
  }

  function onCloseAutoFocus(event: Event) {
    const landed = landing.current;
    landing.current = null;
    // Cancelled: the focus goes back to the delete button.
    if (!landed) return;
    event.preventDefault();
    // Only now: while the dialog is open, the rest of the page is hidden from screen readers, so a
    // status line changed then may never be read.
    setAnnouncement("Attempt deleted.");
    const row = landed.next
      ? list.current?.querySelector<HTMLElement>(`a[href="${attemptHref(landed.next)}"]`)
      : null;
    // The next row, else the first link left: a row, or the empty state's first prompts link.
    (row ?? list.current?.querySelector<HTMLElement>("a"))?.focus();
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // Disabling the buttons dropped keyboard focus: to the page, or to the dialog itself, where the
    // focus trap puts it when the button's label changes. Give it back, unless the learner moved on.
    const lost = document.activeElement;
    if (failure && (lost === document.body || lost?.getAttribute("role") === "alertdialog")) {
      confirm.current?.focus();
    }
  }, [failure]);

  return (
    <>
      <div ref={list}>
        {visible.length === 0 ? (
          <NoAttempts />
        ) : (
          <AttemptList>
            {visible.map((attempt) => (
              <WritingAttemptRow
                key={attempt.id}
                attempt={attempt}
                details={historyAttemptDetails(attempt, now, estimates[attempt.id])}
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={deleteAttemptLabel(attempt, now)}
                    aria-haspopup="dialog"
                    onClick={() => ask(attempt)}
                    className="relative z-10 text-subtle-foreground hover:text-foreground max-sm:size-11"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                }
              />
            ))}
          </AttemptList>
        )}
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {/* Outside the list, so deleting the last row doesn't take it away while it fades out. */}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          role="alertdialog"
          showCloseButton={false}
          onInteractOutside={(event) => event.preventDefault()}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <DialogHeader>
            <DialogTitle className="type-heading text-foreground">Delete this attempt?</DialogTitle>
            <DialogDescription className="type-body text-muted-foreground">
              {asked ? deleteAttemptWarning(asked, now) : null}
            </DialogDescription>
          </DialogHeader>
          {failure ? (
            <Callout role="alert" tone="danger" title={failure.error}>
              {failure.signedOut ? (
                <Link
                  href={`/sign-in?next=${HISTORY_HREF}`}
                  className="rounded-xs type-label text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Sign in
                </Link>
              ) : null}
            </Callout>
          ) : null}
          <p role="status" className="sr-only">
            {pending ? "Deleting the attempt" : ""}
          </p>
          {/* Cancel first, so it has the focus when the dialog opens. */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              ref={confirm}
              type="button"
              variant="destructive"
              disabled={pending}
              aria-busy={pending}
              onClick={remove}
            >
              {pending ? (
                <>
                  <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
                  Deleting…
                </>
              ) : (
                "Delete attempt"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
