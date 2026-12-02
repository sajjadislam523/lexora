import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

/**
 * Persistent, sense-level saving over HTTP against a real server and PostgreSQL — the requests
 * the save buttons make, and the pages they live on. "Refresh" is a fresh request: nothing is
 * kept anywhere but the database.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const [alice, bob] = inject("learners");

const NOTABLE = "significant.notable";
const STATISTICAL = "significant.statistical";

function change(method: "PUT" | "DELETE", senseId: string, cookie?: string) {
  return fetch(`${BASE_URL}/api/bank/saved/${senseId}`, {
    method,
    headers: { origin: ORIGIN, ...(cookie && { cookie }) },
  });
}

/** A fresh request for saved state, as the page makes after every load. */
async function savedNow(cookie: string, senses = [NOTABLE, STATISTICAL]) {
  const response = await fetch(`${BASE_URL}/api/bank/saved?senses=${senses.join(",")}`, {
    headers: { cookie },
  });
  expect(response.status).toBe(200);
  return ((await response.json()) as { saved: string[] }).saved.sort();
}

async function html(path: string, cookie?: string) {
  const response = await fetch(`${BASE_URL}${path}`, { headers: cookie ? { cookie } : {} });
  expect(response.status).toBe(200);
  return (await response.text()).replaceAll("<!-- -->", "");
}

let sql: ReturnType<typeof postgres>;
const rowCount = async () =>
  (await sql`select count(*)::int as n from saved_senses`)[0]!.n as number;

beforeAll(() => {
  sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
});

afterAll(async () => {
  await sql.end();
});

