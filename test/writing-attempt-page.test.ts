import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingAttemptPage, { generateMetadata } from "@/app/(app)/writing/attempts/[id]/page";
import { WritingAttemptUnavailable, WritingAttemptView } from "@/features/writing/attempt-view";
import { loadAttempt } from "@/features/writing/load-attempt";
import { WritingDashboard } from "@/features/writing/writing-dashboard";
import { requireSession } from "@/server/auth/session";
import {
  getWritingAttemptWithPrompt,
  type WritingAttemptWithPrompt,
} from "@/server/repositories/writing-attempts";

import { promptRow } from "./writing-prompt-fixture";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({ getWritingAttemptWithPrompt: vi.fn() }));

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const at = new Date("2026-12-16T10:00:00Z");

function found(
  attempt: Partial<WritingAttemptWithPrompt["attempt"]> = {},
  prompt: WritingAttemptWithPrompt["prompt"] = promptRow("task-1-commuting-linton"),
): WritingAttemptWithPrompt {
  return {
    attempt: {
      id: ID,
      promptId: prompt.id,
      title: null,
      draft: "",
      revision: 0,
      status: "draft",
      startedAt: at,
      completedAt: null,
      elapsedSeconds: 0,
      wordCount: 0,
      createdAt: at,
      updatedAt: at,
      ...attempt,
    },
    prompt,
  };
}

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(getWritingAttemptWithPrompt).mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("loading an attempt", () => {
  it("reads the given learner's attempt", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    expect(await loadAttempt("learner", ID)).toEqual(found());
    expect(getWritingAttemptWithPrompt).toHaveBeenCalledWith("learner", ID);
  });

  it("is a 404 when the learner has no such attempt", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(null);
    await expect(loadAttempt("learner", ID)).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });

  it("reports a failed read as null, not a 404, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockRejectedValue(new TypeError("secret detail"));
    expect(await loadAttempt("learner", ID)).toBeNull();
    expect(log.mock.calls).toEqual([["Writing attempt failed to load", "TypeError"]]);
  });
});

describe("the route", () => {
  const props = { params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) };

  it.each([
    ["page", () => WritingAttemptPage(props)],
    ["title", () => generateMetadata(props)],
  ])("checks the session before the %s reads the attempt", async (_, run) => {
    vi.mocked(requireSession).mockReset().mockRejectedValueOnce(new Error("to sign-in"));
    await expect(run()).rejects.toThrow("to sign-in");
    expect(getWritingAttemptWithPrompt).not.toHaveBeenCalled();
  });

  it("reads as the session's learner", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    await WritingAttemptPage(props);
    expect(getWritingAttemptWithPrompt).toHaveBeenCalledWith("learner", ID);
  });

  it("is titled with the attempt, its prompt, or plainly when it couldn't be read", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValueOnce(found({ title: "Second go" }));
    expect(await generateMetadata(props)).toEqual({ title: "Your attempt: Second go" });
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValueOnce(found());
    expect(await generateMetadata(props)).toEqual({
      title: "Your attempt: How people commute in Linton",
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockRejectedValueOnce(new Error("down"));
    expect(await generateMetadata(props)).toEqual({ title: "Writing attempt" });
  });
});

describe("the attempt page", () => {
  const render = (props: WritingAttemptWithPrompt) =>
    renderToStaticMarkup(createElement(WritingAttemptView, props));

  it("shows the question, its chart and where the attempt stands", () => {
    const attempt = found();
    const html = render(attempt);
    expect(html).toMatch(/<h1[^>]*>How people commute in Linton<\/h1>/);
    expect(html).toContain("Writing Task 1");
    expect(html).toContain("In progress");
    expect(html).toContain("Line graph · Transport · Intermediate");
    expect(html).toContain(attempt.prompt.prompt);
    expect(html).toContain(attempt.prompt.instructions);
    expect(html).toMatch(/<figure[\s\S]*Commuters in Linton by mode, 2000–2020[\s\S]*<\/figure>/);
  });

  it("shows the learner's own title, with the prompt's beside the facts", () => {
    const html = render(found({ title: "Second go" }));
    expect(html).toMatch(/<h1[^>]*>Second go<\/h1>/);
    expect(html).toContain("How people commute in Linton · Line graph");
  });

  it("says writing isn't possible yet, and has no control that looks as if it were", () => {
    const html = render(found());
    expect(html).toContain("You can’t write here yet");
    expect(html).not.toMatch(/<(button|form|textarea|input)\b|contenteditable/i);
  });

  it("opens on a retired prompt, without a link to the prompt's own page", () => {
    const html = render(found({}, promptRow("task-2-remote-work", { status: "retired" })));
    expect(html).toContain("Writing Task 2");
    expect(html).not.toContain("/writing/prompts/");
    expect(html).not.toContain("draft-badge");
  });

  it("labels a draft prompt", () => {
    expect(render(found({}, promptRow("task-2-remote-work", { status: "draft" })))).toContain(
      "draft-badge",
    );
  });

  it("offers another try at the same address when the read failed", () => {
    const html = renderToStaticMarkup(createElement(WritingAttemptUnavailable, { id: ID }));
    expect(html).toContain('role="alert"');
    expect(html).toMatch(new RegExp(`href="/writing/attempts/${ID}"[^>]*>Try again`));
  });
});

describe("the dashboard's attempts", () => {
  it("open their own pages, each link described by its details", () => {
    const { attempt, prompt } = found();
    const html = renderToStaticMarkup(
      createElement(WritingDashboard, {
        attempts: [{ ...attempt, taskType: prompt.taskType, promptTitle: prompt.title }],
        now: at,
      }),
    );
    const link = html.match(new RegExp(`<a [^>]*href="/writing/attempts/${ID}"[^>]*>`))![0];
    const details = link.match(/aria-describedby="([^"]+)"/)![1]!;
    expect(html).toMatch(new RegExp(`<p id="${details}"[^>]*>Task 1 · Nothing written yet`));
  });
});
