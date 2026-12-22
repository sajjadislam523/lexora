import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadPromptLibrary } from "@/features/writing/load-prompt-library";
import {
  libraryHref,
  promptFacts,
  promptHref,
  promptLength,
  readLibraryUrl,
  taskDescription,
} from "@/features/writing/prompt-library";
import { topicFilters } from "@/language/topic-library";
import { PromptLibraryView } from "@/features/writing/prompt-library-view";
import {
  listWritingPrompts,
  type WritingPromptSummary,
} from "@/server/repositories/writing-prompts";

vi.mock("@/server/repositories/writing-prompts", () => ({ listWritingPrompts: vi.fn() }));

const prompt = (overrides: Partial<WritingPromptSummary> = {}): WritingPromptSummary => ({
  id: "task-1-clinics",
  title: "Clinics",
  topic: "health",
  difficulty: "advanced",
  minimumWords: 150,
  suggestedMinutes: 20,
  status: "published",
  visualKind: "line",
  ...overrides,
});

afterEach(() => vi.restoreAllMocks());

describe("a library's URL", () => {
  it("is the task's page, with at most a topic", () => {
    expect(libraryHref("task_1")).toBe("/writing/task-1");
    expect(libraryHref("task_2", "health")).toBe("/writing/task-2?topic=health");
  });

  it.each([
    [{}, null, true],
    [{ topic: undefined }, null, true],
    [{ topic: "health" }, "health", true],
    [{ topic: "cooking" }, null, false],
    [{ topic: "" }, null, false],
    [{ topic: ["health"] }, "health", false],
    [{ topic: ["health", "work"] }, "health", false],
    [{ topic: ["cooking", "work"] }, null, false],
    [{ topic: "health", page: "2" }, "health", false],
    [{ page: "2" }, null, false],
  ] as const)("reads %j", (params, topic, isCanonical) => {
    const read = readLibraryUrl("task_1", params as Parameters<typeof readLibraryUrl>[1]);
    expect(read).toEqual({ topic, isCanonical, canonical: libraryHref("task_1", topic) });
  });
});

describe("the topic filters", () => {
  const prompts = [prompt({ topic: "work" }), prompt(), prompt({ topic: "work" })];

  it("count every topic that has a prompt, in the app's topic order", () => {
    expect(topicFilters(prompts, null)).toEqual([
      { topic: null, label: "All", count: 3 },
      { topic: "health", label: "Health", count: 1 },
      { topic: "work", label: "Work and careers", count: 2 },
    ]);
  });

  it("keep the current topic even when it has none", () => {
    expect(topicFilters(prompts, "society").at(-1)).toEqual({
      topic: "society",
      label: "Society and culture",
      count: 0,
    });
  });
});

describe("a prompt's facts", () => {
  it("name the visual, topic and difficulty", () => {
    expect(promptFacts(prompt())).toBe("Line graph · Health · Advanced");
    expect(promptFacts(prompt({ visualKind: null }))).toBe("Health · Advanced");
  });

  it("take the length from the prompt, not the task's default", () => {
    expect(promptLength(prompt({ minimumWords: 170, suggestedMinutes: 25 }))).toBe(
      "At least 170 words · about 25 minutes",
    );
    expect(taskDescription("task_2")).toBe(
      "Write an essay on a question in at least 250 words. About 40 minutes.",
    );
  });
});

describe("loading a library", () => {
  it("returns the task's prompts and the topic, without drafts", async () => {
    vi.mocked(listWritingPrompts).mockResolvedValue([prompt()]);
    expect(await loadPromptLibrary("task_1", Promise.resolve({ topic: "health" }))).toEqual({
      taskType: "task_1",
      topic: "health",
      prompts: [prompt()],
    });
    expect(listWritingPrompts).toHaveBeenLastCalledWith("task_1", { includeDrafts: false });
  });

  it("reports a failed read as null and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listWritingPrompts).mockRejectedValue(new TypeError("secret detail"));
    const library = await loadPromptLibrary("task_2", Promise.resolve({}));
    expect(library.prompts).toBeNull();
    expect(log).toHaveBeenCalledWith("Writing prompts failed to load", "TypeError");
  });

  it("redirects to the view's one address before reading anything", async () => {
    vi.mocked(listWritingPrompts).mockClear();
    await expect(
      loadPromptLibrary("task_1", Promise.resolve({ topic: "cooking" })),
    ).rejects.toMatchObject({ digest: expect.stringContaining("/writing/task-1;") });
    expect(listWritingPrompts).not.toHaveBeenCalled();
  });
});

describe("what a library shows", () => {
  const render = (props: Parameters<typeof PromptLibraryView>[0]) =>
    renderToStaticMarkup(createElement(PromptLibraryView, props));

  it("labels a draft, and only a draft", () => {
    const base = { taskType: "task_1", topic: null } as const;
    expect(render({ ...base, prompts: [prompt({ status: "draft" })] })).toContain("draft-badge");
    expect(render({ ...base, prompts: [prompt()] })).not.toContain("draft-badge");
  });

  it("links each prompt's title to its page", () => {
    const prompts = [prompt(), prompt({ id: "task-1-offices", title: "Offices" })];
    const html = render({ taskType: "task_1", topic: null, prompts });
    const links = [...html.matchAll(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a><\/h2>/g)];
    expect(links.map(([, href, title]) => [href, title])).toEqual([
      [promptHref("task-1-clinics"), "Clinics"],
      ["/writing/prompts/task-1-offices", "Offices"],
    ]);
    expect(html).not.toContain("built yet");
  });

  it("explains an empty library and points to language for the task", () => {
    const html = render({ taskType: "task_2", topic: null, prompts: [] });
    expect(html).toContain("No Task 2 prompts yet");
    expect(html).toContain('href="/finder?use=writing-2"');
    expect(html).not.toContain("Filter by topic");
  });

  it("says when only the topic is empty, and keeps the filters", () => {
    const html = render({ taskType: "task_1", topic: "society", prompts: [prompt()] });
    expect(html).toContain("No Task 1 prompts about “Society and culture” yet.");
    expect(html).toContain("Show all");
    expect(html).toContain("Filter by topic");
    expect(html).not.toContain("Clinics");
  });

  it("offers another try at the same address when the read failed", () => {
    const html = render({ taskType: "task_1", topic: "health", prompts: null });
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/href="\/writing\/task-1\?topic=health"[^>]*>Try again/);
  });
});
