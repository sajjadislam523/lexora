import { randomUUID } from "node:crypto";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

import { main } from "./streamed-html";
import { TEST_ANSWER, TEST_CARD, addTestQuestions, removeTestQuestions } from "./test-questions";

/**
 * One Speaking attempt over HTTP against a production build (P11.10): the learner finds the card,
 * saves an answer with a recording's key and ratings, sees it on the Speaking Lab's page and in the
 * history, changes it and deletes it. Nobody else can open, change or delete it. The recording
 * itself is only ever in a browser: e2e/browser/speaking-journey.spec.ts records one.
 *
 * Each learner makes at most 4 of their 30 Speaking writes a minute.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const [other, learner] = inject("learners");

let sql: ReturnType<typeof postgres>;

const get = (path: string, cookie = learner.cookie) =>
  fetch(`${BASE_URL}${path}`, { headers: { cookie }, redirect: "manual" });
async function page(path: string, cookie = learner.cookie) {
  const response = await get(path, cookie);
  expect(response.status, path).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}
const send = (
  method: string,
  path: string,
  body?: unknown,
  { cookie = learner.cookie, origin = ORIGIN } = {},
) =>
  fetch(`${BASE_URL}/api/speaking/attempts${path}`, {
    method,
    headers: { "content-type": "application/json", origin, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  await removeTestQuestions(sql);
  await addTestQuestions(sql);
});
afterAll(async () => {
  await removeTestQuestions(sql);
  await sql.end();
});

describe("a Speaking attempt from start to finish", () => {
  const ratings = {
    fluencyRating: 6,
    vocabularyRating: 7,
    grammarRating: 6,
    pronunciationRating: 5,
  };
  const answer = {
    questionId: TEST_CARD.id,
    durationSeconds: 80,
    audio: { audioStorageType: "indexeddb", audioStorageKey: randomUUID() },
    ratings,
    notes: "E2E notes about pauses.",
  };
  let id = "";

  it("finds the card in the library and on its own page", async () => {
    expect(await page("/speaking/part-2")).toContain(`href="/speaking/questions/${TEST_CARD.id}"`);
    const html = await page(`/speaking/questions/${TEST_CARD.id}`);
    for (const text of [TEST_CARD.question, ...TEST_CARD.points]) expect(html).toContain(text);
  });

  it("refuses to save for someone signed out, or from another site", async () => {
    expect((await send("POST", "", answer, { cookie: "" })).status).toBe(401);
    expect((await send("POST", "", answer, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("saves the answer and shows it on its page, the Speaking Lab and the history", async () => {
    const response = await send("POST", "", answer);
    expect(response.status).toBe(201);
    const body = (await response.json()) as { id: string };
    expect(body).not.toHaveProperty("userId");
    id = body.id;

    const attempt = await page(`/speaking/attempts/${id}`);
    expect(attempt).toContain(TEST_CARD.question);
    expect(attempt).toContain(answer.notes);
    // Lexora's answer comes after the learner's own, never on the question's page (Phase 28).
    expect(attempt).toContain(TEST_ANSWER);
    expect(await page(`/speaking/questions/${TEST_CARD.id}`)).not.toContain(TEST_ANSWER);
    const link = `href="/speaking/attempts/${id}"`;
    expect(main(await page("/speaking"))).toContain(link);
    const history = main(await page("/speaking/history"));
    expect(history).toContain(link);
    expect(history).toContain("1 minute 20 seconds recorded");
    expect(history).toContain("fluency 6, vocabulary 7, grammar 6, pronunciation 5");
    // Lists never carry the notes, in the page data either.
    expect(await page("/speaking/history")).not.toContain(answer.notes);
  });

  it("is nobody else's to open, change or delete", async () => {
    expect((await get(`/speaking/attempts/${id}`, other.cookie)).status).toBe(404);
    expect(await page("/speaking/history", other.cookie)).not.toContain(id);
    const theirs = { cookie: other.cookie };
    expect((await send("PATCH", `/${id}`, { notes: "Mine now" }, theirs)).status).toBe(404);
    expect((await send("DELETE", `/${id}`, undefined, theirs)).status).toBe(404);
    expect(await page(`/speaking/attempts/${id}`)).toContain(answer.notes);
  });

  it("changes the assessment, then deletes the attempt", async () => {
    const changed = { ratings: { ...ratings, fluencyRating: 7 }, notes: "E2E calmer." };
    expect((await send("PATCH", `/${id}`, changed)).status).toBe(200);
    expect(main(await page("/speaking/history"))).toContain("Your estimates: fluency 7");
    expect((await send("DELETE", `/${id}`)).status).toBe(200);
    expect((await get(`/speaking/attempts/${id}`)).status).toBe(404);
    expect(await page("/speaking/history")).toContain("No attempts yet");
  });
});
