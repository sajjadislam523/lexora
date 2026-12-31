import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DashboardView } from "@/features/dashboard/dashboard-view";
import type { Home } from "@/server/learning/home";

/** "Continue where you left off" on Home (P12.7). Which attempt it is comes from PostgreSQL's tests. */
const now = new Date("2026-12-22T12:00:00Z");
const unfinished = {
  lab: "writing" as const,
  attemptId: "w1",
  title: "Not enough sleep",
  updatedAt: new Date("2026-12-20T11:00:00Z"),
};
const learner: Home = {
  kind: "learner",
  unfinished,
  ready: { kind: "caught_up", nextReview: null },
  bank: [{ filter: "all", count: 1, label: "saved", href: "/bank" }],
  recent: [],
  mistakes: [],
};
const render = (home: Home) => renderToStaticMarkup(createElement(DashboardView, { home, now }));

describe("Continue where you left off", () => {
  it("is one line that opens the attempt, before the bank", () => {
    const html = render(learner);
    expect(html).toMatch(/href="\/writing\/attempts\/w1"[^>]*>Not enough sleep</);
    expect(html).toContain("Writing · Edited 2 days ago");
    expect(html.indexOf("Continue where you left off")).toBeLessThan(
      html.indexOf("Your language bank"),
    );
  });

  it("says what a Speaking attempt still needs, also with an empty bank", () => {
    const html = render({ kind: "empty", unfinished: { ...unfinished, lab: "speaking" } });
    expect(html).toMatch(/href="\/speaking\/attempts\/w1"/);
    expect(html).toContain("Speaking · Saved 2 days ago, not rated yet");
  });

  it("says how far a Reading attempt got", () => {
    const html = render({
      ...learner,
      unfinished: { ...unfinished, lab: "reading", sitting: false, answered: 4, questions: 13 },
    });
    expect(html).toMatch(/href="\/reading\/attempts\/w1"/);
    expect(html).toContain("Reading · 4 of 13 answered · Edited 2 days ago");
    const sitting = { ...unfinished, lab: "reading" as const, sitting: true, answered: 9 };
    expect(render({ ...learner, unfinished: { ...sitting, questions: 40 } })).toMatch(
      /href="\/reading\/sittings\/w1"/,
    );
  });

  it("isn't there without an unfinished attempt", () => {
    expect(render({ ...learner, unfinished: null })).not.toContain("Continue where you left off");
    expect(render({ kind: "empty", unfinished: null })).not.toContain(
      "Continue where you left off",
    );
  });
});
