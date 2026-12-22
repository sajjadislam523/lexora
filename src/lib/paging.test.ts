import { describe, expect, it, vi } from "vitest";

import { pageParam, readPage } from "./paging";

describe("pageParam", () => {
  it("reads a whole number from 1, and falls back to the first page", () => {
    expect(pageParam("3")).toBe(3);
    expect(pageParam(["2", "9"])).toBe(2);
    for (const value of [undefined, "", "0", "-1", "1.5", "2x", "1e3", "9999999"]) {
      expect(pageParam(value), String(value)).toBe(1);
    }
  });
});

describe("readPage", () => {
  const read = vi.fn(async ({ offset }: { limit: number; offset: number }) => [offset]);

  it("reads one page's range", async () => {
    expect(await readPage(2, 20, async () => 41, read)).toEqual({ rows: [20], page: 2, pages: 3 });
    expect(read).toHaveBeenLastCalledWith({ limit: 20, offset: 20 });
  });

  it("shows the last page for a page past the end, and one page for an empty list", async () => {
    expect(await readPage(9, 20, async () => 40, read)).toEqual({ rows: [20], page: 2, pages: 2 });
    expect(await readPage(9, 20, async () => 0, read)).toEqual({ rows: [0], page: 1, pages: 1 });
  });
});
