import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

/**
 * Reads account email from the outbox transport (EMAIL_TRANSPORT=outbox): one JSON file per
 * message in EMAIL_OUTBOX_DIR. Shared by the integration and end-to-end tests, which run on the
 * same machine as the server they test.
 */
export type OutboxMessage = {
  file: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  sentAt: string;
};

export const OUTBOX_DIR = path.resolve(process.env.EMAIL_OUTBOX_DIR ?? ".email-outbox");

export async function emailsTo(to: string): Promise<OutboxMessage[]> {
  let files: string[];
  try {
    files = await readdir(OUTBOX_DIR);
  } catch {
    return [];
  }
  const messages: OutboxMessage[] = [];
  for (const name of files.filter((f) => f.endsWith(".json")).sort()) {
    const file = path.join(OUTBOX_DIR, name);
    try {
      const message = JSON.parse(await readFile(file, "utf8")) as Omit<OutboxMessage, "file">;
      if (message.to === to) messages.push({ ...message, file });
    } catch {
      // A message being written right now; it is read on the next poll.
    }
  }
  return messages;
}

/** Waits for the `count`-th message to an address (emails may be sent after the response). */
export async function waitForEmail(to: string, count = 1, timeout = 5_000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const messages = await emailsTo(to);
    if (messages.length >= count) return messages[count - 1]!;
    if (Date.now() > deadline) throw new Error(`No email #${count} arrived for ${to}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** The link in a message's plain-text body that goes to `pathname`. */
export function linkIn(message: OutboxMessage, pathname: "/verify-email" | "/reset-password") {
  const line = message.text.split("\n").find((l) => /^https?:\/\//.test(l.trim()));
  if (!line) throw new Error("The email has no link");
  const url = new URL(line.trim());
  if (url.pathname !== pathname)
    throw new Error(`Expected a ${pathname} link, got ${url.pathname}`);
  return url;
}

/** The token a link carries in its fragment. */
export function tokenIn(url: URL) {
  const token = new URLSearchParams(url.hash.slice(1)).get("token");
  if (!token) throw new Error("The link carries no token");
  return token;
}

/** Removes every message to any of `recipients`, reading the outbox once (P14.3). */
export async function clearEmailsTo(...recipients: string[]) {
  if (recipients.length === 0) return;
  const wanted = new Set(recipients);
  let files: string[];
  try {
    files = await readdir(OUTBOX_DIR);
  } catch {
    return;
  }
  for (const name of files.filter((f) => f.endsWith(".json"))) {
    const file = path.join(OUTBOX_DIR, name);
    try {
      const { to } = JSON.parse(await readFile(file, "utf8")) as { to?: string };
      if (to && wanted.has(to)) await rm(file, { force: true });
    } catch {
      // Being written right now, or gone already.
    }
  }
}

/**
 * Addresses test learners sign up with: `it-` (integration tests), `e2e-` (end-to-end tests),
 * and `shot-`/`probe-` (ad-hoc screenshot and probe scripts). Nobody else's mail is removed.
 */
const TEST_RECIPIENT = /^(?:it|e2e|shot|probe)-[\w.-]*@lexora\.test$/;

/**
 * Before a test run (P14.3): removes messages to test learners that are over `maxAgeMs` old. The
 * outbox is only ever added to, and every email a test waits for re-reads the whole folder, so
 * hundreds of old messages made the account-email tests time out locally. A file's name starts
 * with the time it was written; messages to anyone else, such as a developer signing up through
 * `pnpm dev`, are kept.
 */
export async function pruneTestEmails(
  dir = path.resolve(process.env.EMAIL_OUTBOX_DIR ?? ".email-outbox"),
  now = Date.now(),
  maxAgeMs = 60 * 60 * 1000,
): Promise<number> {
  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    return 0;
  }
  let removed = 0;
  for (const name of files) {
    const written = Number(/^(\d+)-.*\.json$/.exec(name)?.[1]);
    if (!Number.isFinite(written) || now - written <= maxAgeMs) continue;
    const file = path.join(dir, name);
    try {
      const { to } = JSON.parse(await readFile(file, "utf8")) as { to?: unknown };
      if (typeof to === "string" && TEST_RECIPIENT.test(to)) {
        await rm(file, { force: true });
        removed++;
      }
    } catch {
      // Unreadable: not ours to judge.
    }
  }
  return removed;
}
