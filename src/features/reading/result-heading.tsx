"use client";

import { useEffect, useRef, useState } from "react";

/** The attempt this tab has just checked, until its result is on the page. */
let expected: string | null = null;

/** Tells the result, which isn't on the page yet, to announce itself when it arrives. */
export function expectResult(attemptId: string) {
  expected = attemptId;
}

/**
 * The score, as the result's heading. Right after the learner checks the answers here, it takes the
 * focus, because the button they pressed has gone, and says so. On any later visit it is an
 * ordinary heading.
 */
export function ResultHeading({ attemptId, children }: { attemptId: string; children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (expected !== attemptId) return;
    // The dialog goes in the same update, and hands its focus back a moment later.
    const wait = window.setTimeout(() => {
      expected = null;
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "center", behavior: "instant" });
      setAnnouncement("Answers checked.");
    }, 0);
    return () => window.clearTimeout(wait);
  }, [attemptId]);

  return (
    <>
      <h2
        ref={heading}
        id="questions-title"
        tabIndex={-1}
        className="w-fit rounded-xs type-heading text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </h2>
      {/* Always there, so a screen reader hears the message when it appears. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
