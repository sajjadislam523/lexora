import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SpeakingPage from "@/app/(app)/speaking/page";
import { RecentAttempts } from "@/features/speaking/speaking-dashboard";
import { requireSession } from "@/server/auth/session";
import {
  listSpeakingAttempts,
  type SpeakingAttemptSummary,
} from "@/server/repositories/speaking-attempts";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/speaking-attempts", () => ({ listSpeakingAttempts: vi.fn() }));

/** The Speaking Lab's page (P11.1): the parts at once, the learner's own attempts streamed. */
const NOW = new Date("2026-12-22T12:00:00Z");
const attempt: SpeakingAttemptSummary = {
  id: "0f8fad5b-d9cb-469f-a165-70867728950e",
  questionId: "part-2-trip",
  audioStorageType: "indexeddb",
  audioStorageKey: "key",
  durationSeconds: 80,
  fluencyRating: null,
  vocabularyRating: null,
  grammarRating: null,
  pronunciationRating: null,
  createdAt: new Date("2026-12-18T12:00:00Z"),
  updatedAt: new Date("2026-12-19T12:00:00Z"),
  part: "part_2",
  question: "Describe a trip.",
};
const recent = (attempts: SpeakingAttemptSummary[] | null) =>
  renderToStaticMarkup(RecentAttempts({ attempts, now: NOW }));

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(listSpeakingAttempts)
    .mockReset()
    .mockReturnValue(new Promise(() => {}));
});

describe("the Speaking Lab's page", () => {
  it("sends the three parts and a skeleton before the attempts are read", async () => {
    const html = renderToStaticMarkup(await SpeakingPage());
    for (const n of [1, 2, 3]) expect(html).toContain(`href="/speaking/part-${n}"`);
    expect(html).toContain("Loading your recent attempts…");
    expect(html).not.toContain("Planned");
    expect(listSpeakingAttempts).toHaveBeenCalledExactlyOnceWith("learner", { limit: 5 });
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValueOnce(new Error("to sign-in"));
    await expect(SpeakingPage()).rejects.toThrow("to sign-in");
    expect(listSpeakingAttempts).not.toHaveBeenCalled();
  });

  it("lists attempts by their question, each opening its page", () => {
    const html = recent([attempt, { ...attempt, id: "b", durationSeconds: 0, updatedAt: NOW }]);
    expect(html).toMatch(
      new RegExp(`<a [^>]*href="/speaking/attempts/${attempt.id}"[^>]*>Describe a trip\\.</a>`),
    );
    expect(html).toContain("Part 2 · 1 minute 20 seconds recorded · Saved 3 days ago");
    expect(html).toContain("Part 2 · No recording · Saved less than a day ago");
  });

  it("says where to start when there are none", () => {
    const html = recent([]);
    expect(html).toContain("No attempts yet");
    expect(html).toMatch(/href="\/speaking\/part-2"[^>]*>Part 2 cue cards</);
  });

  it("says when they can't be read, and offers to try again", () => {
    const html = recent(null);
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/href="\/speaking"[^>]*>Try again</);
  });
});
