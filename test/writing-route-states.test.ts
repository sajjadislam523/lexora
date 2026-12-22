import { existsSync } from "node:fs";
import path from "node:path";

import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingError from "@/app/(app)/writing/error";
import WritingNotFound, { metadata } from "@/app/(app)/writing/not-found";
import { usePathname } from "next/navigation";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: vi.fn(),
}));

/**
 * The Writing Lab's own 404 and error boundary (P9.10a), both inside the shell, and the guard that
 * keeps every 404 a 404: no loading file above a page that calls `notFound()`.
 */
describe("the Writing 404", () => {
  const html = renderToStaticMarkup(WritingNotFound());

  it("is titled for the browser tab", () => {
    expect(metadata.title).toBe("Page not found");
  });

  it("has one heading that names the Writing Lab", () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>This page isn’t in your Writing Lab<\/h1>/);
  });

  it("leads to the Writing Lab and the attempt history", () => {
    expect(html).toMatch(/<a [^>]*href="\/writing"[^>]*>Go to the Writing Lab<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/writing\/history"[^>]*>See your attempt history<\/a>/);
  });

  it("isn't the global page, and isn't a failure", () => {
    expect(html).not.toContain("language item");
    expect(html).not.toContain('role="alert"');
  });
});

describe("the Writing error boundary", () => {
  const error = Object.assign(new Error("secret detail"), { digest: "d1g3st" });
  let reset: ReturnType<typeof vi.fn<() => void>>;
  let retry: ReturnType<typeof vi.fn<() => void>>;
  const render = () => renderToStaticMarkup(WritingError({ error, reset, retry }));

  beforeEach(() => {
    reset = vi.fn();
    retry = vi.fn();
    vi.mocked(usePathname).mockReset().mockReturnValue("/writing/attempts/x");
  });
  afterEach(() => vi.restoreAllMocks());

  it("says something went wrong, as an alert under one heading", () => {
    const html = render();
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Something went wrong<\/h1>/);
    expect(html).toMatch(/role="alert"/);
    expect(html).toContain("This page couldn’t be shown");
    expect(html).toMatch(/<button [^>]*type="button"[^>]*>Try again<\/button>/);
  });

  it("never shows the error's message or digest, and logs nothing", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const html = render();
    expect(html).not.toContain("secret detail");
    expect(html).not.toContain("d1g3st");
    expect(log).not.toHaveBeenCalled();
  });

  it("leads to the Writing Lab, except on the Writing Lab", () => {
    const lab = /<a [^>]*href="\/writing"[^>]*>Go to the Writing Lab<\/a>/;
    expect(render()).toMatch(lab);
    vi.mocked(usePathname).mockReturnValue("/writing");
    expect(render()).not.toMatch(lab);
  });

  it("tries again by fetching the page again, not only by re-rendering it", () => {
    const tryAgain = find(WritingError({ error, reset, retry }), "Try again");
    expect(tryAgain).toBeDefined();
    (tryAgain!.props as { onClick: () => void }).onClick();
    expect(retry).toHaveBeenCalledOnce();
    expect(reset).not.toHaveBeenCalled();
  });
});

describe("no loading file above the pages that answer 404", () => {
  const app = path.join(process.cwd(), "src/app");
  const writing = path.join(app, "(app)/writing");
  // A loading file streams the page, so its status is sent as 200 before notFound() can run
  // (ARCHITECTURE.md §11).
  const above = [
    app,
    path.join(app, "(app)"),
    writing,
    path.join(writing, "prompts"),
    path.join(writing, "prompts/[id]"),
    path.join(writing, "attempts"),
    path.join(writing, "attempts/[id]"),
  ];

  it("finds the pages where it expects them", () => {
    for (const file of ["prompts/[id]/page.tsx", "attempts/[id]/page.tsx", "not-found.tsx"]) {
      expect(existsSync(path.join(writing, file)), file).toBe(true);
    }
  });

  it.each(above.map((dir) => [path.relative(app, dir) || "src/app", dir]))(
    "has none in %s",
    (_, dir) => {
      for (const ext of ["tsx", "ts", "jsx", "js"]) {
        expect(existsSync(path.join(dir, `loading.${ext}`)), `${dir}/loading.${ext}`).toBe(false);
      }
    },
  );
});

/** The element in a tree whose own text is `text`. */
function find(node: ReactNode, text: string): React.ReactElement | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, text);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement(node)) return undefined;
  const { children } = node.props as { children?: ReactNode };
  if (children === text) return node;
  return find(children, text);
}
