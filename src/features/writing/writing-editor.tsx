"use client";

import { SpellCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { AttemptTimer } from "@/components/lexora/attempt-timer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveStatus } from "@/writing/autosave";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";
import { countWords } from "@/writing/word-count";

import { WritingAutosaveIndicator } from "./autosave-indicator";
import { openDraft } from "./draft-keeper";
import { FinishAttempt } from "./finish-attempt";
import { setSpellingHelp, useSpellingHelp } from "./spelling-help";
import { openAttemptTimer } from "@/lib/timer-keeper";
import { WordCountIndicator } from "./word-count-indicator";

const LIMIT = WRITING_ATTEMPT_LIMITS.draftChars;
/** How long typing must pause before a screen reader hears that the minimum was crossed. */
const PAUSE_MS = 1000;
const noSubscription = () => () => {};

/**
 * Where the learner writes (P9.5). The text saves itself (P9.6c): a keeper outside React holds and
 * saves it, so leaving the page loses nothing. The stored draft and revision are read only when the
 * editor opens. A later refresh of the page never changes the text. A timer sits above it (P9.8a),
 * at the prompt's suggested time; it never touches the text. The editor opens the attempt's timer
 * with the stored writing time, which the timer adds its runs to (P9.8b). Each save carries that
 * time (P9.8c); time alone never saves. Finishing (P10.9c) saves the text first.
 */
export function WritingEditor({
  attemptId,
  initialDraft,
  initialRevision,
  minimumWords,
  suggestedMinutes,
  initialElapsedSeconds,
}: {
  attemptId: string;
  initialDraft: string;
  initialRevision: number;
  minimumWords: number;
  suggestedMinutes: number;
  /** The writing time stored when the page was read, in seconds. */
  initialElapsedSeconds: number;
}) {
  // Opened first: each save reads the writing time from it.
  const [timer] = useState(() =>
    openAttemptTimer(attemptId, suggestedMinutes, initialElapsedSeconds),
  );
  const [keeper] = useState(() =>
    openDraft(attemptId, { draft: initialDraft, revision: initialRevision }, timer.elapsedSeconds),
  );
  const autosave = useSyncExternalStore(keeper.subscribe, keeper.read, keeper.read);
  const { text } = autosave;
  const { refresh } = useRouter();
  useEffect(() => keeper.visit(refresh), [keeper, refresh]);
  const field = useRef<HTMLTextAreaElement>(null);

  const words = countWords(text);
  const spellingHelp = useSpellingHelp();
  // React puts the stored draft back when it takes over the page, which would erase anything typed
  // before then. So the field is read-only until it has.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

  // The count changes with every word, so a screen reader hears only that the minimum was reached,
  // or lost again: once, after a pause, and never on load.
  const met = words >= minimumWords;
  const [told, setTold] = useState({ met, message: "" });
  useEffect(() => {
    if (met === told.met) return;
    const message = met
      ? `You’ve reached the minimum of ${minimumWords} words.`
      : `You’re below the minimum of ${minimumWords} words again.`;
    const wait = window.setTimeout(() => setTold({ met, message }), PAUSE_MS);
    return () => window.clearTimeout(wait);
    // `text` is here so that each keystroke starts the pause again.
  }, [text, met, told, minimumWords]);

  return (
    // From xl it stays beside the prompt while the page scrolls, as tall as the window allows.
    <section
      aria-labelledby="answer-title"
      className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-16 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:h-pane xl:min-h-min xl:self-start"
    >
      <AttemptTimer
        name="Writing timer"
        keeper={timer}
        suggestedMinutes={suggestedMinutes}
        timeUp="Time’s up. Your answer stays here and keeps saving."
      />
      {/* On a phone the count has its own line from the start, so the field stays still when the
          text gets longer. Only at 320px can it need a second line. */}
      <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-4">
        <h2 id="answer-title" className="type-subheading text-foreground">
          <label htmlFor="answer">Your answer</label>
        </h2>
        <WordCountIndicator count={words} minimum={minimumWords} />
      </div>
      <Textarea
        ref={field}
        id="answer"
        value={text}
        onChange={(event) => keeper.type(event.target.value)}
        // Clicking a link leaves the field first, so the save usually lands before the next page.
        onBlur={keeper.flush}
        readOnly={!hydrated}
        maxLength={LIMIT}
        spellCheck={spellingHelp}
        autoCorrect={spellingHelp ? "on" : "off"}
        // Or the browser may put the text from before a reload back without React knowing.
        autoComplete="off"
        className="h-96 min-h-64 xl:flex-1 xl:resize-none"
      />
      <WritingAutosaveIndicator
        status={saveStatus(autosave)}
        saving={autosave.inFlight}
        recovered={autosave.recovered}
        attemptId={attemptId}
        field={field}
        onRetry={keeper.retry}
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
      <FinishAttempt
        attemptId={attemptId}
        keeper={keeper}
        elapsedSeconds={timer.elapsedSeconds}
        words={words}
        minimumWords={minimumWords}
        ready={hydrated}
      />
    </section>
  );
}
