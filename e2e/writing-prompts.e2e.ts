import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

import { TOPIC_LABEL } from "../src/language/filter-labels";
import { TOPICS, type Topic } from "../src/language/schema/vocabulary";

import { ESSAY_TYPE_LABEL } from "../src/writing/labels";
import { ESSAY_TYPES, type EssayType } from "../src/writing/schema/vocabulary";

import { removeTestPrompts } from "./test-prompts";
import { WRITING_404_TITLE } from "./writing-html";

/**
 * The prompt libraries and the prompt page over HTTP against a production build (P9.2a, P9.3b). Each
 * task lists its published prompts, filters them by topic, and Task 2 by essay type (P18.3), at one
 * URL per view, and never sends a draft, a retired prompt or a chart's data. A published prompt's page shows its question and chart;
 * any other ID is a 404. The suite adds its own prompts and removes them (e2e/test-prompts.ts);
 * counts are compared with the database, so real published prompts don't break it.
 */

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const [learner] = inject("learners");

const CHART_DATA = "e2e chart data that no list may send";
const QUESTION = "e2e question that no list may send";
const PROMPTS = [
  { id: "e2e-t1-health", task: "task_1", title: "E2E clinics", topic: "health", visual: "line" },
  { id: "e2e-t1-work", task: "task_1", title: "E2E offices", topic: "work", visual: "process" },
  { id: "e2e-t1-draft", task: "task_1", title: "E2E unreviewed", topic: "health", visual: "bar" },
  { id: "e2e-t1-retired", task: "task_1", title: "E2E withdrawn", topic: "health", visual: "bar" },
  { id: "e2e-t2-health", task: "task_2", title: "E2E sleep essay", topic: "health", visual: null },
  // As stored before migration 0012: no essay type until the next import.
  { id: "e2e-t2-untyped", task: "task_2", title: "E2E untyped essay", topic: "work", visual: null },
] as const;
const essayTypeOf = (id: string) => (id === "e2e-t2-health" ? "opinion" : null);
/** A complete chart for the one Task 1 page that is opened; the other visuals are only listed. */
const CHART = {
  kind: "line",
  title: CHART_DATA,
  text_alternative: "Waits fell from 30 to 12 minutes.",
  category_axis: { label: "Year", categories: ["2010", "2015", "2020"] },
  value_axis: { label: "Average wait", unit: "minutes" },
  series: [{ id: "clinics", label: "Clinics", values: [30, 21, 12] }],
};
const statusOf = (id: string) =>
  id.endsWith("draft") ? "draft" : id.endsWith("retired") ? "retired" : "published";

function get(path: string) {
  return fetch(`${BASE_URL}${path}`, {
    headers: { cookie: learner.cookie },
    redirect: "manual",
  });
}
async function page(path: string) {
  const response = await get(path);
  expect(response.status, path).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}

/** A filter row as `{ "All": "12", "Health": "3" }`. */
function filters(html: string, name = "Filter by topic") {
  const nav = html.match(new RegExp(`<nav aria-label="${name}">[\\s\\S]*?</nav>`))![0];
  const chips = [...nav.matchAll(/<a [\s\S]*?<\/a>/g)].map(([chip]) =>
    chip
      .replace(/<[^>]+>/g, "|")
      .split("|")
      .filter((part) => part && part !== ", "),
  );
  return Object.fromEntries(chips) as Record<string, string>;
}

let sql: ReturnType<typeof postgres>;

/** Published prompts per topic, read from the database. */
async function published(task: string) {
  const rows = await sql`select topic, count(*)::int as n from writing_prompts
                         where task_type = ${task} and status = 'published' group by topic`;
  return new Map(rows.map((row) => [row.topic as Topic, row.n as number]));
}

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  await removeTestPrompts(sql);
  for (const { id, task, title, topic, visual } of PROMPTS) {
    await sql`insert into writing_prompts
      (id, task_type, essay_type, title, prompt, instructions, topic, difficulty, minimum_words,
       suggested_minutes, visual, status, source_id, authored_by)
      values (${id}, ${task}, ${essayTypeOf(id)}, ${title}, ${QUESTION}, 'Instructions', ${topic}, 'intermediate',
              ${task === "task_1" ? 150 : 250}, ${task === "task_1" ? 20 : 40},
              ${visual ? sql.json(visual === "line" ? CHART : { kind: visual, title: CHART_DATA }) : null},
              ${statusOf(id)}, 'lexora-editorial', 'e2e')`;
  }
});

afterAll(async () => {
  await removeTestPrompts(sql);
  await sql.end();
});

