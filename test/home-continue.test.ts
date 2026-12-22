import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DashboardView } from "@/features/dashboard/dashboard-view";
import type { Home } from "@/server/learning/home";

/** "Continue your draft" on Home (P12.7). Which attempt it is comes from PostgreSQL's tests. */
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

describe("Continue your draft", () => {
  it("is one line that opens the attempt, before the bank", () => {
    const html = render(learner);
    expect(html).toMatch(/href="\/writing\/attempts\/w1"[^>]*>Not enough sleep</);
    expect(html).toContain("Writing · Edited 2 days ago");
    expect(html.indexOf("Continue your draft")).toBeLessThan(html.indexOf("Your language bank"));
  });

  it("says what a Speaking attempt still needs, also with an empty bank", () => {
    const html = render({ kind: "empty", unfinished: { ...unfinished, lab: "speaking" } });
    expect(html).toMatch(/href="\/speaking\/attempts\/w1"/);
    expect(html).toContain("Speaking · Saved 2 days ago, not rated yet");
  });

  it("isn't there without an unfinished attempt", () => {
    expect(render({ ...learner, unfinished: null })).not.toContain("Continue your draft");
    expect(render({ kind: "empty", unfinished: null })).not.toContain("Continue your draft");
  });
});
