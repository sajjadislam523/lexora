import "server-only";

import { z } from "zod";

const uuid = z.uuid();

/**
 * Learner rows (attempts) have UUID ids, which arrive from URLs. Anything else is "not found"
 * before any query: Postgres throws on a malformed uuid, so a page would answer 500 instead of
 * 404. Used by the Writing and Speaking attempt repositories.
 */
export function isUuid(value: string): boolean {
  return uuid.safeParse(value).success;
}
