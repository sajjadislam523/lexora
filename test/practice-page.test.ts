import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import PracticePage from "@/app/(app)/practice/page";
import { practiceFocusOf, practicePath } from "@/features/practice/practice-path";
import { requireSession } from "@/server/auth/session";
import { loadReviewSession, type ReviewSession } from "@/server/learning/review";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/learning/review", () => ({ loadReviewSession: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

/**
 * The Practice page's drills (Phase 15 §3, P15.9b): `?focus=` chooses the drill, the links mark
 * the current one, and a drill with nothing due says so. Which cards a drill offers is tested
 * against PostgreSQL (test/practice-drills.integration.test.ts).
 */
async function render(query: Record<string, string | string[] | undefined>) {
  return renderToStaticMarkup(await PracticePage({ searchParams: Promise.resolve(query) }));
}
const loaded = (session: ReviewSession | Error) => {
  if (session instanceof Error) vi.mocked(loadReviewSession).mockRejectedValue(session);
  else vi.mocked(loadReviewSession).mockResolvedValue(session);
};
/** The focus the page loaded the session with. */
const focusLoaded = () => vi.mocked(loadReviewSession).mock.calls.at(-1)?.[2];
/** The link marked as the current page, by its text. */
// The current link starts with its tick (P17.1), then its text.
const current = (html: string) =>
  [...html.matchAll(/<a[^>]*aria-current="page"[^>]*>(?:<svg.*?<\/svg>)?([^<]*)</g)].map(
    (m) => m[1],
  );

beforeEach(() => {
  vi.mocked(requireSession).mockResolvedValue({
    user: { id: "u1", name: "Learner", email: "u1@lexora.test" },
  } as Awaited<ReturnType<typeof requireSession>>);
  vi.mocked(loadReviewSession).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("practice focus from the URL", () => {
  it("is a drill only for a known focus; anything else is the default session", () => {
    expect(practiceFocusOf("prepositions")).toBe("prepositions");
    expect(practiceFocusOf("collocations")).toBe("collocations");
    expect(practiceFocusOf(["collocations", "prepositions"])).toBe("collocations");
    for (const value of [undefined, "", "grammar", "Prepositions", " prepositions", []]) {
      expect(practiceFocusOf(value), String(value)).toBeUndefined();
    }
    expect(practicePath()).toBe("/practice");
    expect(practicePath("prepositions")).toBe("/practice?focus=prepositions");
  });
});

describe("the Practice page", () => {
  it("loads the drill named in the URL and marks its link", async () => {
    loaded({ kind: "caught_up", nextReview: null });
    for (const [query, focus, label] of [
      [{}, undefined, "All due"],
      [{ focus: "prepositions" }, "prepositions", "Prepositions"],
      [{ focus: "collocations" }, "collocations", "Collocations"],
      [{ focus: "grammar" }, undefined, "All due"],
    ] as const) {
      const html = await render(query);
      expect(focusLoaded()).toBe(focus);
      expect(current(html)).toEqual([label]);
      expect(html).toContain('aria-label="What to practise"');
      for (const href of [
        "/practice",
        "/practice?focus=prepositions",
        "/practice?focus=collocations",
      ]) {
        expect(html).toContain(`href="${href}"`);
      }
    }
    expect(vi.mocked(loadReviewSession).mock.calls.every((call) => call[0] === "u1")).toBe(true);
  });

  it("says when nothing of a drill is due, and when its next one is", async () => {
    loaded({ kind: "caught_up", nextReview: { due: false, days: 3 } });
    let html = await render({ focus: "prepositions" });
    expect(html).toContain("No preposition practice is due right now");
    expect(html).toContain("The next one is in 3 days.");
    loaded({ kind: "caught_up", nextReview: null });
    html = await render({ focus: "collocations" });
    expect(html).toContain("No collocation practice is due right now");
    expect(html).toContain("Nothing you’ve saved has collocation practice coming up.");
    // The default session keeps its own wording.
    loaded({ kind: "caught_up", nextReview: { due: false, days: 1 } });
    html = await render({});
    expect(html).toContain("Nothing is due right now");
    expect(html).toContain("Your next review is in 1 day.");
  });

  it("shows the session under the links, and keeps the focus to try again", async () => {
    loaded({
      kind: "session",
      more: false,
      items: [
        {
          senseId: "s1",
          expectedReviews: 0,
          reason: { kind: "due" },
          prompt: {
            id: "preposition:s1:ex1",
            type: "preposition",
            sentence: ["Many students depend ", { gap: 0 }, " loans."],
          },
        },
      ] as unknown as Extract<ReviewSession, { kind: "session" }>["items"],
    });
    let html = await render({ focus: "prepositions" });
    expect(current(html)).toEqual(["Prepositions"]);
    expect(html).toContain("Review 1 of 1");
    loaded(new Error("down"));
    html = await render({ focus: "collocations" });
    expect(html).toMatch(/href="\/practice\?focus=collocations"[^>]*>Try again/);
  });
});
