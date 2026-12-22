"use client";

import { useEffect, useRef, useState } from "react";

/** The attempt this tab has just finished, until its finished answer is on the page. */
let expected: string | null = null;

/** Tells the finished answer, which isn't on the page yet, to announce itself when it arrives. */
export function expectFinished(attemptId: string) {
  expected = attemptId;
}

/**
 * The finished answer's heading (P10.9c). Right after the learner finishes the attempt here, it
 * takes the focus, because the button they pressed has gone, and says so. On any later visit it is
 * an ordinary heading.
 */
export function FinishedAnswerHeading({ attemptId }: { attemptId: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (expected !== attemptId) return;
    // The dialog goes in the same update, and hands its focus back a moment later. After that, the
    // rest of the page is there for screen readers again.
    const wait = window.setTimeout(() => {
      expected = null;
      heading.current?.focus();
      setAnnouncement("Attempt finished.");
    }, 0);
    return () => window.clearTimeout(wait);
  }, [attemptId]);

  return (
    <>
      <h2
        ref={heading}
        tabIndex={-1}
        className="w-fit rounded-xs type-subheading text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Your answer
      </h2>
      {/* Always there, so a screen reader hears the message when it appears. */}
      <p role="status" className="type-label text-foreground empty:sr-only">
        {announcement}
      </p>
    </>
  );
}
