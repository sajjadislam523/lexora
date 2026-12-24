import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingPromptPage, { generateMetadata } from "@/app/(app)/writing/prompts/[id]/page";
import { loadPromptDetail, loadUnfinishedAttempt } from "@/features/writing/load-prompt-detail";
import {
  WritingPromptDetail,
  WritingPromptUnavailable,
} from "@/features/writing/prompt-detail-view";
import { requireSession } from "@/server/auth/session";
import {
  getUnfinishedWritingAttempt,
  type UnfinishedWritingAttempt,
} from "@/server/repositories/writing-attempts";
import { getWritingPrompt, type WritingPrompt } from "@/server/repositories/writing-prompts";

import { promptRow } from "./writing-prompt-fixture";

// The start button uses the router, which exists only inside Next. The rest stays real: notFound().
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-prompts", () => ({ getWritingPrompt: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({ getUnfinishedWritingAttempt: vi.fn() }));

const row = promptRow;
const CHART = "task-1-commuting-linton";
const ESSAY = "task-2-remote-work";
const ATTEMPT = "0b6f5a1e-7f0e-4c55-9d7c-0f6f3a1f2b11";

const unfinished = (): UnfinishedWritingAttempt => ({
  id: ATTEMPT,
  status: "draft",
  completedAt: null,
  wordCount: 120,
  updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireSession).mockResolvedValue({
    user: { id: "learner" },
  } as Awaited<ReturnType<typeof requireSession>>);
  vi.mocked(getUnfinishedWritingAttempt).mockResolvedValue(null);
});
afterEach(() => vi.restoreAllMocks());

describe("loading a prompt", () => {
  it("returns the prompt, and never asks for drafts outside draft preview", async () => {
    vi.mocked(getWritingPrompt).mockResolvedValue(row(CHART));
    expect(await loadPromptDetail(CHART)).toEqual(row(CHART));
    expect(getWritingPrompt).toHaveBeenLastCalledWith(CHART, { includeDrafts: false });
  });

  it("is a 404 when there is no prompt the learner may see", async () => {
    vi.mocked(getWritingPrompt).mockResolvedValue(null);
    await expect(loadPromptDetail("unknown")).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });

  it("reports a failed read as null, not a 404, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingPrompt).mockRejectedValue(new TypeError("secret detail"));
    expect(await loadPromptDetail(CHART)).toBeNull();
    expect(log.mock.calls).toEqual([["Writing prompt failed to load", "TypeError"]]);
  });
});

describe("loading the unfinished attempt", () => {
  it("returns the learner's attempt on the prompt, or null when there is none", async () => {
    const attempt = unfinished();
    vi.mocked(getUnfinishedWritingAttempt).mockResolvedValueOnce(attempt);
    expect(await loadUnfinishedAttempt("learner", CHART)).toBe(attempt);
    expect(getUnfinishedWritingAttempt).toHaveBeenLastCalledWith("learner", CHART);
    expect(await loadUnfinishedAttempt("learner", CHART)).toBeNull();
  });

  it("says when it couldn't check, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getUnfinishedWritingAttempt).mockRejectedValue(new TypeError("secret detail"));
    expect(await loadUnfinishedAttempt("learner", CHART)).toBe("unavailable");
    expect(log.mock.calls).toEqual([["Unfinished writing attempt failed to load", "TypeError"]]);
  });
});

describe("the route", () => {
  const props = { params: Promise.resolve({ id: CHART }), searchParams: Promise.resolve({}) };

  it.each([
    ["page", () => WritingPromptPage(props)],
    ["title", () => generateMetadata(props)],
  ])("checks the session before the %s reads anything", async (_, run) => {
    vi.mocked(requireSession).mockRejectedValueOnce(new Error("to sign-in"));
    await expect(run()).rejects.toThrow("to sign-in");
    expect(getWritingPrompt).not.toHaveBeenCalled();
    expect(getUnfinishedWritingAttempt).not.toHaveBeenCalled();
  });

  it("looks for the signed-in learner's attempt on this prompt", async () => {
    vi.mocked(getWritingPrompt).mockResolvedValue(row(CHART));
    await WritingPromptPage(props);
    expect(vi.mocked(getUnfinishedWritingAttempt).mock.calls).toEqual([["learner", CHART]]);
  });

  it("doesn't look for an attempt for the title, a 404 or a prompt that couldn't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingPrompt).mockResolvedValueOnce(row(CHART));
    await generateMetadata(props);
    vi.mocked(getWritingPrompt).mockResolvedValueOnce(null);
    await expect(WritingPromptPage(props)).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    vi.mocked(getWritingPrompt).mockRejectedValueOnce(new Error("down"));
    await WritingPromptPage(props);
    expect(getWritingPrompt).toHaveBeenCalledTimes(3);
    expect(getUnfinishedWritingAttempt).not.toHaveBeenCalled();
  });

  it("is titled with the prompt, or plainly when it couldn't be read", async () => {
    vi.mocked(getWritingPrompt).mockResolvedValueOnce(row(CHART));
    expect(await generateMetadata(props)).toEqual({ title: "How people commute in Linton" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingPrompt).mockRejectedValueOnce(new Error("down"));
    expect(await generateMetadata(props)).toEqual({ title: "Writing prompt" });
  });
});