describe("saving language", () => {
  it("A: a saved sense is still saved on a fresh request", async () => {
    const response = await change("PUT", NOTABLE, alice.cookie);
    expect(await response.json()).toEqual({ senseId: NOTABLE, saved: true, review: "ready" });
    expect(await savedNow(alice.cookie)).toEqual([NOTABLE]);
    expect(await savedNow(alice.cookie)).toEqual([NOTABLE]);
  });

  it("B: an unsaved sense stays unsaved on a fresh request", async () => {
    const response = await change("DELETE", NOTABLE, alice.cookie);
    expect(await response.json()).toEqual({ senseId: NOTABLE, saved: false });
    expect(await savedNow(alice.cookie)).toEqual([]);
  });

  it("C: each meaning of significant is saved on its own", async () => {
    await change("PUT", NOTABLE, alice.cookie);
    expect(await savedNow(alice.cookie)).toEqual([NOTABLE]);
    await change("PUT", STATISTICAL, alice.cookie);
    expect(await savedNow(alice.cookie)).toEqual([NOTABLE, STATISTICAL]);
    await change("DELETE", NOTABLE, alice.cookie);
    expect(await savedNow(alice.cookie)).toEqual([STATISTICAL]);
    await change("DELETE", STATISTICAL, alice.cookie);
  });

  it("C: the page offers one save per meaning, each naming its meaning", async () => {
    const page = await html("/language/significant");
    expect(page).toContain("Each meaning is saved on its own");
    expect(page).toContain(
      'aria-label="Save “significant — having a real effect” to your language bank"',
    );
    expect(page).toContain('aria-label="Save “significant — in statistics” to your language bank"');
    expect(page).not.toContain('aria-label="Save “significant” to your language bank"');
  });

  it("C: a collocation result saves the meaning it belongs to", async () => {
    const page = await html(`/explore?q=${encodeURIComponent("collocations with significant")}`);
    expect(page).toContain(
      'aria-label="Save “significant — having a real effect” to your language bank"',
    );
  });

  it("D: a visitor can't save, and nothing is stored", async () => {
    const before = await rowCount();
    expect((await change("PUT", NOTABLE)).status).toBe(401);
    expect((await fetch(`${BASE_URL}/api/bank/saved?senses=${NOTABLE}`)).status).toBe(401);
    expect(await rowCount()).toBe(before);
  });

  it("D: language pages are identical for visitors and learners, with no saved state inside", async () => {
    await change("PUT", NOTABLE, alice.cookie);
    const [visitor, learner] = await Promise.all([
      html("/language/significant"),
      html("/language/significant", alice.cookie),
    ]);
    expect(learner).toBe(visitor);
    expect(learner).not.toContain(alice.email);
    expect(learner).not.toContain('aria-pressed="true"');
    await change("DELETE", NOTABLE, alice.cookie);
  });

  it("E: one learner's saves are invisible to and untouchable by another", async () => {
    await change("PUT", "crucial.essential", alice.cookie);
    expect(await savedNow(bob.cookie, ["crucial.essential"])).toEqual([]);

    await change("DELETE", "crucial.essential", bob.cookie);
    expect(await savedNow(alice.cookie, ["crucial.essential"])).toEqual(["crucial.essential"]);

    await change("PUT", "crucial.essential", bob.cookie);
    await change("DELETE", "crucial.essential", alice.cookie);
    expect(await savedNow(bob.cookie, ["crucial.essential"])).toEqual(["crucial.essential"]);
    expect(await savedNow(alice.cookie, ["crucial.essential"])).toEqual([]);
    await change("DELETE", "crucial.essential", bob.cookie);
  });

  it("promises visitors only what saving does: a bank and review when it's due", async () => {
    const landing = await html("/");
    expect(landing).toContain(
      "A free account saves language to your own bank and brings it back for review when it’s due.",
    );
    expect(landing).not.toContain("recall is growing");
  });

  it("answers a save with whether it is ready to review", async () => {
    const response = await change("PUT", "crucial.essential", alice.cookie);
    expect(await response.json()).toEqual({
      senseId: "crucial.essential",
      saved: true,
      review: "ready",
    });
    await change("DELETE", "crucial.essential", alice.cookie);
  });

  it("shows the learner's real saved count on the dashboard", async () => {
    await change("PUT", "important.main", alice.cookie);
    expect(await html("/home", alice.cookie)).toMatch(/href="\/bank"[^>]*>1 saved</);
    await change("DELETE", "important.main", alice.cookie);
    // An empty bank shows where to start, not a zero.
    const empty = await html("/home", alice.cookie);
    expect(empty).toContain("Start your language bank");
    expect(empty).not.toMatch(/>0 saved</);
  });

  it("gives a saved sense a review card, and removes it with the save", async () => {
    const [aliceRow] = await sql`select id from users where email = ${alice.email}`;
    const id = aliceRow!.id as string;
    const card = async () =>
      sql`select box, reviews, due_at <= now() as due from review_cards where user_id = ${id} and sense_id = ${STATISTICAL}`;

    expect((await change("PUT", STATISTICAL, alice.cookie)).status).toBe(200);
    expect(await card()).toEqual([{ box: 0, reviews: 0, due: true }]);
    await change("PUT", STATISTICAL, alice.cookie);
    expect(await card()).toHaveLength(1);

    expect((await change("DELETE", STATISTICAL, alice.cookie)).status).toBe(200);
    expect(await card()).toEqual([]);
  });

  it("limits saves and removals to 60 a minute per learner (429 after that)", async () => {
    const [bobRow] = await sql`select id from users where email = ${bob.email}`;
    const id = bobRow!.id as string;
    // Earlier tests count against this minute too: start from an empty window.
    await sql`delete from request_limits where user_id = ${id}`;
    try {
      // A burst can cross into the next minute, so allow up to two windows: the first 429 must
      // come after at least 60 successful requests.
      const statuses: number[] = [];
      for (let i = 0; i < 125 && !statuses.includes(429); i++) {
        statuses.push((await change(i % 2 === 0 ? "PUT" : "DELETE", NOTABLE, bob.cookie)).status);
      }
      const first = statuses.indexOf(429);
      expect(first).toBeGreaterThanOrEqual(60);
      expect(statuses.slice(0, first).every((status) => status === 200)).toBe(true);

      const limited = await change("PUT", NOTABLE, bob.cookie);
      expect(limited.status).toBe(429);
      expect(await limited.json()).toEqual({ error: "rate_limited" });
      expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
      // Alice's allowance is her own.
      expect((await change("PUT", NOTABLE, alice.cookie)).status).toBe(200);
      await change("DELETE", NOTABLE, alice.cookie);
    } finally {
      // Give Bob his allowance back, and leave nothing saved.
      await sql`delete from request_limits where user_id = ${id}`;
      await sql`delete from saved_senses where user_id = ${id}`;
    }
  });
});