describe("writing prompt libraries", () => {
  it("lists each task's own published prompts with what they ask for", async () => {
    const one = await page("/writing/task-1");
    expect(one).toContain("<title>Writing Task 1 prompts · Lexora</title>");
    expect(one).toMatch(/<h1[^>]*>Writing Task 1<\/h1>/);
    expect(one).toMatch(/<h2[^>]*><a [^>]*>E2E clinics<\/a><\/h2>/);
    expect(one).toContain("Line graph · Health · Intermediate");
    expect(one).toContain("At least 150 words · about 20 minutes");
    expect(one).toContain("Process diagram · Work and careers · Intermediate");
    expect(one).not.toContain("E2E sleep essay");

    const two = await page("/writing/task-2");
    expect(two).toContain("<title>Writing Task 2 prompts · Lexora</title>");
    expect(two).toMatch(/<h2[^>]*><a [^>]*>E2E sleep essay<\/a><\/h2>/);
    expect(two).toContain("At least 250 words · about 40 minutes");
    expect(two).not.toContain("E2E clinics");
  });

  it("filters by topic", async () => {
    const health = await page("/writing/task-1?topic=health");
    expect(health).toContain("E2E clinics");
    expect(health).not.toContain("E2E offices");
    expect(health).toMatch(/aria-current="page"[^>]*href="\/writing\/task-1\?topic=health"/);
  });

  it("filters Task 2 by essay type, alone and with a topic", async () => {
    const opinion = await page("/writing/task-2?type=opinion");
    expect(opinion).toContain("E2E sleep essay");
    expect(opinion).toContain("Opinion · Health · Intermediate");
    expect(opinion).not.toContain("E2E untyped essay");

    const both = await page("/writing/task-2?type=opinion&topic=health");
    expect(both).toContain("E2E sleep essay");
    const current = [...both.matchAll(/aria-current="page"[^>]*href="(\/writing\/task-2[^"]*)"/g)];
    expect(current.map(([, href]) => href)).toEqual(
      Array(2).fill("/writing/task-2?type=opinion&amp;topic=health"),
    );
    expect(await page("/writing/task-1")).not.toContain("Filter by essay type");
  });

  it("counts each essay type's published prompts, within the chosen topic", async () => {
    for (const topic of [null, "health"] as const) {
      const rows = await sql<{ type: EssayType | null; n: number }[]>`
        select essay_type as type, count(*)::int as n from writing_prompts
          where task_type = 'task_2' and status = 'published'
            ${topic ? sql`and topic = ${topic}` : sql``} group by essay_type`;
      const expected: Record<string, string> = {
        "All types": String(rows.reduce((sum, row) => sum + row.n, 0)),
      };
      for (const { type, n } of rows) if (type) expected[ESSAY_TYPE_LABEL[type]] = String(n);
      const html = await page(`/writing/task-2${topic ? `?topic=${topic}` : ""}`);
      expect(filters(html, "Filter by essay type")).toEqual(expected);
    }
  });

  it("still lists and opens a prompt that has no essay type yet", async () => {
    expect(await page("/writing/task-2")).toContain("E2E untyped essay");
    expect(await page("/writing/prompts/e2e-t2-untyped")).toContain(
      ">Work and careers · Intermediate<",
    );
  });

  it("says when no prompt matches both filters", async () => {
    const rows = await sql`select distinct essay_type || ' ' || topic as pair from writing_prompts
                           where task_type = 'task_2' and status = 'published'`;
    const pairs = new Set(rows.map((row) => row.pair as string));
    const [type, topic] = ESSAY_TYPES.flatMap((t) =>
      TOPICS.map((other) => [t, other] as const),
    ).find(([t, other]) => !pairs.has(`${t} ${other}`))!;
    const html = await page(`/writing/task-2?type=${type.replace("_", "-")}&topic=${topic}`);
    expect(html).toContain(
      `No Task 2 “${ESSAY_TYPE_LABEL[type]}” prompts about “${TOPIC_LABEL[topic]}” yet.`,
    );
    expect(html).toMatch(/href="\/writing\/task-2"[^>]*>Show all</);
  });

  it.each(["task_1", "task_2"] as const)("counts only published prompts (%s)", async (task) => {
    const counts = await published(task);
    const expected: Record<string, string> = {
      All: String([...counts.values()].reduce((sum, n) => sum + n, 0)),
    };
    for (const [topic, n] of counts) expected[TOPIC_LABEL[topic]] = String(n);
    expect(filters(await page(`/writing/${task.replace("_", "-")}`))).toEqual(expected);
  });

  it("never sends a draft, a retired prompt, the question or the chart's data", async () => {
    for (const path of ["/writing/task-1", "/writing/task-1?topic=health", "/writing/task-2"]) {
      const html = await page(path); // the whole response, streamed data included
      for (const hidden of ["E2E unreviewed", "E2E withdrawn", CHART_DATA, QUESTION]) {
        expect(html, `${path}: ${hidden}`).not.toContain(hidden);
      }
      expect(html).not.toContain('data-slot="draft-badge"');
    }
  });

  it("says when a topic has no prompts, and offers them all", async () => {
    const counts = await published("task_1");
    const empty = TOPICS.find((topic) => !counts.has(topic));
    if (!empty) return; // every topic has a published prompt: the unit tests cover this state
    const html = await page(`/writing/task-1?topic=${empty}`);
    expect(html).toContain(`No Task 1 prompts about “${TOPIC_LABEL[empty]}” yet.`);
    expect(html).toMatch(/href="\/writing\/task-1"[^>]*>Show all</);
    expect(filters(html)[TOPIC_LABEL[empty]]).toBe("0");
  });

  it.each([
    ["/writing/task-1?topic=cooking", "/writing/task-1"],
    ["/writing/task-1?topic=", "/writing/task-1"],
    ["/writing/task-1?topic=health&topic=work", "/writing/task-1?topic=health"],
    ["/writing/task-2?topic=health&page=2", "/writing/task-2?topic=health"],
    ["/writing/task-2?topic=health&type=opinion", "/writing/task-2?type=opinion&topic=health"],
    ["/writing/task-2?type=argument&topic=health", "/writing/task-2?topic=health"],
    ["/writing/task-2?type=opinion&type=two-part", "/writing/task-2?type=opinion"],
    ["/writing/task-2?type=benefits_drawbacks", "/writing/task-2"],
    ["/writing/task-1?type=opinion&topic=health", "/writing/task-1?topic=health"],
  ])("gives each view one address: %s", async (path, canonical) => {
    const response = await get(path);
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!, BASE_URL).href).toBe(
      new URL(canonical, BASE_URL).href,
    );
  });

  it("links each card to its prompt, and has no third task", async () => {
    const html = await page("/writing/task-1");
    expect(html).toMatch(/<a [^>]*href="\/writing\/prompts\/e2e-t1-health"[^>]*>E2E clinics<\/a>/);
    expect(html).not.toContain("built yet");
    // No Writing route matches it, so the Writing Lab's own 404 answers (P13.5).
    const third = await get("/writing/task-3");
    expect(third.status).toBe(404);
    expect(await third.text()).toContain(WRITING_404_TITLE);
  });
});

