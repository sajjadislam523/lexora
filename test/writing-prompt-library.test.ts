import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadPromptLibrary } from "@/features/writing/load-prompt-library";
import {
  essayTypeFilters,
  libraryHref,
  promptFacts,
  promptHref,
  promptLength,
  readLibraryUrl,
  taskDescription,
} from "@/features/writing/prompt-library";
import { ESSAY_TYPES } from "@/writing/schema/vocabulary";
import { topicFilters } from "@/language/topic-library";
import { PromptLibraryView } from "@/features/writing/prompt-library-view";
import type { Topic } from "@/language/schema/vocabulary";
import {
  listWritingPrompts,
  type WritingPromptSummary,
} from "@/server/repositories/writing-prompts";

vi.mock("@/server/repositories/writing-prompts", () => ({ listWritingPrompts: vi.fn() }));

const prompt = (overrides: Partial<WritingPromptSummary> = {}): WritingPromptSummary => ({
  id: "task-1-clinics",
  essayType: null,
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
  it("is the task's page, with the type before the topic", () => {
    expect(libraryHref("task_1")).toBe("/writing/task-1");
    expect(libraryHref("task_2", { topic: "health" })).toBe("/writing/task-2?topic=health");
    expect(libraryHref("task_2", { essayType: "two_part", topic: "health" })).toBe(
      "/writing/task-2?type=two-part&topic=health",
    );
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
    expect(read).toEqual({
      essayType: null,
      topic,
      isCanonical,
      canonical: libraryHref("task_1", { topic }),
    });
  });

  it.each([
    [{ type: "opinion" }, "type=opinion", true],
    [{ type: "discussion" }, "type=discussion", true],
    [{ type: "benefits-drawbacks" }, "type=benefits-drawbacks", true],
    [{ type: "problems-solutions" }, "type=problems-solutions", true],
    [{ type: "two-part" }, "type=two-part", true],
    [{ type: "opinion", topic: "health" }, "type=opinion&topic=health", true],
    [{ topic: "health", type: "opinion" }, "type=opinion&topic=health", false],
    [{ type: "argument" }, "", false],
    [{ type: "" }, "", false],
    [{ type: "two_part" }, "", false],
    [{ type: ["opinion", "two-part"] }, "type=opinion", false],
    [{ type: ["argument", "opinion"] }, "", false],
    [{ type: "argument", topic: "health" }, "topic=health", false],
    [{ type: "opinion", topic: "cooking" }, "type=opinion", false],
    [{ type: "opinion", page: "2" }, "type=opinion", false],
  ])("reads Task 2's %j", (params, query, isCanonical) => {
    const read = readLibraryUrl("task_2", params);
    expect(read.canonical).toBe(`/writing/task-2${query && `?${query}`}`);
    expect(read.isCanonical).toBe(isCanonical);
  });

  it("has no essay type on Task 1", () => {
    expect(readLibraryUrl("task_1", { type: "opinion", topic: "health" })).toEqual({
      essayType: null,
      topic: "health",
      canonical: "/writing/task-1?topic=health",
      isCanonical: false,
    });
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

describe("the essay type filters", () => {
  const prompts = [
    prompt({ essayType: "two_part" }),
    prompt({ essayType: "opinion" }),
    prompt({ essayType: "two_part" }),
    prompt(),
  ];

  it("count every type that has a prompt, and untyped prompts only under all", () => {
    expect(essayTypeFilters(prompts, null)).toEqual([
      { essayType: null, label: "All types", count: 4 },
      { essayType: "opinion", label: "Opinion", count: 1 },
      { essayType: "two_part", label: "Two-part question", count: 2 },
    ]);
  });

  it("keep the current type even when it has none", () => {
    expect(essayTypeFilters(prompts, "discussion")).toContainEqual({
      essayType: "discussion",
      label: "Discussion",
      count: 0,
    });
  });

  it("name every type in its own words", () => {
    const labels = ESSAY_TYPES.map((type) => promptFacts(prompt({ essayType: type })));
    expect(new Set(labels).size).toBe(ESSAY_TYPES.length);
  });
});

describe("a prompt's facts", () => {
  it("name the visual, topic and difficulty", () => {
    expect(promptFacts(prompt())).toBe("Line graph · Health · Advanced");
    expect(promptFacts(prompt({ visualKind: null }))).toBe("Health · Advanced");
    expect(promptFacts(prompt({ visualKind: null, essayType: "problems_solutions" }))).toBe(
      "Problems and solutions · Health · Advanced",
    );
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
      essayType: null,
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
    const base = { taskType: "task_1", essayType: null, topic: null } as const;
    expect(render({ ...base, prompts: [prompt({ status: "draft" })] })).toContain("draft-badge");
    expect(render({ ...base, prompts: [prompt()] })).not.toContain("draft-badge");
  });

  it("links each prompt's title to its page", () => {
    const prompts = [prompt(), prompt({ id: "task-1-offices", title: "Offices" })];
    const html = render({ taskType: "task_1", essayType: null, topic: null, prompts });
    const links = [...html.matchAll(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a><\/h2>/g)];
    expect(links.map(([, href, title]) => [href, title])).toEqual([
      [promptHref("task-1-clinics"), "Clinics"],
      ["/writing/prompts/task-1-offices", "Offices"],
    ]);
    expect(html).not.toContain("built yet");
  });

  it("explains an empty library and points to language for the task", () => {
    const html = render({ taskType: "task_2", essayType: null, topic: null, prompts: [] });
    expect(html).toContain("No Task 2 prompts yet");
    expect(html).toContain('href="/finder?use=writing-2"');
    expect(html).not.toContain("Filter by topic");
  });

  it("says when only the topic is empty, and keeps the filters", () => {
    const html = render({
      taskType: "task_1",
      essayType: null,
      topic: "society",
      prompts: [prompt()],
    });
    expect(html).toContain("No Task 1 prompts about “Society and culture” yet.");
    expect(html).toContain("Show all");
    expect(html).toContain("Filter by topic");
    expect(html).not.toContain("Clinics");
  });

  it("offers another try at the same address when the read failed", () => {
    const html = render({ taskType: "task_1", essayType: null, topic: "health", prompts: null });
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/href="\/writing\/task-1\?topic=health"[^>]*>Try again/);
    expect(
      render({ taskType: "task_2", essayType: "opinion", topic: "health", prompts: null }),
    ).toMatch(/href="\/writing\/task-2\?type=opinion&amp;topic=health"[^>]*>Try again/);
  });

  describe("by essay type", () => {
    const essays = [
      prompt({ id: "a", title: "Essay A", visualKind: null, essayType: "opinion" }),
      prompt({ id: "b", title: "Essay B", visualKind: null, essayType: "opinion", topic: "work" }),
      prompt({ id: "c", title: "Essay C", visualKind: null, essayType: "discussion" }),
      prompt({ id: "d", title: "Essay D", visualKind: null }),
    ];
    const show = (essayType: "opinion" | "discussion" | "two_part" | null, topic: Topic | null) =>
      render({ taskType: "task_2", essayType, topic, prompts: essays });
    /** Every chip as "address: count". */
    const chips = (html: string) =>
      [...html.matchAll(/<a [^>]*href="(\/writing\/task-2[^"]*)"[\s\S]*?<\/a>/g)]
        .map(([chip, href]) => `${href!.split("?")[1] ?? ""}: ${chip.match(/>(\d+)</)?.[1]}`)
        .map((chip) => chip.replace("&amp;", "&"));
    const titles = (html: string) => html.match(/Essay [A-D]/g);

    it("shows only the prompts that match both filters", () => {
      expect(titles(show(null, null))).toHaveLength(4);
      expect(titles(show("opinion", null))).toEqual(["Essay A", "Essay B"]);
      expect(titles(show("opinion", "health"))).toEqual(["Essay A"]);
    });

    it("keeps the other filter in each link, and counts what the link shows", () => {
      expect(chips(show("opinion", "health"))).toEqual([
        "topic=health: 3",
        "type=opinion&topic=health: 1",
        "type=discussion&topic=health: 1",
        "type=opinion: 2",
        "type=opinion&topic=health: 1",
        "type=opinion&topic=work: 1",
      ]);
    });

    it("says which filters found nothing, and keeps both rows", () => {
      expect(show("two_part", null)).toContain("No Task 2 “Two-part question” prompts yet.");
      const html = show("discussion", "work");
      expect(html).toContain("No Task 2 “Discussion” prompts about “Work and careers” yet.");
      expect(html).toContain("Filter by essay type");
      expect(html).toContain("Filter by topic");
      expect(html).toMatch(/href="\/writing\/task-2"[^>]*>Show all/);
    });

    it("has no type row while no prompt has a type", () => {
      const props = { essayType: null, topic: null, prompts: [prompt()] };
      for (const taskType of ["task_1", "task_2"] as const) {
        expect(render({ ...props, taskType })).not.toContain("Filter by essay type");
      }
    });
  });
});
