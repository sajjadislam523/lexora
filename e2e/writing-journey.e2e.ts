import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

import { main } from "./streamed-html";
import { TEST_MODEL_ANSWER, TEST_PROMPTS, addTestPrompts, removeTestPrompts } from "./test-prompts";
import { WRITING_404_TITLE, editorText, saveStatus, wordCount } from "./writing-html";

/**
 * One Writing attempt from start to reopening, over HTTP only, against a production build (P9.11): a
 * learner starts it on a published prompt, saves, reloads, saves again, then finds it in the history
 * and follows that link back to the latest text; the dashboard and the prompt's page offer it too.
 * Nobody else can open or save it. Then (P10.10) the learner checks the text, assesses it, finds the
 * published model answer and completes the attempt, which takes no more saves and shows in the
 * history with the estimate. It runs once on a Task 1 prompt, whose page draws the chart, and once
 * on a Task 2 prompt.
 *
 * Runs as the second E2E learner, because writing-attempts.e2e.ts uses 17 of the first learner's 20
 * starts and deletes a minute, and files may share a minute. Requests counted against the limits:
 * the learner makes 6 attempt writes of their 20 a minute (a start, an assessment and a completion
 * per task), 2 checks of 20 and 6 saves of 60 (one refused per task), the first learner 2 saves (one
 * refused per task); writing-attempts.e2e.ts adds one refused save and delete of the learner's;
 * refusals for another site or no session come first and count
 * for nobody. No SQL touches an attempt, apart from the cleanup that removes the test prompts.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const [other, learner] = inject("learners");

let sql: ReturnType<typeof postgres>;

function get(path: string, cookie = learner.cookie) {
  return fetch(`${BASE_URL}${path}`, { headers: { cookie }, redirect: "manual" });
}
async function page(path: string, cookie = learner.cookie) {
  const response = await get(path, cookie);
  expect(response.status, path).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}

function post(path: string, body: unknown) {
  return fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN, cookie: learner.cookie },
    body: JSON.stringify(body),
  });
}
/** What the start button sends: the prompt only, no title. */
const start = (promptId: string) => post("/api/writing/attempts", { promptId });

/** Three uses of one linker and four of one word, on content every database has. */
const CHECKED =
  "However, sleep matters. However, sleep is short. However, sleep heals. People need sleep.";
type Found = {
  occurrences: { start: number; end: number; text: string }[];
  suggestions: { term: string; href: string }[];
};

