"use client";

import { SpellCheck } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";
import { countWords } from "@/writing/word-count";

import { setSpellingHelp, useSpellingHelp } from "./spelling-help";
import { WordCountIndicator } from "./word-count-indicator";

const LIMIT = WRITING_ATTEMPT_LIMITS.draftChars;
/** How long typing must pause before a screen reader hears that the minimum was crossed. */
const PAUSE_MS = 1000;
const noSubscription = () => () => {};

/**
 * Where the learner writes (P9.5). Nothing is saved yet: that comes with P9.6b, so the editor says
 * so, and the browser warns before a reload or a closed tab loses text. It can't warn about a link
 * inside Lexora or Back, which is why the notice mentions leaving.
 */
export function WritingEditor({
  initialDraft,
  minimumWords,
}: {
  initialDraft: string;
  minimumWords: number;
}) {
  const [text, setText] = useState(initialDraft);
  const words = countWords(text);
  const spellingHelp = useSpellingHelp();
  // React puts the stored draft back when it takes over the page, which would erase anything typed
  // before then. So the field is read-only until it has.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

  const changed = text !== initialDraft;
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  // The count changes with every word, so a screen reader hears only that the minimum was reached,
  // or lost again: once, after a pause, and never on load.
  const met = words >= minimumWords;
  const [told, setTold] = useState({ met, message: "" });
  useEffect(() => {
    if (met === told.met) return;
    const message = met
      ? `You’ve reached the minimum of ${minimumWords} words.`
      : `You’re below the minimum of ${minimumWords} words again.`;
    const timer = window.setTimeout(() => setTold({ met, message }), PAUSE_MS);
    return () => window.clearTimeout(timer);
    // `text` is here so that each keystroke starts the pause again.
  }, [text, met, told, minimumWords]);

  return (
    // From xl it stays beside the prompt while the page scrolls, as tall as the window allows.
    <section
      aria-labelledby="answer-title"
      className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-16 xl:h-pane xl:min-h-min xl:self-start"
    >
      {/* On a phone the count has its own line from the start, so the field stays still when the
          text gets longer. Only at 320px can it need a second line. */}
      <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-4">
        <h2 id="answer-title" className="type-subheading text-foreground">
          <label htmlFor="answer">Your answer</label>
        </h2>
        <WordCountIndicator count={words} minimum={minimumWords} />
      </div>
      <Callout id="answer-unsaved" tone="warning" title="Your text isn’t saved">
        <p>
          Saving isn’t built yet. Reloading or leaving this page loses what you write, so copy
          anything you want to keep.
        </p>
      </Callout>
      <Textarea
        id="answer"
        value={text}
        onChange={(event) => setText(event.target.value)}
        readOnly={!hydrated}
        maxLength={LIMIT}
        spellCheck={spellingHelp}
        autoCorrect={spellingHelp ? "on" : "off"}
        // Or the browser may put the text from before a reload back without React knowing.
        autoComplete="off"
        aria-describedby="answer-unsaved"
        className="h-96 min-h-64 xl:flex-1 xl:resize-none"
      />
      {/* Always there, so a screen reader hears the message when it appears. */}
      <p role="status" className="type-label text-foreground empty:sr-only">
        {text.length >= LIMIT
          ? `You’ve reached the limit of ${LIMIT.toLocaleString("en-GB")} characters. Anything more isn’t added.`
          : null}
      </p>
      <p role="status" className="sr-only">
        {told.message}
      </p>
      <div className="space-y-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={spellingHelp}
          aria-describedby="answer-spelling"
          onClick={() => setSpellingHelp(!spellingHelp)}
          className="aria-pressed:border-ink aria-pressed:bg-ink-soft aria-pressed:text-ink-strong"
        >
          <SpellCheck data-icon="inline-start" aria-hidden />
          Spell check and autocorrect
          {/* The state in words for sighted learners; aria-pressed says it to screen readers. */}
          <span aria-hidden className={spellingHelp ? undefined : "text-muted-foreground"}>
            {spellingHelp ? "On" : "Off"}
          </span>
        </Button>
        <p id="answer-spelling" className="type-caption text-muted-foreground">
          These are your browser’s own tools, and the exam has neither. Some phone keyboards correct
          words anyway.
        </p>
      </div>
    </section>
  );
}
