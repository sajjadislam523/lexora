import { Check, CircleAlert, ExternalLink, TriangleAlert } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import type { SaveProblem, SaveStatus } from "@/writing/autosave";

import { attemptHref } from "./attempt-presentation";

type Retrying = "unavailable" | "offline" | "rate_limited";
type Stopped = Exclude<SaveProblem, Retrying>;

const WORDS: Record<Exclude<SaveStatus, Stopped>, string> = {
  new: "Saves as you write",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  saved: "Saved",
  unavailable: "Save failed. Trying again…",
  offline: "You’re offline. Not saved yet.",
  rate_limited: "Save failed. Trying again in a moment.",
};

const STOPPED: Record<Stopped, { title: string; text: string }> = {
  signed_out: {
    title: "Your session ended",
    text: "Your latest changes aren’t saved. Sign in again in a new tab, then come back here and your text will be saved.",
  },
  conflict: {
    title: "A newer version was saved somewhere else",
    text: "This attempt was changed in another tab or on another device, so saving has stopped here. Open the saved version in a new tab and copy across anything you want to keep. Reloading this page replaces your text with the saved version.",
  },
  finished: {
    title: "This attempt is finished",
    text: "It can’t be changed any more, so your latest changes aren’t saved. Copy them if you want to keep them.",
  },
  not_found: {
    title: "This attempt can’t be saved",
    text: "It may have been deleted, or you may be signed in to another account. Copy your text if you want to keep it.",
  },
  refused: {
    title: "Your text can’t be saved right now",
    text: "Something went wrong on our side. Copy your text to keep it, then reload the page.",
  },
};

const isStopped = (status: SaveStatus): status is Stopped => status in STOPPED;
const isRetrying = (status: SaveStatus): status is Retrying =>
  status === "unavailable" || status === "offline" || status === "rate_limited";

/**
 * Whether the learner's text is saved, under the editor's field (P9.6c). One line says it in words.
 * When saving has stopped, a callout says why and what to do; the text always stays in the field.
 *
 * Screen readers hear failures and that saving works again, never each save: a line that changes
 * every few seconds would make writing impossible.
 */
export function WritingAutosaveIndicator({
  status,
  saving,
  recovered,
  attemptId,
  field,
  onRetry,
}: {
  status: SaveStatus;
  /** A save is in progress, also after a problem, which `status` goes on showing. */
  saving: boolean;
  /** A save has worked again after a problem. */
  recovered: boolean;
  attemptId: string;
  /** Takes the keyboard focus from a control that goes away. */
  field: React.RefObject<HTMLElement | null>;
  onRetry: () => void;
}) {
  const stopped = isStopped(status) ? status : null;
  const retrying = isRetrying(status);
  return (
    <>
      {/* As tall as its button from the start, so nothing moves when one appears. */}
      <div className="flex min-h-control-xs flex-wrap items-center gap-x-3 gap-y-1">
        <p data-slot="save-status" className={`type-label ${toneOf(status)}`}>
          <StatusIcon status={status} />
          {isStopped(status) ? (saving ? "Saving…" : "Save failed") : WORDS[status]}
        </p>
        {retrying && status !== "rate_limited" ? (
          <Controls field={field}>
            <Button type="button" variant="outline" size="xs" onClick={onRetry}>
              Try now
            </Button>
          </Controls>
        ) : null}
      </div>
      {stopped ? (
        <Callout tone="danger" role="alert" title={STOPPED[stopped].title}>
          <p>{STOPPED[stopped].text}</p>
          {stopped === "finished" ? null : (
            // A new reason has other controls, so the old ones give up the focus.
            <Controls key={stopped} field={field} className="mt-3 flex flex-wrap gap-2">
              <StoppedActions problem={stopped} attemptId={attemptId} onRetry={onRetry} />
            </Controls>
          )}
        </Callout>
      ) : null}
      {/* Always there, so a screen reader hears the message when it appears. */}
      <p role="status" className="sr-only">
        {retrying
          ? "Your latest changes aren’t saved. Lexora keeps trying."
          : recovered && !stopped
            ? "Saving works again."
            : null}
      </p>
    </>
  );
}

function toneOf(status: SaveStatus) {
  if (isStopped(status)) return "text-danger";
  return isRetrying(status) ? "text-warning" : "text-muted-foreground";
}

function StatusIcon({ status }: { status: SaveStatus }) {
  const Icon = isStopped(status)
    ? CircleAlert
    : isRetrying(status)
      ? TriangleAlert
      : status === "saved"
        ? Check
        : null;
  return Icon ? <Icon aria-hidden className="mr-1 inline size-3.5 align-text-bottom" /> : null;
}

/**
 * Controls that go after a save is answered, perhaps while one of them has the keyboard focus:
 * reaching it with Tab leaves the field, and that saves; so does coming back from signing in. The
 * browser would then drop the focus, so the field takes it.
 */
function Controls({
  field,
  className,
  children,
}: {
  field: React.RefObject<HTMLElement | null>;
  className?: string;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // A layout effect is cleaned up just before its elements leave the page.
  useLayoutEffect(() => {
    const controls = box.current;
    const next = field.current;
    return () => {
      if (controls?.contains(document.activeElement)) next?.focus();
    };
  }, [field]);
  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}

/** The links open a new tab, because this one holds text that isn't saved. */
function StoppedActions({
  problem,
  attemptId,
  onRetry,
}: {
  problem: Exclude<Stopped, "finished">;
  attemptId: string;
  onRetry: () => void;
}) {
  return (
    <>
      {problem === "signed_out" ? (
        // Not back to this attempt, which would then be open twice.
        <NewTabLink href="/sign-in?next=/writing">Sign in</NewTabLink>
      ) : null}
      {problem === "conflict" ? (
        <NewTabLink href={attemptHref(attemptId)}>Open the saved version</NewTabLink>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </>
  );
}

export function NewTabLink({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank">
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
        <ExternalLink data-icon="inline-end" aria-hidden />
      </a>
    </Button>
  );
}
