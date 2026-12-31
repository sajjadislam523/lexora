import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

import { main } from "./streamed-html";
import { addTestPassages, removeTestPassages, TEST_PASSAGE } from "./test-passages";

/**
 * One Reading attempt over HTTP against a production build (P31.5): the learner finds the passage,
 * starts, saves, checks and deletes. The answer key reaches nobody before the check, in the page data
 * either, and nobody else can open, change, check or delete the attempt.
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
  fetch(`${BASE_URL}/api/reading/attempts${path}`, {
    method,
    headers: { "content-type": "application/json", origin, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const noKey = (html: string) => {
  for (const reason of TEST_PASSAGE.reasons) expect(html).not.toContain(reason);
  expect(html).not.toContain(TEST_PASSAGE.expression.sense);
  expect(html).not.toContain("Useful expressions");
};

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  await removeTestPassages(sql);
  await addTestPassages(sql);
});
afterAll(async () => {
  await removeTestPassages(sql);
  await sql.end();
});

describe("a Reading attempt from start to finish", () => {
  let id = "";

  it("finds the passage in the Reading Lab and on its own page", async () => {
    const link = `href="/reading/passages/${TEST_PASSAGE.id}"`;
    const lab = await page("/reading");
    expect(lab).toContain(link);
    noKey(lab);
    const html = await page(`/reading/passages/${TEST_PASSAGE.id}`);
    expect(html).toContain("Start an attempt");
    noKey(html);
  });

  it("refuses to start for someone signed out, or from another site", async () => {
    const body = { passageId: TEST_PASSAGE.id };
    expect((await send("POST", "", body, { cookie: "" })).status).toBe(401);
    expect((await send("POST", "", body, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("starts, saves and reopens without a word of the answer key", async () => {
    const response = await send("POST", "", { passageId: TEST_PASSAGE.id });
    expect(response.status).toBe(201);
    id = ((await response.json()) as { id: string }).id;
    const answers = { ...TEST_PASSAGE.right, door: "green" };
    expect((await send("PATCH", `/${id}`, { answers, revision: 0 })).status).toBe(200);
    const html = await page(`/reading/attempts/${id}`);
    expect(html).toContain(TEST_PASSAGE.text);
    expect(html).toContain('value="green"');
    noKey(html);
    expect(main(await page("/reading/history"))).toContain("3 of 3 answered");
  });

  it("is nobody else's to open, change, check or delete", async () => {
    expect((await get(`/reading/attempts/${id}`, other.cookie)).status).toBe(404);
    expect(await page("/reading/history", other.cookie)).not.toContain(id);
    const theirs = { cookie: other.cookie };
    const save = { answers: {}, revision: 1 };
    expect((await send("PATCH", `/${id}`, save, theirs)).status).toBe(404);
    expect((await send("POST", `/${id}/check`, { revision: 1 }, theirs)).status).toBe(404);
    expect((await send("DELETE", `/${id}`, undefined, theirs)).status).toBe(404);
  });

  it("checks once, then shows the score and every reason", async () => {
    const checked = await send("POST", `/${id}/check`, { revision: 1 });
    expect(await checked.json()).toEqual({ correctCount: 2, questionCount: 3 });
    const html = await page(`/reading/attempts/${id}`);
    expect(html).toContain("2 of 3 correct");
    for (const reason of TEST_PASSAGE.reasons) expect(html).toContain(reason);
    expect(html).toContain("Useful expressions from this passage");
    expect(html).toContain('href="/language/rely-on"');
    expect((await send("PATCH", `/${id}`, { answers: {}, revision: 1 })).status).toBe(409);
    expect(main(await page("/reading/history"))).toContain("2 of 3 correct");
  });

  it("deletes the attempt", async () => {
    expect((await send("DELETE", `/${id}`)).status).toBe(200);
    expect((await get(`/reading/attempts/${id}`)).status).toBe(404);
    expect(await page("/reading/history")).toContain("No attempts yet");
  });
});