function save(
  id: string,
  body: { draft: string; revision: number; elapsedSeconds?: number },
  { cookie = learner.cookie, origin = ORIGIN } = {},
) {
  return fetch(`${BASE_URL}/api/writing/attempts/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", origin, cookie },
    body: JSON.stringify(body),
  });
}

/** The list row that links to the attempt, read as the browser shows it. */
function rowOf(html: string, id: string) {
  const rows = [...main(html).matchAll(/<li\b[\s\S]*?<\/li>/g)].map(([li]) => li);
  return rows.find((li) => li.includes(`href="/writing/attempts/${id}"`)) ?? "";
}
/** A row's text as `|text|text|`. */
const textOf = (row: string) => row.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");

const CONTINUE = /<a [^>]*href="\/writing\/attempts\/([^"]+)"[^>]*>Continue your attempt</;

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  await removeTestPrompts(sql);
  await addTestPrompts(sql);
});

afterAll(async () => {
  await removeTestPrompts(sql);
  await sql.end();
});

const JOURNEYS = [
  {
    ...TEST_PROMPTS.task1,
    task: "Task 1",
    criterion: "Task Achievement",
    first: "The chart shows waiting times.",
    second: "The chart shows waiting times.\n\nThey fell from 30 to 12 minutes.",
    words: 12,
  },
  {
    ...TEST_PROMPTS.task2,
    task: "Task 2",
    criterion: "Task Response",
    first: "Some people work from home.",
    // A spaced dash isn't a word.
    second: "Some people work from home.\n\nOthers prefer an office – for now.",
    words: 11,
  },
];

describe("a learner's Writing attempt over HTTP", () => {
  it.each(JOURNEYS)(
    "is started, saved, reopened, checked, assessed and completed on the $task prompt",
    async (journey) => {
      const { id: promptId, title, question, minimumWords, suggestedMinutes } = journey;
      const promptPage = await page(`/writing/prompts/${promptId}`);
      expect(promptPage).toMatch(/<button[^>]*>Start an attempt<\/button>/);
      expect(promptPage).not.toContain("Continue your attempt");

      // Started as the button does.
      const started = await start(promptId);
      expect(started.status).toBe(201);
      const attempt = (await started.json()) as { id: string };
      expect(attempt).toStrictEqual({
        id: expect.any(String),
        promptId,
        title: null,
        status: "draft",
        revision: 0,
        startedAt: expect.any(String),
      });
      const path = `/writing/attempts/${attempt.id}`;

      const opened = await page(path);
      expect(opened).toContain(`<title>Your attempt: ${title} · Lexora</title>`);
      expect(opened).toContain(question);
      expect(opened).toContain(
        `At least ${minimumWords} words · about ${suggestedMinutes} minutes`,
      );
      expect(editorText(opened)).toBe("");
      expect(saveStatus(opened)).toBe("Saves as you write");
      expect(opened).toMatch(/initialRevision\\?":0\b/);
      if ("chartTitle" in journey) {
        // The chart is drawn in the page, not only sent in its data.
        const figure = opened.match(/<figure\b[\s\S]*?<\/figure>/)?.[0] ?? "";
        expect(figure).toContain(journey.chartTitle);
        expect(opened).toContain('aria-label="Line graph: ');
      } else {
        expect(opened).not.toContain("<figure");
      }

      // Saved with the time the timer ran, then reloaded.
      const saved = await save(attempt.id, {
        draft: journey.first,
        revision: 0,
        elapsedSeconds: 65,
      });
      expect(saved.status).toBe(200);
      expect(await saved.json()).toEqual({ revision: 1, updatedAt: expect.any(String) });
      const reloaded = await get(path);
      expect(reloaded.headers.get("cache-control")).toContain("no-store");
      const html = (await reloaded.text()).replaceAll("<!-- -->", "");
      expect(editorText(html)).toBe(journey.first);
      expect(saveStatus(html)).toBe("Saved");
      expect(html).toMatch(/initialRevision\\?":1\b/);
      expect(html).toMatch(/initialElapsedSeconds\\?":65\b/);
      expect(wordCount(html)).toBe(
        `5 words · ${minimumWords - 5} below the minimum of ${minimumWords}`,
      );

      const again = await save(attempt.id, {
        draft: journey.second,
        revision: 1,
        elapsedSeconds: 190,
      });
      expect(again.status).toBe(200);
      expect(await again.json()).toEqual({ revision: 2, updatedAt: expect.any(String) });

      // Reopened through the history's own link.
      const history = await page("/writing/history");
      expect(main(history)).not.toContain('data-slot="skeleton"');
      const row = rowOf(history, attempt.id);
      expect(textOf(row)).toBe(
        `|${title}|${journey.task} · ${journey.words} words · Timed for 3 minutes|Started less than a day ago · Edited less than a day ago|In progress|`,
      );
      const link = row.match(/<a [^>]*href="([^"]+)"/)?.[1];
      expect(link).toBe(path);
      const reopened = await page(link!);
      // The page data escapes line breaks, so a match in the field is the field's.
      expect(editorText(reopened)).toBe(journey.second);
      expect(reopened).toMatch(/initialRevision\\?":2\b/);
      expect(reopened).toMatch(/initialElapsedSeconds\\?":190\b/);
      expect(wordCount(reopened)).toBe(
        `${journey.words} words · ${minimumWords - journey.words} below the minimum of ${minimumWords}`,
      );

      // Offered again from the dashboard and the prompt's page.
      expect(textOf(rowOf(await page("/writing"), attempt.id))).toBe(
        `|${title}|${journey.task} · ${journey.words} words · Edited less than a day ago|In progress|`,
      );
      expect((await page(`/writing/prompts/${promptId}`)).match(CONTINUE)?.[1]).toBe(attempt.id);

      // Nobody else can open or save it.
      const theirs = await get(path, other.cookie);
      expect(theirs.status).toBe(404);
      const theirHtml = await theirs.text();
      expect(theirHtml).toContain(WRITING_404_TITLE);
      for (const line of journey.second.split("\n\n")) expect(theirHtml).not.toContain(line);
      const theirSave = await save(
        attempt.id,
        { draft: "Not mine.", revision: 2 },
        { cookie: other.cookie },
      );
      expect(theirSave.status).toBe(404);
      expect(await theirSave.json()).toEqual({ error: "not_found" });
      const crossSite = await save(
        attempt.id,
        { draft: "From another site.", revision: 2 },
        { origin: "https://evil.example" },
      );
      expect(crossSite.status).toBe(403);
      expect(await crossSite.json()).toEqual({ error: "forbidden" });
      const visitor = await save(attempt.id, { draft: "No session.", revision: 2 }, { cookie: "" });
      expect(visitor.status).toBe(401);
      expect(await visitor.json()).toEqual({ error: "unauthenticated" });

      const unchanged = await page(path);
      expect(editorText(unchanged)).toBe(journey.second);
      expect(unchanged).toMatch(/initialRevision\\?":2\b/);
      expect(await page("/writing/history", other.cookie)).not.toContain(attempt.id);

      // A text is checked, and a suggestion's page opens.
      const checked = await post("/api/writing/analyze", { text: CHECKED });
      expect(checked.status).toBe(200);
      const { linkers, repeated } = (await checked.json()) as {
        linkers: (Found & { headword: string; overused: boolean })[];
        repeated: (Found & { label: string })[];
      };
      expect(linkers).toMatchObject([{ headword: "however", overused: true }]);
      expect(repeated).toMatchObject([{ label: "sleep" }]);
      expect(linkers[0]!.occurrences).toHaveLength(3);
      expect(repeated[0]!.occurrences).toHaveLength(4);
      for (const place of [...linkers[0]!.occurrences, ...repeated[0]!.occurrences]) {
        expect(CHECKED.slice(place.start, place.end)).toBe(place.text);
      }
      const wrong = "They depend of rain.";
      const flawed = await post("/api/writing/analyze", { text: wrong });
      const { mistakes } = (await flawed.json()) as {
        mistakes: (Pick<Found, "occurrences"> & { headword: string; href: string })[];
      };
      expect(mistakes).toMatchObject([
        { headword: "depend on", occurrences: [{ start: 5, end: 14, text: "depend of" }] },
      ]);
      expect(await page(mistakes[0]!.href)).toContain("depend on");
      const [suggestion] = linkers[0]!.suggestions;
      expect(await page(suggestion!.href)).toContain(suggestion!.term);

      // The model answer is there to read, closed.
      expect(unchanged).toContain("Check my writing");
      const sections = main(unchanged);
      const answer = sections.match(
        /<details\b[^>]*>(?:(?!<\/details>)[\s\S])*E2E model answer/,
      )?.[0];
      expect(answer).toContain("Lexora’s estimate: band 7.5");
      expect(answer).toContain(TEST_MODEL_ANSWER.intro);
      expect(sections).toContain(TEST_MODEL_ANSWER.text);
      expect(sections).not.toMatch(/<details\b[^>]*\bopen\b/);

      // Assessed, then completed: no more text is taken.
      const assessed = await post(`/api/writing/attempts/${attempt.id}/assessments`, {
        taskAchievementResponse: 6,
        coherenceCohesion: 7,
        lexicalResource: 5,
        grammarAccuracy: 6,
        notes: "E2E notes.",
      });
      expect(assessed.status).toBe(201);
      const completed = await post(`/api/writing/attempts/${attempt.id}/complete`, {
        elapsedSeconds: 250,
      });
      expect(completed.status).toBe(200);
      expect(await completed.json()).toMatchObject({ status: "completed", revision: 2 });
      const late = await save(attempt.id, { draft: "Too late.", revision: 2 });
      expect(late.status).toBe(409);
      expect(await late.json()).toEqual({ error: "attempt_finished" });

      const finished = main(await page(path));
      expect(finished).not.toContain('id="answer"');
      for (const line of journey.second.split("\n\n")) expect(finished).toContain(line);
      expect(finished).not.toContain("Too late.");
      expect(finished).toContain("Timed for 4 minutes");
      expect(finished).toContain("E2E notes.");
      expect(textOf(rowOf(await page("/writing/history"), attempt.id))).toBe(
        `|${title}|${journey.task} · ${journey.words} words · Timed for 4 minutes|Started less than a day ago · Completed less than a day ago|Your latest estimate, less than a day ago: ${journey.criterion} 6 · Coherence and Cohesion 7 · Lexical Resource 5 · Grammatical Range and Accuracy 6|Completed|`,
      );
    },
  );
});
