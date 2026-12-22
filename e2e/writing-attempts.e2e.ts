import { randomUUID } from "node:crypto";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

import { main } from "./streamed-html";
import { removeTestPrompts } from "./test-prompts";

/**
 * Starting, saving and opening Writing attempts over HTTP against a production build (P9.4): a
 * learner starts one on a published prompt, finds it on the dashboard and opens it; nobody else
 * can; the prompt's page offers to continue the latest unfinished one (P9.4b); each attempt opens
 * with its own text, in an editor until it is completed (P9.5); a save replaces only older text
 * (P9.6a), and a reload shows the last one (P9.6c); an attempt still opens once its prompt is
 * retired; and its learner can delete it (P9.9b).
 *
 * The suite adds its own prompts and removes them with their attempts (e2e/test-prompts.ts). Starting
 * and deleting share a limit of 20 a minute: these tests make 17 such requests as the learner.
 */

// The Writing 404 (P9.10a) renders in the browser from Next's error shell, and its text goes out with
// every Writing page, so the HTML proves only which not-found answered: the Writing one sets the
// title, the global one doesn't. Chrome checks that it shows inside the shell.
const WRITING_404_TITLE = "<title>Page not found · Lexora</title>";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const [learner, other] = inject("learners");

const PROMPT = "e2e-attempt-essay";
const DRAFT = "e2e-attempt-unreviewed";
const TITLE = "E2E attempt essay";
const QUESTION = "e2e question for the learner's own attempt";

let sql: ReturnType<typeof postgres>;

function get(path: string, cookie = learner.cookie) {
  return fetch(`${BASE_URL}${path}`, { headers: { cookie }, redirect: "manual" });
}
async function page(path: string, cookie = learner.cookie) {
  const response = await get(path, cookie);
  expect(response.status, path).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}
