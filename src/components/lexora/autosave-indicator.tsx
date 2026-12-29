import { Check, CircleAlert, TriangleAlert } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import type { SaveProblem, SaveStatus } from "@/writing/autosave";

import { Callout } from "./callout";
import { NewTabLink } from "./new-tab-link";

type Retrying = "unavailable" | "offline" | "rate_limited";
type Stopped = Exclude<SaveProblem, Retrying>;

const WORDS: Record<Exclude<SaveStatus, Stopped | "new">, string> = {
  unsaved: "Unsaved changes",
  saving: "Saving…",
  saved: "Saved",
  unavailable: "Save failed. Trying again…",
  offline: "You’re offline. Not saved yet.",
  rate_limited: "Save failed. Trying again in a moment.",
};

/** What to say when saving has stopped, in the lab's own words. */
export type StoppedTexts = Record<Stopped, { title: string; text: string }>;

const STOPPED = new Set<SaveStatus>([
  "signed_out",
  "conflict",
  "finished",
  "not_found",
  "refused",
] satisfies Stopped[]);
const isStopped = (status: SaveStatus): status is Stopped => STOPPED.has(status);
const isRetrying = (status: SaveStatus): status is Retrying =>
  status === "unavailable" || status === "offline" || status === "rate_limited";

/**
 * Whether the learner's work is saved (P9.6c), in the Writing and Reading Labs. One line says it in words.
 * When saving has stopped, a callout says why and what to do; the work always stays on the page.
 *
 * Screen readers hear failures and that saving works again, never each save: a line that changes
 * every few seconds would make writing impossible.
 */
export function AutosaveIndicator({
  status,
  saving,
  recovered,
  newText,
  stoppedTexts,
  savedHref,
  labHref,
  field,
  onRetry,
}: {
  status: SaveStatus;
  /** A save is in progress, also after a problem, which `status` goes on showing. */
  saving: boolean;
  /** A save has worked again after a problem. */
  recovered: boolean;
  /** Before the first save: "Saves as you write". */
  newText: string;
  stoppedTexts: StoppedTexts;
  /** The attempt, opened to see the version saved elsewhere. */
  savedHref: string;
  /** Where signing in again leads. */
  labHref: string;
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
          {isStopped(status)
            ? saving
              ? "Saving…"
              : "Save failed"
            : status === "new"
              ? newText
              : WORDS[status]}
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
        <Callout tone="danger" role="alert" title={stoppedTexts[stopped].title}>
          <p>{stoppedTexts[stopped].text}</p>
          {stopped === "finished" ? null : (
            // A new reason has other controls, so the old ones give up the focus.
            <Controls key={stopped} field={field} className="mt-3 flex flex-wrap gap-2">
              <StoppedActions
                problem={stopped}
                savedHref={savedHref}
                labHref={labHref}
                onRetry={onRetry}
              />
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

/** The links open a new tab, because this one holds work that isn't saved. */
function StoppedActions({
  problem,
  savedHref,
  labHref,
  onRetry,
}: {
  problem: Exclude<Stopped, "finished">;
  savedHref: string;
  labHref: string;
  onRetry: () => void;
}) {
  return (
    <>
      {problem === "signed_out" ? (
        // Not back to this attempt, which would then be open twice.
        <NewTabLink href={`/sign-in?next=${labHref}`}>Sign in</NewTabLink>
      ) : null}
      {problem === "conflict" ? (
        <NewTabLink href={savedHref}>Open the saved version</NewTabLink>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </>
  );
}
