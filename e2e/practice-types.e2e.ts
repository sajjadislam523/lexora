import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

/**
 * Phase 15's exercise types and drills over HTTP against a production build: each new type is
 * shown on the page without its answer, checked by the answer endpoint and recorded once; a drill
 * offers only its own due meanings, and the answer must carry the focus it was shown in. Uses the
 * second E2E learner; time moves by making cards due, never by waiting; nothing is left behind.
 *
 * `significant.notable` rotates `term:…:ex1`, `mistake:…:amount` (right: b),
 * `correction:…:amount`, `term_choice:…:ex1` (a: significant, b: significance) and
 * `register:big.size` (a: significant, b: big), … (Phase 15 §2.4). `adapt-to.adjust` has only
 * preposition exercises, so its drill and default lists are the same: `preposition:…:ex1` ("to"),
 * `mistake:…:with` (right: b), `correction:…:with`, `preposition_choice:…:ex1` (a: to, b: with).
 * `benefit.noun` has collocation blanks and nothing for prepositions; `significant.notable`'s
 * `ex1` shows a collocation too, so it is in that drill as well.
 *
 * Phase 19: `consequence.result` rotates `term:…:ex1`, then `word_order:…:ex1`.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const [, learner] = inject("learners");

const NOTABLE = "significant.notable";
const ADAPT = "adapt-to.adjust";
const BENEFIT = "benefit.noun";
const CONSEQUENCE = "consequence.result";
type Focus = "prepositions" | "collocations";

function answer(
  senseId: string,
  exerciseId: string,
  expectedReviews: number,
  given: string,
  focus?: Focus,
) {
  return fetch(`${BASE_URL}/api/review/answers`, {
    method: "POST",
    headers: { origin: ORIGIN, cookie: learner.cookie, "content-type": "application/json" },
    body: JSON.stringify({ senseId, exerciseId, expectedReviews, answer: given, focus }),
  });
}

async function page(path: string) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { cookie: learner.cookie },
    redirect: "manual",
  });
  expect(response.status).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}

async function save(senseId: string) {
  const saved = await fetch(`${BASE_URL}/api/bank/saved/${senseId}`, {
    method: "PUT",
    headers: { origin: ORIGIN, cookie: learner.cookie },
  });
  expect(saved.status).toBe(200);
}

let sql: ReturnType<typeof postgres>;
let userId = "";

async function reset() {
  await sql`delete from saved_senses where user_id = ${userId}`;
  await sql`delete from review_cards where user_id = ${userId}`;
  await sql`delete from review_log where user_id = ${userId}`;
  await sql`delete from request_limits where user_id = ${userId}`;
}
/** Time moves on: every card is due again. */
const due = () =>
  sql`update review_cards set due_at = now() - interval '1 minute' where user_id = ${userId}`;
const logCount = async () =>
  Number((await sql`select count(*)::int as n from review_log where user_id = ${userId}`)[0]!.n);
/** The heading of the exercise the page shows first. */
const heading = (html: string) => /<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1];
/**
 * The exercise is on the page (its props reach the client as escaped JSON), and the page's own
 * data and markup never carry its answer key, in either form.
 */
function shownWithoutKey(html: string, exerciseId: string) {
  expect(html).toContain(exerciseId);
  // The same pattern finds a key the prompt does carry, so a leaked one would be found too.
  expect(html).toMatch(new RegExp(`\\\\?"type\\\\?":`));
  for (const secret of ["correctOption", "expected", "accepted", "mistakes"]) {
    expect(html).not.toMatch(new RegExp(`\\\\?"${secret}\\\\?":`));
  }
}

