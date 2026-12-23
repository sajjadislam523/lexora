import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

/**
 * Mistake-focused practice over HTTP against a production build (Phase 7.5, decision #96): the
 * same mistake twice, then, once the meaning is due, Practice re-asks it where it was last made,
 * with a neutral reason Home repeats; the server accepts only that exercise; two correct answers
 * resolve it and the card goes back to its rotation. Uses the second E2E learner; time moves by
 * making the card due, never by waiting.
 *
 * `significant.notable` rotates `term:…:ex1`, `mistake:…:amount`, `correction:…:amount`,
 * `term_choice:…:ex1`, `register:big.size`, `term:…:ex2`, `mistake:…:significance`,
 * `correction:…:significance`, `term_choice:…:ex2`, `term:…:ex3`, … (Phase 15 §2.4). Typing
 * "significance" in a completion is the authored mistake `significant.notable:significance`.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const [, learner] = inject("learners");

const NOTABLE = "significant.notable";
const EX1 = "term:significant.notable:ex1";
const EX2 = "term:significant.notable:ex2";
const AMOUNT = "mistake:significant.notable:amount";
const SIGNIFICANCE = "mistake:significant.notable:significance";
const CHOOSE_EX2 = "term_choice:significant.notable:ex2";
const REASON = /<\/h1><p[^>]*>A mistake you’ve made more than once\.<\/p>/;
const EX2_SENTENCE =
  "Missing word in: Social media has had a … impact on how young people communicate.";

function answer(exerciseId: string, expectedReviews: number, given: string) {
  return fetch(`${BASE_URL}/api/review/answers`, {
    method: "POST",
    headers: { origin: ORIGIN, cookie: learner.cookie, "content-type": "application/json" },
    body: JSON.stringify({ senseId: NOTABLE, exerciseId, expectedReviews, answer: given }),
  });
}

async function page(path: "/practice" | "/home") {
  const response = await fetch(`${BASE_URL}${path}`, { headers: { cookie: learner.cookie } });
  expect(response.status).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}

let sql: ReturnType<typeof postgres>;
let userId = "";

async function reset() {
  await sql`delete from saved_senses where user_id = ${userId}`;
  await sql`delete from review_log where user_id = ${userId}`;
  await sql`delete from request_limits where user_id = ${userId}`;
}
const makeDue = () =>
  sql`update review_cards set due_at = now() - interval '1 minute'
      where user_id = ${userId} and sense_id = ${NOTABLE}`;
const logCount = async () =>
  Number((await sql`select count(*)::int as n from review_log where user_id = ${userId}`)[0]!.n);

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const [row] = await sql`select id from users where email = ${learner.email}`;
  userId = row!.id as string;
  await reset();
  const saved = await fetch(`${BASE_URL}/api/bank/saved/${NOTABLE}`, {
    method: "PUT",
    headers: { origin: ORIGIN, cookie: learner.cookie },
  });
  expect(saved.status).toBe(200);
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe("mistake-focused practice", () => {
  it("doesn't re-ask a mistake made once, and offers nothing before it's due", async () => {
    expect((await answer(EX1, 0, "significance")).status).toBe(200);
    await makeDue();
    const practice = await page("/practice");
    expect(practice).toMatch(/<\/h1><p[^>]*>Missed last time\.<\/p>/);
    expect(practice).toContain(AMOUNT); // the rotation's next exercise
    expect((await answer(AMOUNT, 1, "b")).status).toBe(200);
    // Right on Phase 15's three in between: the correction, choose the word (`a` "significant")
    // and which is more formal (`a` "significant").
    for (const [exerciseId, reviews, given] of [
      ["correction:significant.notable:amount", 2, "a significant number of people"],
      ["term_choice:significant.notable:ex1", 3, "a"],
      ["register:big.size", 4, "a"],
    ] as const) {
      await makeDue();
      const response = await answer(exerciseId, reviews, given);
      expect(await response.json(), exerciseId).toMatchObject({ outcome: "correct" });
    }
    await makeDue();
    const again = await answer(EX2, 5, "significance");
    expect(await again.json()).toMatchObject({ outcome: "incorrect", evidence: { times: 2 } });
    expect(await page("/practice")).toContain("Nothing is due right now");
  });

  it("re-asks it where it was last made once the meaning is due, with a neutral reason", async () => {
    await makeDue();
    const practice = await page("/practice");
    expect(practice).toMatch(/<h1[^>]*>Complete the sentence<\/h1>/);
    expect(practice).toMatch(REASON);
    expect(practice).toContain(EX2_SENTENCE);
    expect(practice).toContain(EX2);
    // Not the rotation's "Which is correct?", and the reason quotes neither version.
    expect(practice).not.toContain(SIGNIFICANCE);
    expect(practice).not.toContain("This decision is very significance.");

    const home = await page("/home");
    expect(home).toContain("1 meaning: A mistake you’ve made more than once.");
    expect(home).toContain("Recurring mistakes");
  });

  it("accepts only the re-asked exercise, checked on the server", async () => {
    const rotation = await answer(SIGNIFICANCE, 6, "a");
    expect(rotation.status).toBe(409);
    expect(await rotation.json()).toEqual({ error: "exercise_changed" });
    expect(await logCount()).toBe(6);

    const right = await answer(EX2, 6, "significant");
    expect(right.status).toBe(200);
    expect(await right.json()).toMatchObject({ outcome: "correct", evidence: null });
    expect(await logCount()).toBe(7);
  });

  it("re-asks it until it's answered correctly twice, then rotates again", async () => {
    // One correct answer since: still a recurring mistake, so re-asked when next due.
    expect(await page("/home")).toContain("Recurring mistakes");
    await makeDue();
    const practice = await page("/practice");
    expect(practice).toMatch(REASON);
    expect(practice).toContain(EX2_SENTENCE);
    expect((await answer(EX2, 7, "significant")).status).toBe(200);

    // Resolved: off Home, and the next review is the rotation's, for the rotation's reason.
    expect(await page("/home")).not.toContain("Recurring mistakes");
    await makeDue();
    const next = await page("/practice");
    expect(next).toMatch(/<\/h1><p[^>]*>Due for review\.<\/p>/);
    expect(next).not.toMatch(REASON);
    expect(next).toContain(CHOOSE_EX2);
    expect(await page("/home")).toContain("1 meaning: Due for review.");
  });
});
