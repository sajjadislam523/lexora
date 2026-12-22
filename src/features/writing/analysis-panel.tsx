"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import type { WritingAnalysis } from "@/writing/analysis/results";
import { countWords } from "@/writing/word-count";

import { AnalysisResults, foundText } from "./analysis-results";
import { analyzeDraft, type AnalyzeFailure } from "./analyze-draft";
import { NewTabLink } from "./autosave-indicator";
import { keptDraft } from "./draft-keeper";

const NOTHING_WRITTEN = "There’s nothing to check yet. Write something first.";

/**
 * Checks the answer for linking words and repeated vocabulary (P10.5a), only when the learner asks,
 * never while they type. It reads the text this tab holds, saved or not, and never changes it.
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
  // Two presses can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  async function check() {
    if (busy.current) return;
    setFailure(null);
    setMessage("");
    // Line breaks as a text field gives them, so that the places found fit the field.
    const text = (finishedText ?? keptDraft(attemptId)?.read().text ?? "").replace(/\r\n?/g, "\n");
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
        Finds the linking words and the words you repeat, and suggests others from Lexora. It
        doesn’t check grammar or give a score, and it never changes your answer.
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
          {message}
        </p>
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
      {checked ? <AnalysisResults text={checked.text} analysis={checked.analysis} /> : null}
    </section>
  );
}