beforeAll(async () => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const [row] = await sql`select id from users where email = ${learner.email}`;
  userId = row!.id as string;
  await reset();
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe("Phase 15's exercise types", () => {
  beforeAll(async () => {
    await reset();
    await save(NOTABLE);
  });

  it("asks the first two in the rotation as before", async () => {
    expect(heading(await page("/practice"))).toBe("Complete the sentence");
    expect((await answer(NOTABLE, `term:${NOTABLE}:ex1`, 0, "significant")).status).toBe(200);
    await due();
    expect(heading(await page("/practice"))).toBe("Which is correct?");
    expect((await answer(NOTABLE, `mistake:${NOTABLE}:amount`, 1, "b")).status).toBe(200);
    await due();
  });

  it("corrects the sentence: shows the wrong version, checks the fix, and says what it was", async () => {
    const html = await page("/practice");
    expect(heading(html)).toBe("Correct the sentence");
    expect(html).toContain("a significant amount of people");
    shownWithoutKey(html, `correction:${NOTABLE}:amount`);
    expect(html).not.toContain("a significant number of people");
    const id = `correction:${NOTABLE}:amount`;
    // Unchanged, it's the authored mistake: recorded as wrong, with the fix.
    const wrong = await answer(NOTABLE, id, 2, "a significant amount of people");
    expect(wrong.status).toBe(200);
    expect(await wrong.json()).toMatchObject({
      outcome: "incorrect",
      expected: "a significant number of people",
      duplicate: false,
    });
    // The same answer again is the stored result, not a second record.
    const again = await answer(NOTABLE, id, 2, "a significant amount of people");
    expect(await again.json()).toMatchObject({ outcome: "incorrect", duplicate: true });
    expect(await logCount()).toBe(3);
    await due();
  });

  it("chooses the word by option id, and refuses an answer that isn't one", async () => {
    const html = await page("/practice");
    expect(heading(html)).toBe("Choose the word");
    shownWithoutKey(html, `term_choice:${NOTABLE}:ex1`);
    const id = `term_choice:${NOTABLE}:ex1`;
    const notAnOption = await answer(NOTABLE, id, 3, "significant");
    expect(notAnOption.status).toBe(400);
    expect(await notAnOption.json()).toEqual({ error: "invalid_answer" });
    expect(await logCount()).toBe(3);
    const right = await answer(NOTABLE, id, 3, "a");
    expect(right.status).toBe(200);
    expect(await right.json()).toMatchObject({ outcome: "correct", expected: "significant" });
    await due();
  });

  it("asks which is more formal, and explains a wrong choice with the relation's note", async () => {
    const html = await page("/practice");
    expect(heading(html)).toBe("Which is more formal?");
    shownWithoutKey(html, "register:big.size");
    const wrong = await answer(NOTABLE, "register:big.size", 4, "b");
    expect(wrong.status).toBe(200);
    const feedback = (await wrong.json()) as {
      outcome: string;
      expected: string;
      explanation: string;
    };
    expect(feedback).toMatchObject({ outcome: "incorrect", expected: "significant" });
    expect(feedback.explanation).toBeTruthy();
    // A wrong register choice is never a mistake's evidence (§7).
    const [row] = await sql`select mistake_id, answer_match from review_log
      where user_id = ${userId} and exercise_id = 'register:big.size'`;
    expect(row).toMatchObject({ mistake_id: null, answer_match: "option" });
  });
});

describe("drills", () => {
  beforeAll(async () => {
    await reset();
    await save(NOTABLE);
    await save(ADAPT);
    await save(BENEFIT);
  });

  it("offer only due meanings with an exercise of their focus", async () => {
    expect(await page("/practice")).toContain("Review 1 of 3");
    const prepositions = await page("/practice?focus=prepositions");
    expect(prepositions).toContain("Review 1 of 1");
    expect(heading(prepositions)).toBe("Type the preposition");
    expect(prepositions).toContain(`preposition:${ADAPT}:ex1`);
    // Both of the others have a blank in a collocation's example; saved first, "significant" is first.
    const collocations = await page("/practice?focus=collocations");
    expect(collocations).toContain("Review 1 of 2");
    expect(collocations).toContain("increase in the number of cyclists");
    expect(collocations).not.toContain(`preposition:${ADAPT}:ex1`);
    // Anything else is the default session.
    expect(await page("/practice?focus=grammar")).toContain("Review 1 of 3");
  });

  it("check an answer within the focus it was shown in", async () => {
    const id = `preposition:${ADAPT}:ex1`;
    const other = await answer(ADAPT, id, 0, "to", "collocations");
    expect(other.status).toBe(409);
    expect(await other.json()).toEqual({ error: "exercise_changed" });
    const collocation = await answer(BENEFIT, `term:${BENEFIT}:ex1`, 0, "benefits", "prepositions");
    expect(collocation.status).toBe(409);
    expect(await logCount()).toBe(0);
    const right = await answer(ADAPT, id, 0, "to", "prepositions");
    expect(right.status).toBe(200);
    expect(await right.json()).toMatchObject({ outcome: "correct", pattern: expect.any(String) });
  });

  it("say when nothing of their kind is due, and when it next is", async () => {
    const html = await page("/practice?focus=prepositions");
    expect(html).toContain("No preposition practice is due right now");
    expect(html).toContain("The next one is in 1 day.");
    // The other meanings are still due in the default session.
    expect(await page("/practice")).toContain("Review 1 of 2");
  });

  it("move on in their own list, to the preposition chosen from options", async () => {
    await due();
    const answers: [string, string][] = [
      [`mistake:${ADAPT}:with`, "b"],
      [`correction:${ADAPT}:with`, "Students must adapt to a new culture."],
    ];
    for (const [i, [id, given]] of answers.entries()) {
      const html = await page("/practice?focus=prepositions");
      expect(html).toContain("Review 1 of 1");
      shownWithoutKey(html, id);
      const response = await answer(ADAPT, id, i + 1, given, "prepositions");
      expect(response.status, id).toBe(200);
      expect(await response.json()).toMatchObject({ outcome: "correct" });
      await due();
    }
    const html = await page("/practice?focus=prepositions");
    expect(heading(html)).toBe("Choose the preposition");
    shownWithoutKey(html, `preposition_choice:${ADAPT}:ex1`);
    const chosen = await answer(ADAPT, `preposition_choice:${ADAPT}:ex1`, 3, "a", "prepositions");
    expect(chosen.status).toBe(200);
    expect(await chosen.json()).toMatchObject({ outcome: "correct", expected: "to" });
  });
});

describe("a drill whose list differs from the rotation", () => {
  beforeAll(async () => {
    await reset();
    await save(NOTABLE);
  });

  it("refuses an answer sent without the focus it was shown in", async () => {
    // Collocations: term ex1, term_choice ex1, … ; the default rotation: term ex1, mistake, ….
    const first = await answer(NOTABLE, `term:${NOTABLE}:ex1`, 0, "significant", "collocations");
    expect(first.status).toBe(200);
    await due();
    const id = `term_choice:${NOTABLE}:ex1`;
    shownWithoutKey(await page("/practice?focus=collocations"), id);
    expect(await page("/practice")).toContain(`mistake:${NOTABLE}:amount`);
    const noFocus = await answer(NOTABLE, id, 1, "a");
    expect(noFocus.status).toBe(409);
    expect(await noFocus.json()).toEqual({ error: "exercise_changed" });
    expect(await logCount()).toBe(1);
    const inDrill = await answer(NOTABLE, id, 1, "a", "collocations");
    expect(inDrill.status).toBe(200);
    expect(await inDrill.json()).toMatchObject({ outcome: "correct", expected: "significant" });
    expect(await logCount()).toBe(2);
  });
});

describe("putting the words in order (Phase 19)", () => {
  const id = `word_order:${CONSEQUENCE}:ex1`;
  const right = "has serious consequences for";

  beforeAll(async () => {
    await reset();
    await save(CONSEQUENCE);
    expect((await answer(CONSEQUENCE, `term:${CONSEQUENCE}:ex1`, 0, "consequences")).status).toBe(
      200,
    );
    await due();
  });

  it("shows the words without their order, and refuses other words", async () => {
    const html = await page("/practice");
    expect(heading(html)).toBe("Put the words in order");
    shownWithoutKey(html, id);
    expect(html).not.toContain(right);
    const refused = await answer(CONSEQUENCE, id, 1, "has consequences for");
    expect(await refused.json()).toMatchObject({ error: "invalid_answer" });
    expect(await logCount()).toBe(1);
  });

  it("marks another order wrong with the right one, once", async () => {
    const wrong = "serious has consequences for";
    const first = await answer(CONSEQUENCE, id, 1, wrong);
    expect(await first.json()).toMatchObject({
      outcome: "incorrect",
      match: "unrecognised",
      expected: right,
      duplicate: false,
    });
    expect(await (await answer(CONSEQUENCE, id, 1, wrong)).json()).toMatchObject({
      duplicate: true,
    });
    expect(await logCount()).toBe(2);
  });
});
