"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import type { Occurrence } from "@/writing/analysis/linkers";
import type { WritingAnalysis } from "@/writing/analysis/results";
import { countWords } from "@/writing/word-count";

import { AnalysisResults, foundText } from "./analysis-results";
import { analyzeDraft, type AnalyzeFailure } from "./analyze-draft";
import { NewTabLink } from "./autosave-indicator";
import { keptDraft } from "./draft-keeper";
import {
  FINISHED_ANSWER_ID,
  fieldText,
  isOutOfDate,
  scrollFieldTo,
  selectInField,
  selectInParagraph,
} from "./show-place";

const NOTHING_WRITTEN = "There’s nothing to check yet. Write something first.";

/**
 * Checks the answer for common mistakes (Phase 21), linking words and repeated vocabulary (P10.5a), only when the learner asks,
 * never while they type. It reads the text this tab holds, saved or not, and never changes it.
 *
 * Each place found can be selected in the answer, until the answer changes: the places would then
 * point at other words, so the panel says so and offers another check (P10.5b). A dismissed finding
 * stays away until the learner leaves the page, finishes the attempt or asks for it back.
 */
export function AnalysisPanel({
  attemptId,
  finishedText,
  headingId = "analysis-title",
}: {
  attemptId: string;
  /** The stored text of an attempt that can't be edited; null while it can be. */
  finishedText: string | null;
  /** Unique on the page. */
  headingId?: string;
}) {
  const [checked, setChecked] = useState<{ text: string; analysis: WritingAnalysis } | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<AnalyzeFailure | null>(null);
  const [message, setMessage] = useState("");
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  // Two presses can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const subscribe = useCallback(
    (listener: () => void) => keptDraft(attemptId)?.subscribe(listener) ?? (() => {}),
    [attemptId],
  );
  const readText = () => fieldText(finishedText ?? keptDraft(attemptId)?.read().text ?? "");
  const current = useSyncExternalStore(subscribe, readText, () => null);
  const outOfDate = checked !== null && isOutOfDate(checked.text, current);

  function show(place: Occurrence) {
    const field = document.getElementById(finishedText === null ? "answer" : FINISHED_ANSWER_ID);
    if (field instanceof HTMLTextAreaElement) {
      if (selectInField(field, place)) scrollFieldTo(field, place.start);
    } else {
      selectInParagraph(field, place);
    }
  }

  async function check() {
    if (busy.current) return;
    setFailure(null);
    setMessage("");
    const text = readText();
    if (countWords(text) === 0) {
      setChecked(null);
      setMessage(NOTHING_WRITTEN);
      return;
    }
    busy.current = true;
    setPending(true);
    const result = await analyzeDraft(text);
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
      <h2 id={headingId} className="type-subheading text-foreground">
        Check your writing
      </h2>
      <p className="type-caption text-muted-foreground">
        Finds common mistakes that Lexora knows, linking words and the words you repeat. It isn’t a
        full grammar check, it gives no score, and it never changes your answer.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => void check()}
          aria-disabled={pending || undefined}
        >
          {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
          {pending ? "Checking…" : checked ? "Check again" : "Check my writing"}
        </Button>
        {/* Always there, so a screen reader hears the message when it appears. */}
        <p role="status" className="type-label text-foreground empty:sr-only">
          {outOfDate ? null : message}
        </p>
        {/* Not announced: it comes while the learner is typing. */}
        {outOfDate ? (
          <p className="type-label text-foreground">
            Your answer has changed since this check. Check again to see where things are now.
          </p>
        ) : null}
      </div>
      {failure ? (
        <Callout tone="danger" title="Not checked" role="alert">
          <p>{failure.error}</p>
          {failure.signedOut ? (
            <div className="mt-3">
              {/* A new tab, so text not yet saved in the editor stays. */}
              <NewTabLink href="/sign-in?next=/writing">Sign in</NewTabLink>
            </div>
          ) : null}
        </Callout>
      ) : null}
      {checked ? (
        <AnalysisResults
          text={checked.text}
          analysis={checked.analysis}
          dismissed={dismissed}
          onShow={outOfDate ? undefined : show}
          showLabel={finishedText === null ? "Show in draft" : "Show in answer"}
          onDismiss={(keys) => setDismissed((earlier) => new Set([...earlier, ...keys]))}
          onRestore={() => setDismissed(new Set())}
        />
      ) : null}
    </section>
  );
}
