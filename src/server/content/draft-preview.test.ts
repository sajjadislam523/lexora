import { afterEach, describe, expect, it, vi } from "vitest";

import nextConfig from "../../../next.config";

import { draftPreviewEnabled, visibleContentStatuses, type DraftPreviewEnv } from "./draft-preview";

const on: DraftPreviewEnv = { NODE_ENV: "development", LEXORA_SHOW_DRAFTS: "1", VERCEL: undefined };

describe("draftPreviewEnabled", () => {
  // The SPEC's three conditions, every combination, under `next dev`.
  const cases = (["development", "production"] as const).flatMap((nodeEnv) =>
    (["1", undefined] as const).flatMap((flag) =>
      ([undefined, "1"] as const).map((vercel) => ({ nodeEnv, flag, vercel })),
    ),
  );

  it.each(cases)(
    "NODE_ENV=$nodeEnv, LEXORA_SHOW_DRAFTS=$flag, VERCEL=$vercel",
    ({ nodeEnv, flag, vercel }) => {
      const env = { NODE_ENV: nodeEnv, LEXORA_SHOW_DRAFTS: flag, VERCEL: vercel };
      const expected = nodeEnv === "development" && flag === "1" && vercel === undefined;
      expect(draftPreviewEnabled(env, "development")).toBe(expected);
    },
  );

  it("is off under the test runner", () => {
    expect(draftPreviewEnabled({ ...on, NODE_ENV: "test" }, "development")).toBe(false);
  });

  it.each(["true", "yes", "0", "", " 1", "1 "])('ignores LEXORA_SHOW_DRAFTS="%s"', (flag) => {
    expect(draftPreviewEnabled({ ...on, LEXORA_SHOW_DRAFTS: flag }, "development")).toBe(false);
  });

  it("is off whenever VERCEL is set, even to an empty string", () => {
    expect(draftPreviewEnabled({ ...on, VERCEL: "" }, "development")).toBe(false);
  });

  it("ignores the flag in a production build", () => {
    // `next build` inlines "production"; scripts and tests run with "test" or nothing.
    for (const build of ["production", "test", undefined]) {
      expect(draftPreviewEnabled(on, build)).toBe(false);
    }
    // `pnpm build && pnpm start` with the flag in .env.local.
    expect(draftPreviewEnabled({ ...on, NODE_ENV: "production" }, "production")).toBe(false);
  });

  it("relies on next.config.ts never allowing development builds", () => {
    // With allowDevelopmentBuild, `next build` would inline "development" and the build-time
    // guard above would no longer hold.
    const experimental = nextConfig.experimental as { allowDevelopmentBuild?: boolean } | undefined;
    expect(experimental?.allowDevelopmentBuild).not.toBe(true);
  });
});

describe("showDrafts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function showDraftsWith(values: Record<string, string | undefined>) {
    const safe: Record<string, string | undefined> = {
      DATABASE_URL: "postgres://lexora@localhost:5432/lexora",
      BETTER_AUTH_SECRET: "x".repeat(32),
      BETTER_AUTH_URL: "http://localhost:3000",
      EMAIL_TRANSPORT: "outbox",
      VERCEL_ENV: undefined,
      VERCEL: undefined,
      ...values,
    };
    for (const [name, value] of Object.entries(safe)) vi.stubEnv(name, value);
    vi.resetModules();
    const { showDrafts } = await import("./draft-preview");
    return showDrafts();
  }

  it("reads the decision from the validated environment", async () => {
    expect(await showDraftsWith({ NODE_ENV: "development", LEXORA_SHOW_DRAFTS: "1" })).toBe(true);
  });

  it.each([
    { NODE_ENV: "production", LEXORA_SHOW_DRAFTS: "1" },
    { NODE_ENV: "test", LEXORA_SHOW_DRAFTS: "1" },
    { NODE_ENV: "development", LEXORA_SHOW_DRAFTS: "1", VERCEL: "1" },
  ])("stays off for %o", async (values) => {
    expect(await showDraftsWith(values)).toBe(false);
  });
});

describe("visibleContentStatuses", () => {
  it("shows published content, and drafts only when asked; never retired content", () => {
    expect(visibleContentStatuses(false)).toEqual(["published"]);
    expect(visibleContentStatuses(true)).toEqual(["published", "draft"]);
    for (const includeDrafts of [false, true]) {
      expect(visibleContentStatuses(includeDrafts)).not.toContain("retired");
    }
  });
});
