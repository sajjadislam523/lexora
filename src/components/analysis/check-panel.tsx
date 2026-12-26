"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Callout } from "@/components/lexora/callout";
import { NewTabLink } from "@/components/lexora/new-tab-link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Occurrence } from "@/writing/analysis/linkers";
import type { WritingAnalysis } from "@/writing/analysis/results";
import { countWords } from "@/writing/word-count";

import { AnalysisResults, foundText } from "./analysis-results";
import { analyzeText, type AnalyzeFailure, type CheckedText } from "./analyze-text";
import { isOutOfDate } from "./show-place";

/** What the panel says, for each kind of text. */
const COPY: Record<
  CheckedText,
  { title: string; button: string; nothing: string; changed: string; signIn: string }
> = {
  writing: {
    title: "Check your writing",
    button: "Check my writing",
    nothing: "There’s nothing to check yet. Write something first.",
    changed: "Your answer has changed since this check. Check again to see where things are now.",
    signIn: "/sign-in?next=/writing",
  },
  transcript: {
    title: "Check your transcript",
    button: "Check my transcript",
    nothing: "There’s nothing to check yet. Transcribe or type what you said first.",
    changed:
      "Your transcript has changed since this check. Check again to see where things are now.",
    signIn: "/sign-in?next=/speaking",
  },
};

/**
 * Checks an answer for common mistakes (Phase 21), linking words and repeated vocabulary (P10.5a),
 * only when the learner asks, never while they type. It is shared by the Writing Lab and the
 * Speaking Lab's transcripts (Phase 22), and never changes the text.
 *
 * Each place found can be selected in the answer, until the answer changes: the places would then
 * point at other words, so the panel says so and offers another check (P10.5b). A dismissed finding
 * stays away until the learner leaves the page, finishes the attempt or asks for it back.
 */
export function CheckPanel({
  what,
  headingId,
  readText,
  current,
  notNow,
  onShow,
  showLabel,
  children,
}: {
  what: CheckedText;
  /** Unique on the page. */
  headingId: string;
  /** The text as it is when the learner presses the button, with a field's line breaks. */
  readText: () => string;
  /** The text as it is now. Null: not known yet. */
  current: string | null;
  /** Why the text can't be checked at this moment, or null. Read when the button is pressed. */
  notNow?: () => string | null;
  /** Selects a place in the answer. Left out while nothing in it can be selected. */
  onShow?: (place: Occurrence) => void;
  showLabel: string;
  /** What the check does and doesn't do. */
  children: ReactNode;
}) {
  const [checked, setChecked] = useState<{ text: string; analysis: WritingAnalysis } | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<AnalyzeFailure | null>(null);
  const [message, setMessage] = useState("");
  /** Kept apart from the message, which goes when the text changes. */
  const [refusal, setRefusal] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  // Two presses can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const copy = COPY[what];
  const outOfDate = checked !== null && isOutOfDate(checked.text, current);

  async function check() {
    if (busy.current) return;
    setFailure(null);
    setMessage("");
    const reason = notNow?.() ?? null;
    setRefusal(reason);
    if (reason) return;
    const text = readText();
    if (countWords(text) === 0) {
      setChecked(null);
      setMessage(copy.nothing);
      return;
    }
    busy.current = true;
    setPending(true);
    const result = await analyzeText(text, what);
    busy.current = false;
    if (!mounted.current) return;
    setPending(false);
    if (!result.ok) {
      setFailure(result);
      return;
    }
    setChecked({ text, analysis: result.analysis });
    setMessage(foundText(result.analysis));
  }

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <h2
        id={headingId}
        // As large as the headings around it, which differ between the two pages.
        className={cn(
          what === "transcript" ? "type-heading" : "type-subheading",
          "text-foreground",
        )}
      >
        {copy.title}
      </h2>
      <p className="type-caption text-muted-foreground">{children}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => void check()}
          aria-disabled={pending || undefined}
        >
          {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
          {pending ? "Checking…" : checked ? "Check again" : copy.button}
        </Button>
        {/* Always there, so a screen reader hears the message when it appears. */}
        <p role="status" className="type-label text-foreground empty:sr-only">
          {refusal ?? (outOfDate ? null : message)}
        </p>
        {/* Not announced: it comes while the learner is typing. */}
        {outOfDate ? <p className="type-label text-foreground">{copy.changed}</p> : null}
      </div>
      {failure ? (
        <Callout tone="danger" title="Not checked" role="alert">
          <p>{failure.error}</p>
          {failure.signedOut ? (
            <div className="mt-3">
              {/* A new tab, so text not yet saved on this page stays. */}
              <NewTabLink href={copy.signIn}>Sign in</NewTabLink>
            </div>
          ) : null}
        </Callout>
      ) : null}
      {checked ? (
        <AnalysisResults
          text={checked.text}
          analysis={checked.analysis}
          dismissed={dismissed}
          onShow={outOfDate ? undefined : onShow}
          showLabel={showLabel}
          onDismiss={(keys) => setDismissed((earlier) => new Set([...earlier, ...keys]))}
          onRestore={() => setDismissed(new Set())}
        />
      ) : null}
    </section>
  );
}
