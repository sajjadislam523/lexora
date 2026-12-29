import { existsSync } from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ReadingNotFound from "@/app/(app)/reading/not-found";
import ReadingPage from "@/app/(app)/reading/page";
import ReadingPassagePage, { generateMetadata } from "@/app/(app)/reading/passages/[id]/page";
import { requireSession } from "@/server/auth/session";
import {
  getReadingPassage,
  listReadingPassages,
  type ReadingPassage,
} from "@/server/repositories/reading-passages";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/reading-passages", () => ({
  getReadingPassage: vi.fn(),
  listReadingPassages: vi.fn(),
}));

/** The Reading Lab's page and a passage's page (P31.2). */
const passage: ReadingPassage = {
  id: "reading-harbour",
  title: "The harbour",
  summary: "How a harbour became a museum.",
  topic: "transport",
  difficulty: "intermediate",
  suggestedMinutes: 20,
  status: "published",
  questionCount: 3,
  paragraphs: [Array(740).fill("word").join(" ")],
  groups: [
    { type: "true_false_not_given", questions: [{ id: "a", statement: "It opened in spring." }] },
    {
      type: "sentence_completion",
      maxWords: 2,
      questions: [
        { id: "b", sentence: "The lamp was ___." },
        { id: "c", sentence: "The pier is a ___." },
      ],
    },
  ],
};
const props = (id = passage.id) =>
  ({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }) as never;
const lab = async () => renderToStaticMarkup(await ReadingPage());
const page = async (id?: string) => renderToStaticMarkup(await ReadingPassagePage(props(id)));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(listReadingPassages).mockReset().mockResolvedValue([passage]);
  vi.mocked(getReadingPassage).mockReset().mockResolvedValue(passage);
});

describe("the Reading Lab's page", () => {
  it("lists each passage with what it asks for, opening its page", async () => {
    const html = await lab();
    expect(html).toMatch(/<a [^>]*href="\/reading\/passages\/reading-harbour"[^>]*>The harbour</);
    for (const text of [passage.summary, "Transport", "3 questions · about 20 minutes"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('data-slot="draft-badge"');
    expect(listReadingPassages).toHaveBeenCalledExactlyOnceWith({ includeDrafts: false });
  });

  it("labels a draft", async () => {
    vi.mocked(listReadingPassages).mockResolvedValue([{ ...passage, status: "draft" }]);
    expect(await lab()).toContain('data-slot="draft-badge"');
  });

  it("says when there are none, and when they can't be read", async () => {
    vi.mocked(listReadingPassages).mockResolvedValueOnce([]);
    expect(await lab()).toContain("No passages yet");
    vi.mocked(listReadingPassages).mockRejectedValueOnce(new Error("down"));
    const html = await lab();
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/href="\/reading"[^>]*>Try again</);
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValue(new Error("to sign-in"));
    await expect(ReadingPage()).rejects.toThrow("to sign-in");
    await expect(ReadingPassagePage(props())).rejects.toThrow("to sign-in");
    await expect(generateMetadata(props())).rejects.toThrow("to sign-in");
    expect(listReadingPassages).not.toHaveBeenCalled();
    expect(getReadingPassage).not.toHaveBeenCalled();
  });
});

describe("a passage's page", () => {
  it("says what the passage asks for", async () => {
    const html = await page();
    expect(html).toMatch(/<h1[^>]*>The harbour<\/h1>/);
    expect(html).toContain("True / False / Not Given, 1 question<");
    expect(html).toContain("Sentence completion, 2 questions<");
    expect(html).toContain("About 750 words");
    expect(await generateMetadata(props())).toEqual({ title: "The harbour" });
  });

  it("is a 404 for a passage the learner may not see", async () => {
    vi.mocked(getReadingPassage).mockResolvedValue(null);
    await expect(page("reading-none")).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("says when it can't be read, without a 404", async () => {
    vi.mocked(getReadingPassage).mockRejectedValue(new Error("down"));
    const html = await page("reading-other");
    expect(html).toContain("This passage isn’t available right now");
    expect(html).toContain('href="/reading/passages/reading-other"');
  });

  it("keeps its 404 a 404: no loading file above it", () => {
    const lab = path.join(process.cwd(), "src/app/(app)/reading");
    for (const folder of ["", "passages", "passages/[id]"]) {
      expect(existsSync(path.join(lab, folder, "loading.tsx")), folder).toBe(false);
    }
    expect(renderToStaticMarkup(ReadingNotFound())).toContain('href="/reading"');
  });
});
