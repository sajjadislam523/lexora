import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

import { main, shown } from "./streamed-html";

/**
 * The Writing Lab's start page over HTTP against a production build (P9.1): both tasks, an honest
 * empty state, then the learner's latest attempts, and the history of all of them (P9.9a), shown to
 * that learner only, with a delete button on each history row (P9.9c). Deleting itself is tested in
 * writing-attempts.e2e.ts: these tests only read pages. Uses the second E2E learner. The two test
 * prompts are drafts: if a run dies before removing them, a content import can still delete them
 * once their attempts are gone (the next run removes both), while a leftover published prompt would
 * make every import refuse.
 *
 * Both pages stream their rows after a skeleton (P9.10b), and timing decides whether a row arrives
 * in place or after the shell, so `main()` reads the page as the browser shows it. Checks that
 * something is absent read the whole response, which also holds the page data.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const [other, learner] = inject("learners");

const TASK_1 = "e2e-writing-task-1";
const TASK_2 = "e2e-writing-task-2";
const DRAFT_TEXT = "e2e draft text that no list may show";

async function page(path = "/writing", cookie = learner.cookie) {
  const response = await fetch(`${BASE_URL}${path}`, { headers: { cookie } });
  expect(response.status).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}

let sql: ReturnType<typeof postgres>;
let userId = "";

/** Attempts first: a prompt with attempts can't be deleted. */
async function reset() {
  await sql`delete from writing_attempts where prompt_id in ${sql([TASK_1, TASK_2])}`;
  await sql`delete from writing_prompts where id in ${sql([TASK_1, TASK_2])}`;
}

