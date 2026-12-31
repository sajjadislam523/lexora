"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { AttemptList } from "./attempt-list";
import { Callout } from "./callout";

export type DeleteFailure = { ok: false; error: string; signedOut?: boolean };
export type DeleteResult = { ok: true } | DeleteFailure;

/**
 * Where the keyboard goes after a row is deleted: the next row, else the one before it. Null when
 * it was the only one, or isn't listed.
 */
export function rowToFocusAfterDelete(ids: readonly string[], id: string): string | null {
  const at = ids.indexOf(id);
  if (at === -1) return null;
  return ids[at + 1] ?? ids[at - 1] ?? null;
}

/**
 * A history's rows, each with a button that deletes its attempt after asking first (P9.9c), shared
 * by the Writing and Speaking Labs. The list draws its own empty state, so it appears when the last
 * row goes.
 */
export function DeletableAttempts<T extends { id: string }>({
  attempts,
  renderRow,
  hrefOf,
  deleteLabel,
  deleteWarning,
  onDelete,
  empty,
  historyHref,
}: {
  attempts: readonly T[];
  /** The row, with the delete button as its action. */
  renderRow: (attempt: T, action: React.ReactNode) => React.ReactNode;
  hrefOf: (attempt: T) => string;
  /** The delete button's name, telling attempts with one name apart. */
  deleteLabel: (attempt: T) => string;
  /** What the confirmation says goes. */
  deleteWarning: (attempt: T) => string;
  /** Deletes the attempt and says how it went. Never throws. */
  onDelete: (attempt: T) => Promise<DeleteResult>;
  empty: React.ReactNode;
  /** Where to come back to after signing in again. */
  historyHref: string;
}) {
  const router = useRouter();
  // Deleted here, before the refreshed list arrives.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  // Kept after the dialog closes, so its text stays while it fades out.
  const [asked, setAsked] = useState<T | null>(null);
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

  function ask(attempt: T) {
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
    const result = await onDelete(asked);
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
    const next = attempts.find(({ id }) => id === landed.next);
    const row = next ? list.current?.querySelector<HTMLElement>(`a[href="${hrefOf(next)}"]`) : null;
    // The next row, else the first link left: a row, or the empty state's first prompts link.
    (row ?? list.current?.querySelector<HTMLElement>("a"))?.focus();
  }

  // The page's last row was deleted, and the refresh brought other rows in place of the link that
  // had the focus: give it to the first of them.
  const count = visible.length;
  const hadNone = useRef(false);
  useEffect(() => {
    if (count > 0 && hadNone.current && document.activeElement === document.body) {
      list.current?.querySelector<HTMLElement>("a")?.focus();
    }
    hadNone.current = count === 0;
  }, [count]);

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
          empty
        ) : (
          <AttemptList>
            {visible.map((attempt) => (
              <Fragment key={attempt.id}>
                {renderRow(
                  attempt,
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={deleteLabel(attempt)}
                    aria-haspopup="dialog"
                    onClick={() => ask(attempt)}
                    className="relative z-10 text-subtle-foreground hover:text-foreground max-sm:size-11"
                  >
                    <Trash2 aria-hidden />
                  </Button>,
                )}
              </Fragment>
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
              {asked ? deleteWarning(asked) : null}
            </DialogDescription>
          </DialogHeader>
          {failure ? (
            <Callout role="alert" tone="danger" title={failure.error}>
              {failure.signedOut ? (
                <Link
                  href={`/sign-in?next=${historyHref}`}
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

/** When every row of one page is deleted but others have more, until the list is read again. */
export function PageEmptied({ historyHref }: { historyHref: string }) {
  return (
    <p className="type-body text-muted-foreground">
      You’ve deleted every attempt on this page.{" "}
      <Link
        href={historyHref}
        className="rounded-xs text-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        See the others
      </Link>
    </p>
  );
}
