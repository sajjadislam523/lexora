import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import WritingPromptPage, { generateMetadata } from "@/app/(app)/writing/prompts/[id]/page";
import { loadPromptDetail } from "@/features/writing/load-prompt-detail";
import {
  WritingPromptDetail,
  WritingPromptUnavailable,
} from "@/features/writing/prompt-detail-view";
import { requireSession } from "@/server/auth/session";
import { getWritingPrompt, type WritingPrompt } from "@/server/repositories/writing-prompts";
import { writingPromptSchema } from "@/writing/schema/content";

import { writingPromptFixtures } from "./writing-prompt-fixture";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-prompts", () => ({ getWritingPrompt: vi.fn() }));

/** A fixture prompt as the repository returns it. */
function row(id: string, overrides: Partial<WritingPrompt> = {}): WritingPrompt {
  const prompt = writingPromptSchema.parse(writingPromptFixtures()[id]);
  return {
    id: prompt.id,
    taskType: prompt.task_type,
    title: prompt.title,
    topic: prompt.topic,
    difficulty: prompt.difficulty,
    minimumWords: prompt.minimum_words,
    suggestedMinutes: prompt.suggested_minutes,
    status: prompt.status,
    prompt: prompt.prompt,
    instructions: prompt.instructions,
    visual: prompt.task_type === "task_1" ? prompt.visual : null,
    ...overrides,
  };
}
const CHART = "task-1-commuting-linton";
const ESSAY = "task-2-remote-work";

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

describe("the route", () => {
  const props = { params: Promise.resolve({ id: CHART }), searchParams: Promise.resolve({}) };

  it.each([
    ["page", () => WritingPromptPage(props)],
    ["title", () => generateMetadata(props)],
  ])("checks the session before the %s reads the prompt", async (_, run) => {
    vi.mocked(getWritingPrompt).mockClear();
    vi.mocked(requireSession).mockRejectedValueOnce(new Error("to sign-in"));
    await expect(run()).rejects.toThrow("to sign-in");
    expect(getWritingPrompt).not.toHaveBeenCalled();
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
    renderToStaticMarkup(createElement(WritingPromptDetail, { prompt }));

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
    expect(html).toContain("Work and careers · Intermediate");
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

  it("says an answer can't be started yet, and has no control that looks as if it could", () => {
    const html = render(row(CHART));
    expect(html).toContain("you can’t start an answer in Lexora yet");
    expect(html).not.toMatch(/<(button|form|textarea|input)\b/);
  });

  it("offers another try at the same address when the read failed", () => {
    const html = renderToStaticMarkup(createElement(WritingPromptUnavailable, { id: CHART }));
    expect(html).toContain('role="alert"');
    expect(html).toMatch(new RegExp(`href="/writing/prompts/${CHART}"[^>]*>Try again`));
  });
});
