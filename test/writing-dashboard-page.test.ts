import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingPage, { metadata } from "@/app/(app)/writing/page";
import { requireSession } from "@/server/auth/session";
import { listWritingAttempts } from "@/server/repositories/writing-attempts";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({ listWritingAttempts: vi.fn() }));

/**
 * The Writing Lab's page (P9.4b, P9.10a): it reads the session's learner's latest attempts, and a
 * failed read shows a callout while the tasks still work.
 */
const render = async () => renderToStaticMarkup(await WritingPage());

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(listWritingAttempts).mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("the Writing Lab's page", () => {
  it("is titled for the browser tab", () => {
    expect(metadata.title).toBe("Writing Lab");
  });

  it("reads the session's learner's five latest attempts", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    await render();
    expect(listWritingAttempts).toHaveBeenCalledExactlyOnceWith("learner", { limit: 5 });
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValueOnce(new Error("to sign-in"));
    await expect(render()).rejects.toThrow("to sign-in");
    expect(listWritingAttempts).not.toHaveBeenCalled();
  });

  it("says where to start when there are none", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    const html = await render();
    expect(html).toContain("No attempts yet");
    expect(html).toMatch(/<a [^>]*href="\/writing\/task-1"[^>]*>Task 1 prompts<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/writing\/task-2"[^>]*>Task 2 prompts<\/a>/);
    expect(html).not.toContain('role="alert"');
  });

  describe("when the attempts can't be read", () => {
    let log: ReturnType<typeof vi.spyOn>;
    let html: string;

    beforeEach(async () => {
      log = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(listWritingAttempts).mockRejectedValue(new TypeError("secret detail"));
      html = await render();
    });

    it("says so in an alert, and tries the Writing Lab again", () => {
      expect(html).toMatch(/role="alert"/);
      expect(html).toContain("Your attempts aren’t available right now");
      expect(html).toMatch(/<a [^>]*href="\/writing"[^>]*>Try again<\/a>/);
    });

    it("still leads to both tasks' prompts", () => {
      expect(html).toMatch(/href="\/writing\/task-1"/);
      expect(html).toMatch(/href="\/writing\/task-2"/);
    });

    it("offers neither the history nor a start", () => {
      expect(html).not.toContain('href="/writing/history"');
      expect(html).not.toContain("No attempts yet");
    });

    it("logs only the error's name, and shows none of it", () => {
      expect(log).toHaveBeenCalledExactlyOnceWith("Writing attempts failed to load", "TypeError");
      expect(html).not.toContain("secret detail");
    });
  });
});
