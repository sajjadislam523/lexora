import "server-only";

import type { ContentStatus } from "@/language/schema/vocabulary";
import { serverEnv, type ServerEnv } from "@/server/env";

/**
 * Local draft preview (.devloop/SPEC.md → Local draft preview). Writing prompts, model answers and
 * Speaking questions still marked `status: draft` are imported into every database, so every read
 * of them filters with `visibleContentStatuses(includeDrafts)`. Drafts are shown, each labelled
 * with `DraftBadge`, only on a developer's machine.
 *
 * Read functions take `includeDrafts` explicitly, as repositories take the user id; server pages
 * pass `showDrafts()`. Language content has no draft preview.
 */

export type DraftPreviewEnv = Pick<ServerEnv, "NODE_ENV" | "LEXORA_SHOW_DRAFTS" | "VERCEL">;

/**
 * Whether drafts are shown. All four must hold, so anything else ignores the flag:
 *
 * 1. the runtime `NODE_ENV` is `development`;
 * 2. `LEXORA_SHOW_DRAFTS` is exactly `"1"`;
 * 3. `VERCEL` is unset (Vercel sets it on every build and deployment);
 * 4. `buildNodeEnv`, the `NODE_ENV` the bundler inlined, is `development`. `next build` always
 *    inlines `"production"`, so no production build can show drafts, even when started with
 *    `NODE_ENV=development` (which `next start` only warns about). Outside Next (scripts, tests)
 *    it is whatever the process has, never `development` under Vitest.
 */
export function draftPreviewEnabled(
  env: DraftPreviewEnv,
  buildNodeEnv: string | undefined,
): boolean {
  return (
    buildNodeEnv === "development" &&
    env.NODE_ENV === "development" &&
    env.LEXORA_SHOW_DRAFTS === "1" &&
    env.VERCEL === undefined
  );
}

/**
 * The decision for this process. `process.env.NODE_ENV` must stay written out literally, so Next's
 * define replaces it at build time (next/dist/build/define-env.js). Don't move this check into
 * `serverEnv()`: its `NODE_ENV` is the runtime value, which defaults to development when unset.
 */
export function showDrafts(): boolean {
  return draftPreviewEnabled(serverEnv(), process.env.NODE_ENV);
}

const PUBLISHED_ONLY = ["published"] as const satisfies readonly ContentStatus[];
const WITH_DRAFTS = ["published", "draft"] as const satisfies readonly ContentStatus[];

/**
 * The statuses a Writing or Speaking read may return: `inArray(table.status, …)`. Retired content
 * is never shown; drafts only when the caller passes `includeDrafts` (pages: `showDrafts()`).
 */
export function visibleContentStatuses(includeDrafts: boolean): readonly ContentStatus[] {
  return includeDrafts ? WITH_DRAFTS : PUBLISHED_ONLY;
}
