import { isValidElement, Suspense, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingPage, { metadata } from "@/app/(app)/writing/page";
import { WritingDashboard } from "@/features/writing/writing-dashboard";
import { requireSession } from "@/server/auth/session";
import { listWritingAttempts } from "@/server/repositories/writing-attempts";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({ listWritingAttempts: vi.fn() }));

/**
 * The Writing Lab's page (P9.4b, P9.10a, P9.10b): it checks the session, starts reading the
 * learner's latest attempts, and sends the header and the tasks at once with a skeleton; the
 * attempts stream into a Suspense boundary. A failed read shows a callout while the tasks still
 * work.
 *
 * react-dom's static renderer draws a boundary's fallback and can't wait for an async component
 * (React runs those only as Server Components), so `first` is what the first chunk holds and
 * `section` is the boundary's child, called and rendered on its own.
 */
async function render() {
  const page = (await WritingPage()) as ReactElement<Parameters<typeof WritingDashboard>[0]>;
  const first = renderToStaticMarkup(page);
  const boundary = find(WritingDashboard(page.props), (node) => node.type === Suspense);
  const child = (boundary!.props as { children: ReactElement }).children;
  const streamed = await (child.type as (props: unknown) => Promise<ReactNode>)(child.props);
  return { first, section: renderToStaticMarkup(streamed) };
}

const taskLinks = /href="\/writing\/task-1"[\s\S]*href="\/writing\/task-2"/;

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

  it("starts reading the session's learner's five latest attempts", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    await WritingPage();
    expect(listWritingAttempts).toHaveBeenCalledExactlyOnceWith("learner", { limit: 5 });
  });

  it("reads nothing for someone signed out, and returns nothing first", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValueOnce(new Error("to sign-in"));
    await expect(WritingPage()).rejects.toThrow("to sign-in");
    expect(listWritingAttempts).not.toHaveBeenCalled();
  });

  it("sends the tasks and a skeleton before the attempts are read", async () => {
    vi.mocked(listWritingAttempts).mockReturnValue(new Promise(() => {}));
    const first = renderToStaticMarkup(await WritingPage());
    expect(first).toMatch(taskLinks);
    expect(first.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(first).toMatch(/<h2 class="[^"]*">Recent attempts<\/h2>/);
    expect(first).not.toContain('id="attempts-title"');
    expect(first).toMatch(/role="status"/);
    expect(first).toMatch(/<span class="sr-only">Loading your recent attempts…<\/span>/);
    expect(first.match(/data-slot="skeleton"/g)).toHaveLength(9);
    for (const absent of [
      "<ul",
      "<li",
      "<button",
      "animate-spin",
      'href="/writing/history"',
      'role="alert"',
      "No attempts yet",
    ]) {
      expect(first, absent).not.toContain(absent);
    }
  });

  it("says where to start when there are none", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    const { section } = await render();
    expect(section).toContain("No attempts yet");
    expect(section).toMatch(/<a [^>]*href="\/writing\/task-1"[^>]*>Task 1 prompts<\/a>/);
    expect(section).toMatch(/<a [^>]*href="\/writing\/task-2"[^>]*>Task 2 prompts<\/a>/);
    expect(section.match(/id="attempts-title"/g)).toHaveLength(1);
    expect(section).not.toContain('role="status"');
    expect(section).not.toContain('role="alert"');
  });

  describe("when the attempts can't be read", () => {
    let log: ReturnType<typeof vi.spyOn>;
    let first: string;
    let section: string;

    beforeEach(async () => {
      log = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(listWritingAttempts).mockRejectedValue(new TypeError("secret detail"));
      ({ first, section } = await render());
    });

    it("says so in an alert, and tries the Writing Lab again", () => {
      expect(section).toMatch(/role="alert"/);
      expect(section).toContain("Your attempts aren’t available right now");
      expect(section).toMatch(/<a [^>]*href="\/writing"[^>]*>Try again<\/a>/);
    });

    it("still leads to both tasks' prompts", () => {
      expect(first).toMatch(taskLinks);
    });

    it("offers neither the history nor a start", () => {
      for (const html of [first, section]) {
        expect(html).not.toContain('href="/writing/history"');
        expect(html).not.toContain("No attempts yet");
      }
    });

    it("logs only the error's name, and shows none of it", () => {
      expect(log).toHaveBeenCalledExactlyOnceWith("Writing attempts failed to load", "TypeError");
      expect(first).not.toContain("secret detail");
      expect(section).not.toContain("secret detail");
    });
  });
});

/** The first element in a tree that matches. */
function find(node: ReactNode, match: (node: ReactElement) => boolean): ReactElement | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, match);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement(node)) return undefined;
  if (match(node)) return node;
  return find((node.props as { children?: ReactNode }).children, match);
}
