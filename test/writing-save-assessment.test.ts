import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveAssessment } from "@/features/writing/save-assessment";

/** Saving a self-assessment from the attempt page (P10.7b): what each answer tells the learner. */
const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const BODY = {
  taskAchievementResponse: 6,
  coherenceCohesion: 7,
  lexicalResource: 5,
  grammarAccuracy: 6,
  notes: "Linking.",
};
const SAVED = {
  id: "a1",
  attemptId: ID,
  ...BODY,
  createdAt: "2026-12-20T09:00:00.000Z",
};
const NOT_SAVED = "Couldn’t save your assessment. Your choices are still here: try again.";

let respond: () => Response | Promise<Response>;
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => respond()),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("saving a self-assessment", () => {
  it("posts the ratings and notes as JSON to the attempt's assessments", async () => {
    respond = () => Response.json(SAVED, { status: 201 });
    await saveAssessment(ID, BODY);
    const [url, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(url).toBe(`/api/writing/attempts/${ID}/assessments`);
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(init?.body as string)).toEqual(BODY);
  });

  it("gives back the saved assessment from the server's own answer", async () => {
    respond = () => Response.json(SAVED, { status: 201 });
    expect(await saveAssessment(ID, BODY)).toEqual({
      ok: true,
      assessment: {
        id: "a1",
        ratings: {
          taskAchievementResponse: 6,
          coherenceCohesion: 7,
          lexicalResource: 5,
          grammarAccuracy: 6,
        },
        notes: "Linking.",
        createdAt: "2026-12-20T09:00:00.000Z",
      },
    });
  });

  it.each([
    ["a 201 that isn't an assessment", () => new Response("<html>Wi-Fi</html>", { status: 201 })],
    ["a refused body", () => Response.json({ error: "invalid_request" }, { status: 400 })],
    ["an outage", () => Response.json({ error: "unavailable" }, { status: 503 })],
    ["a 404 that isn't ours", () => new Response("Not found", { status: 404 })],
    [
      "no answer",
      () => {
        throw new TypeError("offline");
      },
    ],
  ])("keeps the choices after %s", async (_, answer) => {
    respond = answer;
    expect(await saveAssessment(ID, BODY)).toEqual({ ok: false, error: NOT_SAVED });
  });

  it("says when the session ended, or the learner is going too fast", async () => {
    respond = () => Response.json({ error: "unauthenticated" }, { status: 401 });
    expect(await saveAssessment(ID, BODY)).toEqual({
      ok: false,
      signedOut: true,
      error: "Your session ended. Sign in to continue.",
    });
    respond = () => Response.json({ error: "rate_limited" }, { status: 429 });
    expect(await saveAssessment(ID, BODY)).toEqual({
      ok: false,
      error: "You’re going a little fast. Try again in a moment.",
    });
  });

  it("says the attempt may have been deleted when the server can't find it", async () => {
    respond = () => Response.json({ error: "not_found" }, { status: 404 });
    expect(await saveAssessment(ID, BODY)).toEqual({
      ok: false,
      error: "This attempt may have been deleted. Reload the page to check.",
    });
  });
});
