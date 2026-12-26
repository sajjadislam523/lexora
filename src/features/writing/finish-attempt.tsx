"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Callout } from "@/components/lexora/callout";
import { NewTabLink } from "@/components/lexora/new-tab-link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { completeAttempt, type CompleteFailure } from "./complete-attempt";
import type { DraftKeeper } from "./draft-keeper";
import { expectFinished } from "./finished-notice";
import { WordCountIndicator } from "./word-count-indicator";

/**
 * Finishes the attempt after asking first (P10.9c), because a finished answer can't be changed. The
 * text is saved before anything is completed (complete-attempt.ts). A failure stays in the dialog,
 * and the attempt stays open.
 *
 * On success the page is read again, and the finished answer replaces the editor and this dialog
 * with it. Until then the dialog says "Finishing…", so nobody can type into a draft this tab has
 * already forgotten. The finished answer announces it and takes the focus (finished-notice.tsx).
 */
export function FinishAttempt({
  attemptId,
  keeper,
  elapsedSeconds,
  words,
  minimumWords,
  ready,
}: {
  attemptId: string;
  keeper: DraftKeeper;
  elapsedSeconds: () => number;
  words: number;
  minimumWords: number;
  /** False until React has taken over the page. */
  ready: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<CompleteFailure | null>(null);
  // Two clicks can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);
  const confirm = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  useEffect(() => {
    // Disabling the buttons dropped keyboard focus: to the page, or to the dialog itself, where the
    // focus trap puts it when the button's label changes. Give it back, unless the learner moved on.
    const lost = document.activeElement;
    if (failure && (lost === document.body || lost?.getAttribute("role") === "alertdialog")) {
      confirm.current?.focus();
    }
  }, [failure]);

  function onOpenChange(next: boolean) {
    // Not while it is finishing: it can't be called back, and closing would hide how it ended. The
    // save and the completion each give up after 15 seconds.
    if (busy.current) return;
    if (next) setFailure(null);
    setOpen(next);
  }

  async function finish() {
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    setPending(true);
    const result = await completeAttempt(attemptId, keeper, elapsedSeconds);
    // The learner has gone to another page, where a refresh could interrupt something.
    if (!mounted.current) return;
    if (!result.ok) {
      busy.current = false;
      setPending(false);
      setFailure(result);
      return;
    }
    expectFinished(attemptId);
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        disabled={!ready}
        aria-haspopup="dialog"
        onClick={() => onOpenChange(true)}
        className="self-start"
      >
        Finish attempt
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          role="alertdialog"
          showCloseButton={false}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="type-heading text-foreground">Finish this attempt?</DialogTitle>
            <DialogDescription className="type-body text-muted-foreground">
              You can’t change your answer afterwards. You can still read it, assess it, compare it
              with a model answer, and delete it from your attempt history.
            </DialogDescription>
          </DialogHeader>
          <WordCountIndicator count={words} minimum={minimumWords} />
          {failure ? (
            <Callout role="alert" tone="danger" title="Not finished">
              <p>{failure.error}</p>
              {failure.signedOut ? (
                <div className="mt-3">
                  {/* A new tab, so text not yet saved in the editor stays. */}
                  <NewTabLink href="/sign-in?next=/writing">Sign in</NewTabLink>
                </div>
              ) : null}
            </Callout>
          ) : null}
          <p role="status" className="sr-only">
            {pending ? "Finishing the attempt" : ""}
          </p>
          {/* Keep writing first, so it has the focus when the dialog opens. */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Keep writing
            </Button>
            <Button
              ref={confirm}
              type="button"
              disabled={pending}
              aria-busy={pending}
              onClick={finish}
            >
              {pending ? (
                <>
                  <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
                  Finishing…
                </>
              ) : (
                "Finish attempt"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
