import { afterEach, describe, expect, it, vi } from "vitest";

import { startAttempt } from "@/features/writing/start-attempt";

/** What the start button tells the learner for each answer from the endpoint. */
const answer = (status: number, body: unknown = {}) =>
  vi.fn<typeof fetch>(async () => Response.json(body, { status }));

afterEach(() => vi.unstubAllGlobals());

describe("starting an attempt from the prompt page", () => {
  it("sends only the prompt's ID, and opens the attempt it started", async () => {
    const fetch = answer(201, { id: "0f8fad5b-d9cb-469f-a165-70867728950e" });
    vi.stubGlobal("fetch", fetch);
    expect(await startAttempt("task-2-remote-work")).toEqual({
      ok: true,
      href: "/writing/attempts/0f8fad5b-d9cb-469f-a165-70867728950e",
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/writing/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ promptId: "task-2-remote-work" }),
    });
  });

  it.each([
    [429, "You’re going a little fast. Try again in a moment."],
    [404, "This prompt isn’t available any more."],
    [400, "Couldn’t start your attempt. Try again."],
    [503, "Couldn’t start your attempt. Try again."],
  ])("explains a %i", async (status, error) => {
    vi.stubGlobal("fetch", answer(status, { error: "x" }));
    expect(await startAttempt("p")).toEqual({ ok: false, error });
  });

  it("offers to sign in when the session has ended", async () => {
    vi.stubGlobal("fetch", answer(401));
    expect(await startAttempt("p")).toEqual({
      ok: false,
      signedOut: true,
      error: "Your session ended. Sign in to continue.",
    });
  });

  it.each([
    ["the network is down", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a success isn't JSON", async () => new Response("<html>", { status: 200 })],
    ["a success has no attempt ID", async () => Response.json({}, { status: 201 })],
  ])("fails plainly when %s", async (_, respond) => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(respond));
    expect(await startAttempt("p")).toEqual({
      ok: false,
      error: "Couldn’t start your attempt. Try again.",
    });
  });
});