describe("a writing prompt's page", () => {
  it("shows a Task 1 prompt with its question, length and chart", async () => {
    const html = await page("/writing/prompts/e2e-t1-health");
    expect(html).toContain("<title>E2E clinics · Lexora</title>");
    expect(html).toMatch(/<h1[^>]*>E2E clinics<\/h1>/);
    expect(html).toContain(QUESTION);
    expect(html).toContain("Line graph · Health · Intermediate");
    expect(html).toContain("At least 150 words · about 20 minutes");
    expect(html).toMatch(new RegExp(`<figure[\\s\\S]*${CHART_DATA}[\\s\\S]*</figure>`));
    expect(html).toContain('aria-label="Line graph: ');
    expect(html).toMatch(/<button[^>]*>Start an attempt<\/button>/);
    expect(html).not.toContain("isn’t built yet");
    expect(html).not.toContain('data-slot="draft-badge"');
  });

  it("shows a Task 2 prompt without a figure", async () => {
    const html = await page("/writing/prompts/e2e-t2-health");
    expect(html).toContain(QUESTION);
    expect(html).toContain("At least 250 words · about 40 minutes");
    expect(html).not.toContain("<figure");
  });

  it.each(["e2e-t1-draft", "e2e-t1-retired", "e2e-unknown", "E2E-T1-HEALTH", "%00"])(
    "answers 404 for %s, with nothing about a prompt",
    async (id) => {
      const response = await get(`/writing/prompts/${id}`);
      expect(response.status).toBe(404);
      const html = await response.text();
      expect(html).toContain(WRITING_404_TITLE);
      for (const hidden of ["E2E unreviewed", "E2E withdrawn", CHART_DATA, QUESTION]) {
        expect(html, hidden).not.toContain(hidden);
      }
    },
  );

  it.each([
    ["no cookie", ""],
    ["a cookie for no session", "lexora.session_token=made-up.value"],
  ])("sends a visitor with %s to sign in, without the question", async (_, cookie) => {
    const response = await fetch(`${BASE_URL}/writing/prompts/e2e-t1-health`, {
      headers: { cookie },
      redirect: "manual",
    });
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!, BASE_URL).pathname).toBe("/sign-in");
    const body = await response.text();
    for (const hidden of ["E2E clinics", CHART_DATA, QUESTION]) expect(body).not.toContain(hidden);
  });
});
