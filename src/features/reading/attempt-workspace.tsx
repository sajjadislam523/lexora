"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type View = "passage" | "questions";

/** Shows the passage, then runs `then` once it is on the page: to bring a sentence into view. */
type ShowPassage = (then: () => void) => void;
const ShowPassageContext = createContext<ShowPassage>((then) => then());
export const useShowPassage = () => useContext(ShowPassageContext);

/** From `xl` both panes are on screen, each as tall as the window allows, with its own scrolling. */
const PANE =
  "min-w-0 rounded-lg border border-border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring max-xl:data-[state=inactive]:hidden sm:p-6 xl:h-pane xl:overflow-y-auto xl:overscroll-contain";

/**
 * The passage beside the questions (P31.3). Below `xl` one is shown at a time, with a switch that
 * stays in reach under the top bar. Each keeps its place: the page scrolls back to where that view
 * was left. A view opened for the first time starts at its top.
 */
export function AttemptWorkspace({
  passage,
  questions,
}: {
  passage: React.ReactNode;
  questions: React.ReactNode;
}) {
  const [view, setView] = useState<View>("passage");
  const frame = useRef<HTMLDivElement>(null);
  const places = useRef<Partial<Record<View, number>>>({});
  const shown = useRef<View>("passage");
  const after = useRef<(() => void) | null>(null);

  function show(next: View) {
    if (next === view) return;
    places.current[view] = window.scrollY;
    setView(next);
  }

  useLayoutEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    const then = after.current;
    after.current = null;
    if (then) return then();
    // From xl the two are side by side and nothing moved. The frame's place says so on its own: the
    // page has hardly any scrolling there.
    const top = frame.current!.getBoundingClientRect().top + window.scrollY - topBarHeight();
    window.scrollTo({
      top: places.current[view] ?? Math.min(window.scrollY, top),
      behavior: "instant",
    });
  }, [view]);

  const showPassage: ShowPassage = (then) => {
    if (view === "passage") return then();
    after.current = then;
    show("passage");
  };

  return (
    <ShowPassageContext value={showPassage}>
      <Tabs ref={frame} value={view} onValueChange={(next) => show(next as View)} className="gap-0">
        <div className="sticky top-12 z-10 -mx-4 bg-background px-4 py-2 sm:-mx-6 sm:px-6 xl:hidden">
          <TabsList aria-label="Passage or questions" className="w-full max-sm:h-11">
            <TabsTrigger value="passage">Passage</TabsTrigger>
            <TabsTrigger value="questions">Questions</TabsTrigger>
          </TabsList>
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <TabsContent forceMount value="passage" className={PANE}>
            {passage}
          </TabsContent>
          <TabsContent forceMount value="questions" className={PANE}>
            {questions}
          </TabsContent>
        </div>
      </Tabs>
    </ShowPassageContext>
  );
}

/** The sticky top bar covers the top of the window. */
const topBarHeight = () => document.querySelector("header")?.getBoundingClientRect().height ?? 0;