async function addAttempt(attempt: {
  prompt: string;
  hoursAgo: number;
  startedHoursAgo?: number;
  title?: string;
  words?: number;
  seconds?: number;
  status?: "draft" | "completed" | "archived";
}) {
  const { prompt, hoursAgo, title = null, words = 0, seconds = 0, status = "draft" } = attempt;
  const at = new Date(Date.now() - hoursAgo * 3_600_000);
  const startedAt = new Date(Date.now() - (attempt.startedHoursAgo ?? hoursAgo) * 3_600_000);
  await sql`insert into writing_attempts
    (user_id, prompt_id, title, draft, word_count, elapsed_seconds, status, started_at,
     completed_at, updated_at)
    values (${userId}, ${prompt}, ${title}, ${DRAFT_TEXT}, ${words}, ${seconds}, ${status},
            ${startedAt}, ${status === "completed" ? at : null}, ${at})`;
}
const rowsOf = (html: string) =>
  [...main(html).matchAll(/<li[\s\S]*?<\/li>/g)].map(([row]) =>
    row.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|"),
  );

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const [row] = await sql`select id from users where email = ${learner.email}`;
  userId = row!.id as string;
  await reset();
  await sql`insert into writing_prompts
    (id, task_type, title, prompt, instructions, topic, difficulty, minimum_words,
     suggested_minutes, visual, status, source_id, authored_by)
    values
    (${TASK_1}, 'task_1', 'E2E chart prompt', 'Prompt', 'Instructions', 'work', 'intermediate',
     150, 20, '{}'::jsonb, 'draft', 'lexora-editorial', 'e2e'),
    (${TASK_2}, 'task_2', 'E2E essay prompt', 'Prompt', 'Instructions', 'work', 'intermediate',
     250, 40, null, 'draft', 'lexora-editorial', 'e2e')`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe("writing lab", () => {
  it("shows both tasks and an honest start to a learner with no attempts", async () => {
    const html = await page();
    expect(html).toContain("<title>Writing Lab · Lexora</title>");
    const content = main(html);
    expect(content).not.toContain('data-slot="skeleton"');
    expect(content).toContain("at least 150 words. About 20 minutes.");
    expect(content).toContain("at least 250 words. About 40 minutes.");
    expect(content).not.toContain("aren’t built yet");
    expect(content).toContain("No attempts yet");
    // The empty state's own links; the task tiles above open the same two libraries.
    expect(content).toMatch(/href="\/writing\/task-1"[^>]*>Task 1 prompts</);
    expect(content).toMatch(/href="\/writing\/task-2"[^>]*>Task 2 prompts</);
    expect(content).not.toContain("Not built yet"); // the old placeholder's badge
    expect(content).not.toMatch(/preposition|collocation/i);
    // Nothing to view all of.
    expect(content).not.toContain('href="/writing/history"');
  });

  it("lists the five latest attempts, newest first, without their text", async () => {
    await addAttempt({
      prompt: TASK_2,
      hoursAgo: 24 * 9,
      startedHoursAgo: 24 * 12,
      title: "Sixth attempt",
      seconds: 2_280,
    });
    await addAttempt({ prompt: TASK_2, hoursAgo: 24 * 5 + 1, title: "Fifth attempt", words: 1 });
    await addAttempt({ prompt: TASK_2, hoursAgo: 24 * 4 + 1, title: "Fourth attempt" });
    await addAttempt({
      prompt: TASK_2,
      hoursAgo: 24 * 3 + 1,
      title: "Third attempt",
      words: 262,
      status: "completed",
    });
    await addAttempt({ prompt: TASK_2, hoursAgo: 25, title: "Second attempt", words: 180 });
    await addAttempt({ prompt: TASK_1, hoursAgo: 1 });
    await addAttempt({ prompt: TASK_2, hoursAgo: 0, title: "Put away", status: "archived" });

    const html = await page();
    expect(main(html)).not.toContain('data-slot="skeleton"');
    expect(rowsOf(html)).toEqual([
      "|E2E chart prompt|Task 1 · Nothing written yet · Edited less than a day ago|In progress|",
      "|Second attempt|E2E essay prompt|Task 2 · 180 words · Edited 1 day ago|In progress|",
      "|Third attempt|E2E essay prompt|Task 2 · 262 words · Completed 3 days ago|Completed|",
      "|Fourth attempt|E2E essay prompt|Task 2 · Nothing written yet · Edited 4 days ago|In progress|",
      "|Fifth attempt|E2E essay prompt|Task 2 · 1 word · Edited 5 days ago|In progress|",
    ]);
    for (const hidden of ["Sixth attempt", "Put away", DRAFT_TEXT, "No attempts yet"]) {
      expect(html, hidden).not.toContain(hidden);
    }
    // Deleting is on the history only (P9.9c).
    expect(main(html)).not.toContain('aria-label="Delete');
  });

  it("links each attempt to its own page, and nothing else but the libraries", async () => {
    const latest = await sql`select id from writing_attempts
      where user_id = ${userId} and status <> 'archived' order by updated_at desc limit 5`;
    const links = [...shown(await page()).matchAll(/href="(\/writing\/[^"]*)"/g)].map(
      ([, href]) => href,
    );
    expect([...new Set(links)]).toEqual([
      "/writing/task-1",
      "/writing/task-2",
      "/writing/history",
      ...latest.map(({ id }) => `/writing/attempts/${id}`),
    ]);
  });

  it("lists every attempt in the history, newest first, with its writing time and dates", async () => {
    const html = await page("/writing/history");
    expect(main(html)).not.toContain('data-slot="skeleton"');
    expect(html).toContain("<title>Writing attempt history · Lexora</title>");
    expect(rowsOf(html)).toEqual([
      "|E2E chart prompt|Task 1 · Nothing written yet · Not timed|Started less than a day ago · Edited less than a day ago|In progress|",
      "|Second attempt|E2E essay prompt|Task 2 · 180 words · Not timed|Started 1 day ago · Edited 1 day ago|In progress|",
      "|Third attempt|E2E essay prompt|Task 2 · 262 words · Not timed|Started 3 days ago · Completed 3 days ago|Completed|",
      "|Fourth attempt|E2E essay prompt|Task 2 · Nothing written yet · Not timed|Started 4 days ago · Edited 4 days ago|In progress|",
      "|Fifth attempt|E2E essay prompt|Task 2 · 1 word · Not timed|Started 5 days ago · Edited 5 days ago|In progress|",
      "|Sixth attempt|E2E essay prompt|Task 2 · Nothing written yet · Timed for 38 minutes|Started 12 days ago · Edited 9 days ago|In progress|",
    ]);
    const all = await sql`select id from writing_attempts
      where user_id = ${userId} and status <> 'archived' order by updated_at desc`;
    const opened = [...main(html).matchAll(/href="\/writing\/attempts\/([^"]+)"/g)].map(
      ([, id]) => id,
    );
    expect(opened).toEqual(all.map(({ id }) => id));
    for (const hidden of ["Put away", DRAFT_TEXT, "No attempts yet"]) {
      expect(html, hidden).not.toContain(hidden);
    }

    // A delete button on each row (P9.9c), named after its attempt; the rows above show it adds no
    // text. The list reaches the browser as page data, with no `userId` key. (The shell sends the
    // learner's own ID to every signed-in page, so checking for the value would prove nothing.)
    const deletes = [...main(html).matchAll(/<button [^>]*aria-label="(Delete “[^"]*)"[^>]*>/g)];
    expect(deletes.map(([, label]) => label)).toEqual([
      "Delete “E2E chart prompt”, started less than a day ago",
      "Delete “Second attempt”, started 1 day ago",
      "Delete “Third attempt”, started 3 days ago",
      "Delete “Fourth attempt”, started 4 days ago",
      "Delete “Fifth attempt”, started 5 days ago",
      "Delete “Sixth attempt”, started 12 days ago",
    ]);
    for (const [button] of deletes) expect(button).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain("Delete this attempt?");
    expect(html).not.toContain("userId");
  });

  it("shows a learner's attempts to nobody else", async () => {
    for (const path of ["/writing", "/writing/history"]) {
      const theirs = await page(path, other.cookie);
      expect(theirs, path).toContain("No attempts yet");
      expect(theirs, path).not.toContain("E2E chart prompt");
      expect(theirs, path).not.toContain("Second attempt");
    }
  });

  it.each(["/writing", "/writing/history"])(
    "sends a visitor whose session has ended from %s to sign in, before anything streams",
    async (path) => {
      const response = await fetch(`${BASE_URL}${path}`, {
        headers: { cookie: "lexora.session_token=made-up.value" },
        redirect: "manual",
      });
      expect(response.status).toBe(307);
      const to = new URL(response.headers.get("location")!, BASE_URL);
      expect(to.pathname).toBe("/sign-in");
      expect(to.searchParams.get("next")).toBe(path);
      expect(to.searchParams.get("reason")).toBe("session-expired");
      expect(await response.text()).not.toContain('data-slot="skeleton"');
    },
  );

  it("says which phase builds the Speaking Lab", async () => {
    const speaking = main(await page("/speaking"));
    expect(speaking).toContain("Planned for Phase 11");
    expect(speaking).not.toContain("Phase 8");
  });
});