describe("the prompt page", () => {
  const render = (prompt: WritingPrompt) =>
    renderToStaticMarkup(
      createElement(WritingPromptDetail, { prompt, unfinished: null, now: new Date() }),
    );

  it("shows a Task 1 prompt's question, instructions, length and visual", () => {
    const prompt = row(CHART);
    const html = render(prompt);
    expect(html).toMatch(/<h1[^>]*>How people commute in Linton<\/h1>/);
    expect(html).toContain("Line graph · Transport · Intermediate");
    expect(html).toContain(prompt.prompt);
    expect(html).toContain(prompt.instructions);
    expect(html).toContain("At least 150 words · about 20 minutes");
    expect(html).toMatch(/<figure[\s\S]*Commuters in Linton by mode, 2000–2020[\s\S]*<\/figure>/);
    expect(html).toMatch(/href="\/writing\/task-1"[^>]*>[\s\S]*?Task 1 prompts<\/a>/);
  });

  it("shows a Task 2 prompt without a visual", () => {
    const prompt = row(ESSAY);
    const html = render(prompt);
    expect(html).toContain(prompt.prompt);
    expect(html).toContain(">Benefits and drawbacks · Work and careers · Intermediate<");
    // A prompt stored before migration 0012 has no type until the next import.
    expect(render(row(ESSAY, { essayType: null }))).toContain(">Work and careers · Intermediate<");
    expect(html).toContain("At least 250 words · about 40 minutes");
    expect(html).not.toContain("<figure");
    expect(html).toMatch(/href="\/writing\/task-2"[^>]*>[\s\S]*?Task 2 prompts<\/a>/);
  });

  it("takes the length from the prompt, not the task's default", () => {
    expect(render(row(ESSAY, { minimumWords: 270, suggestedMinutes: 45 }))).toContain(
      "At least 270 words · about 45 minutes",
    );
  });

  it("labels a draft, and only a draft", () => {
    expect(render(row(ESSAY, { status: "draft" }))).toContain("draft-badge");
    expect(render(row(ESSAY))).not.toContain("draft-badge");
  });

  it("offers another try at the same address when the read failed", () => {
    const html = renderToStaticMarkup(createElement(WritingPromptUnavailable, { id: CHART }));
    expect(html).toContain('role="alert"');
    expect(html).toMatch(new RegExp(`href="/writing/prompts/${CHART}"[^>]*>Try again`));
  });
});

// Through the page, so the attempt it reads is the one the controls show.
describe("the attempt controls", () => {
  async function controls() {
    vi.mocked(getWritingPrompt).mockResolvedValue(row(CHART));
    const props = { params: Promise.resolve({ id: CHART }), searchParams: Promise.resolve({}) };
    return renderToStaticMarkup(await WritingPromptPage(props));
  }

  it("has one, which starts an attempt, when none is unfinished", async () => {
    const html = await controls();
    expect(html.match(/<button[\s\S]*?<\/button>/g)).toHaveLength(1);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Start an attempt<\/button>/);
    expect(html).not.toContain("/writing/attempts/");
    expect(html).not.toMatch(/<(form|textarea|input)\b/);
    expect(html).not.toContain("yet");
  });

  it("offers to continue the unfinished one first, then to start another", async () => {
    vi.mocked(getUnfinishedWritingAttempt).mockResolvedValue(unfinished());
    const html = await controls();
    expect(html).toMatch(
      /<p id="unfinished-attempt"[^>]*>In progress · 120 words · Edited 3 days ago<\/p>/,
    );
    const link = html.match(/<a [^>]*>Continue your attempt<\/a>/)![0];
    expect(link).toContain(`href="/writing/attempts/${ATTEMPT}"`);
    expect(link).toContain('aria-describedby="unfinished-attempt"');
    expect(link).toContain('data-variant="default"');
    const button = html.match(/<button[^>]*>Start another attempt<\/button>/)![0];
    expect(button).toContain('data-variant="outline"');
    expect(html.indexOf(link)).toBeLessThan(html.indexOf(button));
    expect(html).not.toContain("Start an attempt");
  });

  it("says when it couldn't check, and still starts one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getUnfinishedWritingAttempt).mockRejectedValue(new Error("down"));
    const html = await controls();
    expect(html).toContain("We couldn’t check for an attempt you’ve already started.");
    expect(html).toMatch(
      /<a [^>]*href="\/writing"[^>]*>Writing Lab<\/a> before starting another\./,
    );
    expect(html).toMatch(/<button[^>]*>Start an attempt<\/button>/);
    expect(html).not.toContain("/writing/attempts/");
  });
});