function start(promptId: string, { cookie = learner.cookie, origin = ORIGIN } = {}) {
  return fetch(`${BASE_URL}/api/writing/attempts`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, cookie },
    body: JSON.stringify({ promptId }),
  });
}
async function startedId() {
  const response = await start(PROMPT);
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

function save(id: string, body: { draft: string; revision: number }, cookie = learner.cookie) {
  return fetch(`${BASE_URL}/api/writing/attempts/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: ORIGIN, cookie },
    body: JSON.stringify(body),
  });
}

function remove(id: string, { cookie = learner.cookie, origin = ORIGIN } = {}) {
  return fetch(`${BASE_URL}/api/writing/attempts/${id}`, {
    method: "DELETE",
    headers: { origin, cookie },
  });
}

/** Stores an attempt's text but leaves its word count alone, which a real save never does. */
async function store(id: string, draft: string) {
  await sql`update writing_attempts set draft = ${draft} where id = ${id}`;
}
/** What the editor holds. The text is in Next's page data too, so this reads only the field. */
function editorText(html: string) {
  return html.match(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/)?.[1];
}

/** The line under the field that says whether the text is saved. */
function saveStatus(html: string) {
  return html.match(/<p data-slot="save-status"[\s\S]*?<\/p>/)?.[0].replace(/<[^>]+>/g, "");
}

/** The word count beside the answer, as it reads. */
function wordCount(html: string) {
  return html.match(/<p data-slot="word-count"[\s\S]*?<\/p>/)?.[0].replace(/<[^>]+>/g, "");
}

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  await removeTestPrompts(sql);
  for (const [id, title, status] of [
    [PROMPT, TITLE, "published"],
    [DRAFT, "E2E unreviewed essay", "draft"],
  ] as const) {
    await sql`insert into writing_prompts
      (id, task_type, title, prompt, instructions, topic, difficulty, minimum_words,
       suggested_minutes, visual, status, source_id, authored_by)
      values (${id}, 'task_2', ${title}, ${QUESTION}, 'Instructions', 'work', 'intermediate',
              250, 40, null, ${status}, 'lexora-editorial', 'e2e')`;
  }
});

afterAll(async () => {
  await removeTestPrompts(sql);
  await sql.end();
});

describe("writing attempts", () => {
  it("starts on a published prompt, then opens from the dashboard", async () => {
    const id = await startedId();
    const dashboard = await page("/writing");
    expect(dashboard).toMatch(new RegExp(`<a [^>]*href="/writing/attempts/${id}"[^>]*>${TITLE}<`));

    const html = await page(`/writing/attempts/${id}`);
    expect(html).toContain(`<title>Your attempt: ${TITLE} · Lexora</title>`);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${TITLE}</h1>`));
    expect(html).toContain("At least 250 words · about 40 minutes");
    expect(html).toContain("In progress");
    expect(editorText(html)).toBe("");
    expect(saveStatus(html)).toBe("Saves as you write");
  });

  it("saves the text, unless it is older than what is stored", async () => {
    const id = await startedId();
    // The longest answer, in letters that take three bytes each: the server must accept its size.
    const longest = "ক".repeat(20_000);
    expect((await save(id, { draft: longest, revision: 0 })).status).toBe(200);
    expect(editorText(await page(`/writing/attempts/${id}`))).toBe(longest);

    const saved = await save(id, { draft: "My newer answer – so far.", revision: 1 });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ revision: 2, updatedAt: expect.any(String) });

    const older = await save(id, { draft: "From a tab left open.", revision: 0 });
    expect(older.status).toBe(409);
    expect(await older.json()).toEqual({ error: "stale_revision", revision: 2 });
    const theirs = await save(id, { draft: "Not mine.", revision: 2 }, other.cookie);
    expect(theirs.status).toBe(404);

    // What a reload shows: the last saved text, and the revision the next save must carry.
    const reloaded = await get(`/writing/attempts/${id}`);
    // Never an old copy kept by the browser.
    expect(reloaded.headers.get("cache-control")).toContain("no-store");
    const html = (await reloaded.text()).replaceAll("<!-- -->", "");
    expect(editorText(html)).toBe("My newer answer – so far.");
    expect(saveStatus(html)).toBe("Saved");
    expect(html).toMatch(/initialRevision\\?":2\b/);
    // The dashboard shows the stored count, so the save must have counted the words.
    // As shown: the rows may stream after the page's shell (P9.10b).
    const dashboard = main(await page("/writing"));
    const row = dashboard.slice(dashboard.indexOf(`/writing/attempts/${id}`)).split("</li>")[0];
    expect(row).toContain("5 words");
  });

  it("opens each attempt with its own text", async () => {
    // The stored count stays 0, so the page must count the words itself.
    const drafts = new Map([
      [await startedId(), "Text of the first.\n\nIts second paragraph."],
      [await startedId(), "Text of the second."],
    ]);
    const below = ["7 words", "4 words"];
    for (const [id, draft] of drafts) await store(id, draft);
    // Both pages, so one that ignored the ID would be wrong on one of them.
    for (const [id, draft] of drafts) {
      const html = await page(`/writing/attempts/${id}`);
      expect(editorText(html)).toBe(draft);
      expect(wordCount(html)).toMatch(
        new RegExp(`^${below.shift()} · \\d+ below the minimum of 250$`),
      );
      // Only the first line: the page data, checked too, escapes line breaks.
      for (const other of drafts.values()) {
        if (other !== draft) expect(html).not.toContain(other.split("\n")[0]);
      }
    }
  });

  it("shows a completed attempt's text without an editor", async () => {
    const id = await startedId();
    await store(id, "My finished answer.");
    await sql`update writing_attempts set status = 'completed', completed_at = now()
      where id = ${id}`;
    const html = await page(`/writing/attempts/${id}`);
    expect(html).toMatch(/<p[^>]*>My finished answer\.<\/p>/);
    expect(html).toContain("This attempt can’t be changed.");
    expect(wordCount(html)).toBe("3 words · 247 below the minimum of 250");
    expect(html).not.toContain("<textarea");
  });

  it("answers 404 for anyone else's attempt, an unknown ID and a malformed one", async () => {
    const id = await startedId();
    await store(id, "Only its learner may read this.");
    for (const [path, cookie] of [
      [`/writing/attempts/${id}`, other.cookie],
      [`/writing/attempts/${randomUUID()}`, learner.cookie],
      ["/writing/attempts/not-an-id", learner.cookie],
      ["/writing/attempts/%00", learner.cookie],
    ] as const) {
      const response = await get(path, cookie);
      expect(response.status, path).toBe(404);
      const html = await response.text();
      expect(html, path).toContain(WRITING_404_TITLE);
      expect(html, path).not.toContain(TITLE);
      expect(html, path).not.toContain(QUESTION);
      expect(html, path).not.toContain("Only its learner may read this.");
    }
  });

  it("sends a visitor to sign in, and starts nothing for one", async () => {
    const id = await startedId();
    const response = await get(`/writing/attempts/${id}`, "");
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!, BASE_URL).pathname).toBe("/sign-in");
    expect(await response.text()).not.toContain(QUESTION);
    expect((await start(PROMPT, { cookie: "" })).status).toBe(401);
  });

  it("refuses another site, and a prompt that isn't published", async () => {
    expect((await start(PROMPT, { origin: "https://evil.example" })).status).toBe(403);
    expect((await start(DRAFT)).status).toBe(404);
    expect((await start("e2e-unknown")).status).toBe(404);
  });

  it("offers to continue the latest unfinished attempt, to its own learner only", async () => {
    const [first, second] = [await startedId(), await startedId()];
    const offered = async () =>
      (await page(`/writing/prompts/${PROMPT}`)).match(
        /<a [^>]*href="\/writing\/attempts\/([^"]+)"[^>]*>Continue your attempt</,
      )?.[1];
    expect(await offered()).toBe(second);
    await sql`update writing_attempts set status = 'completed', completed_at = now()
      where id = ${second}`;
    expect(await offered()).toBe(first);

    const theirs = await page(`/writing/prompts/${PROMPT}`, other.cookie);
    expect(theirs).toContain("Start an attempt");
    expect(theirs).not.toContain("Continue your attempt");
    expect(theirs).not.toContain("/writing/attempts/");
  });

  it("still opens once its prompt is retired, and only there", async () => {
    const id = await startedId();
    await sql`update writing_prompts set status = 'retired' where id = ${PROMPT}`;
    try {
      const html = await page(`/writing/attempts/${id}`);
      expect(html).toContain(QUESTION);
      expect(editorText(html)).toBe("");
      expect(html).not.toContain(`/writing/prompts/${PROMPT}`);
      expect((await get(`/writing/prompts/${PROMPT}`)).status).toBe(404);
      expect((await start(PROMPT)).status).toBe(404);
      expect(await page("/writing/task-2")).not.toContain(TITLE);
    } finally {
      await sql`update writing_prompts set status = 'published' where id = ${PROMPT}`;
    }
  });

  // Four of the learner's 20 a minute: the start, the unknown ID, the delete and its repeat.
  it("deletes an attempt for its own learner only, with its self-assessments", async () => {
    const id = await startedId();
    await store(id, "Text to delete.");
    await sql`insert into writing_assessments
      (attempt_id, user_id, task_achievement_response, coherence_cohesion, lexical_resource,
       grammar_accuracy)
      select id, user_id, 6, 6, 6, 6 from writing_attempts where id = ${id}`;

    expect((await remove(id, { origin: "https://evil.example" })).status).toBe(403);
    expect((await remove(id, { cookie: "" })).status).toBe(401);
    const theirs = await remove(id, { cookie: other.cookie });
    expect(theirs.status).toBe(404);
    expect(await theirs.json()).toEqual({ error: "not_found" });
    expect(editorText(await page(`/writing/attempts/${id}`))).toBe("Text to delete.");
    expect((await remove(randomUUID())).status).toBe(404);

    const deleted = await remove(id);
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({ deleted: true });

    const gone = await get(`/writing/attempts/${id}`);
    expect(gone.status).toBe(404);
    expect(await gone.text()).toContain(WRITING_404_TITLE);
    expect(await page("/writing/history")).not.toContain(id);
    expect(await sql`select id from writing_assessments where attempt_id = ${id}`).toHaveLength(0);
    expect((await remove(id)).status).toBe(404);
    expect((await save(id, { draft: "Too late", revision: 1 })).status).toBe(404);
  });
});
