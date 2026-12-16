"use client";

import { SpellCheck } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";

import { setSpellingHelp, useSpellingHelp } from "./spelling-help";

const LIMIT = WRITING_ATTEMPT_LIMITS.draftChars;
const noSubscription = () => () => {};

/**
 * Where the learner writes (P9.5). Nothing is saved yet: that comes with P9.6b, so the editor says
 * so, and the browser warns before a reload or a closed tab loses text. It can't warn about a link
 * inside Lexora or Back, which is why the notice mentions leaving.
 */
export function WritingEditor({ initialDraft }: { initialDraft: string }) {
  const [text, setText] = useState(initialDraft);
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

  return (
    // From xl it stays beside the prompt while the page scrolls, as tall as the window allows.
    <section
      aria-labelledby="answer-title"
      className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-16 xl:h-pane xl:min-h-min xl:self-start"
    >
      <h2 id="answer-title" className="type-subheading text-foreground">
        <label htmlFor="answer">Your answer</label>
      </h2>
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
