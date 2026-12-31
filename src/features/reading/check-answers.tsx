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

import type { CheckFailure, CheckResult } from "./attempt-requests";
import { expectResult } from "./result-heading";

/**
 * Checks the answers after asking first (P31.4), because they can't be changed afterwards, and says
 * which questions are empty. The answers are saved before anything is marked. A failure stays in
 * the dialog, and the attempt stays open.
 *
 * On success the page is read again, and the result replaces the questions and this dialog with
 * them. Until then the dialog says "Checking…". The result announces itself and takes the focus
 * (result-heading.tsx). A full practice hands its three passages in with it (P35.3).
 */
export function CheckAnswers({
  resultId,
  onCheck,
  label,
  title,
  children,
  ready,
}: {
  /** What the result belongs to: the attempt or the sitting. */
  resultId: string;
  /** Saves the answers and has them marked. Never throws. */
  onCheck: () => Promise<CheckResult>;
  /** The button that opens the dialog, and the one in it that goes ahead. */
  label: string;
  title: string;
  /** What is empty, and what happens afterwards. */
  children: React.ReactNode;
  /** False until React has taken over the page. */
  ready: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<CheckFailure | null>(null);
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
    // Not while it is checking: it can't be called back, and closing would hide how it ended.
    if (busy.current) return;
    if (next) setFailure(null);
    setOpen(next);
  }

  async function check() {
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    setPending(true);
    const result = await onCheck();
    // The learner has gone to another page, where a refresh could interrupt something.
    if (!mounted.current) return;
    if (!result.ok) {
      busy.current = false;
      setPending(false);
      setFailure(result);
      return;
    }
    expectResult(resultId);
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        size="lg"
        disabled={!ready}
        aria-haspopup="dialog"
        onClick={() => onOpenChange(true)}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          role="alertdialog"
          showCloseButton={false}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="type-heading text-foreground">{title}</DialogTitle>
            <DialogDescription className="type-body text-muted-foreground">
              {children}
            </DialogDescription>
          </DialogHeader>
          {failure ? (
            <Callout role="alert" tone="danger" title="Not checked">
              <p>{failure.error}</p>
              {failure.signedOut ? (
                <div className="mt-3">
                  {/* A new tab, so answers not yet saved stay. */}
                  <NewTabLink href="/sign-in?next=/reading">Sign in</NewTabLink>
                </div>
              ) : null}
            </Callout>
          ) : null}
          <p role="status" className="sr-only">
            {pending ? "Checking your answers" : ""}
          </p>
          {/* Keep working first, so it has the focus when the dialog opens. */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Keep working
            </Button>
            <Button
              ref={confirm}
              type="button"
              disabled={pending}
              aria-busy={pending}
              onClick={check}
            >
              {pending ? (
                <>
                  <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
                  Checking…
                </>
              ) : (
                label
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
