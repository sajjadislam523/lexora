"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

import type { ParagraphId } from "@/reading/schema/vocabulary";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type View = "passage" | "questions";

/** A place in the passage: a question's evidence or a useful expression (Phase 32), highlighted; or
 * a whole paragraph to read (P34.3), before checking too. */
export type Evidence = ({ text: string } | { paragraph: ParagraphId }) & {
  /** Said before the highlighted words: "Question 2". */
  label: string;
  /** What they belong to, for the way back: "question 2". */
  name: string;
  /** The control that highlighted them, where the way back leads. */
  buttonId: string;
};

type Workspace = {
  /** What is highlighted in the passage. */
  evidence: Evidence | null;
  /** Highlights it, and takes the learner there. */
  showEvidence: (evidence: Evidence) => void;
  /** Goes back to the control that highlighted it. */
  goBack: () => void;
};
const WorkspaceContext = createContext<Workspace>({
  evidence: null,
  showEvidence: () => {},
  goBack: () => {},
});
export const useWorkspace = () => useContext(WorkspaceContext);

/** The highlighted words. */
export const EVIDENCE_ID = "evidence";
/** A paragraph with a letter. */
export const paragraphId = (letter: ParagraphId) => `paragraph-${letter}`;

/** From `xl` both panes are on screen, each as tall as the window allows, with its own scrolling. It is
 * positioned, or the text only a screen reader hears would make the page itself longer. */
const PANE =
  "relative min-w-0 rounded-lg border border-border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring max-xl:data-[state=inactive]:hidden sm:p-6 xl:overflow-y-auto xl:overscroll-contain";

/**
 * The passage beside the questions (P31.3). Below `xl` one is shown at a time, with a switch that
 * stays in reach under the top bar. Each keeps its place: the page scrolls back to where that view
 * was left. A view opened for the first time starts at its top.
 *
 * An unchecked attempt's timer (P33.4) stands beside the switch, and above both panes from `xl`,
 * where it stays in view too. On the narrowest phones it takes a second line.
 *
 * After checking (P31.4), a question's evidence, or a useful expression, is highlighted in the
 * passage: the learner is taken to it, on a phone too, and back. A question about a paragraph leads
 * to it in the same way (P34.3), before checking too.
 */
export function AttemptWorkspace({
  passage,
  questions,
  timer,
  parts,
  initialView,
}: {
  passage: React.ReactNode;
  questions: React.ReactNode;
  /** Null once the attempt is checked. */
  timer: React.ReactNode;
  /** A full practice's passages and clock (P35.3), on a line of their own on a phone. */
  parts?: React.ReactNode;
  /** The view a phone opens with. Read once. */
  initialView: View;
}) {
  const [{ view, evidence, turn }, setState] = useState<{
    view: View;
    evidence: Evidence | null;
    /** Counts the moves, so asking for the same evidence again goes there again. */
    turn: number;
  }>({ view: initialView, evidence: null, turn: 0 });
  const frame = useRef<HTMLDivElement>(null);
  const places = useRef<Partial<Record<View, number>>>({});
  /** The ID of what to focus once the view is on the page. Without one, its kept place returns. */
  const target = useRef<string | null>(null);
  const moved = useRef(0);

  function show(next: View, to: string | null, nextEvidence = evidence) {
    if (next !== view) places.current[view] = window.scrollY;
    target.current = to;
    setState({ view: next, evidence: nextEvidence, turn: turn + 1 });
  }

  useLayoutEffect(() => {
    if (moved.current === turn) return;
    moved.current = turn;
    const element = target.current ? document.getElementById(target.current) : null;
    if (element) {
      element.focus({ preventScroll: true });
      // A paragraph can be taller than the window, so it is read from its top.
      const block = evidence && view === "passage" && "paragraph" in evidence ? "start" : "center";
      element.scrollIntoView({ block, behavior: "instant" });
      return;
    }
    const top = frame.current!.getBoundingClientRect().top + window.scrollY - topBarHeight();
    window.scrollTo({
      top: places.current[view] ?? Math.min(window.scrollY, top),
      behavior: "instant",
    });
  }, [turn, view, evidence]);

  const hasBar = Boolean(timer ?? parts);
  const pane = `${PANE} ${hasBar ? "xl:h-pane-below-bar" : "xl:h-pane"}`;
  /** Beside the timer at 360px, in every phase of it. */
  const trigger = timer ? "max-sm:group-data-[variant=default]/tabs-list:px-1" : undefined;
  const workspace: Workspace = {
    evidence,
    showEvidence: (next) =>
      show("passage", "paragraph" in next ? paragraphId(next.paragraph) : EVIDENCE_ID, next),
    goBack: () => {
      if (evidence) show("questions", evidence.buttonId);
    },
  };

  return (
    <WorkspaceContext value={workspace}>
      <Tabs
        ref={frame}
        value={view}
        onValueChange={(next) => next !== view && show(next as View, null)}
        className="gap-0"
      >
        <div
          className={`sticky top-12 z-10 -mx-4 flex flex-wrap items-center gap-x-1 gap-y-1 bg-background px-4 py-2 sm:-mx-6 sm:gap-x-4 sm:px-6 ${hasBar ? "" : "xl:hidden"}`}
        >
          {parts ? <div className="w-full">{parts}</div> : null}
          <TabsList
            aria-label="Passage or questions"
            className="w-auto min-w-fit flex-1 max-sm:h-11 xl:hidden"
          >
            <TabsTrigger value="passage" className={trigger}>
              Passage
            </TabsTrigger>
            <TabsTrigger value="questions" className={trigger}>
              Questions
            </TabsTrigger>
          </TabsList>
          {timer}
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <TabsContent forceMount value="passage" className={pane}>
            {passage}
          </TabsContent>
          <TabsContent forceMount value="questions" className={pane}>
            {questions}
          </TabsContent>
        </div>
      </Tabs>
    </WorkspaceContext>
  );
}

/** The sticky top bar covers the top of the window. */
const topBarHeight = () => document.querySelector("header")?.getBoundingClientRect().height ?? 0;
