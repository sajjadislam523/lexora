import { randomInt } from "node:crypto";

import { describe, expect, inject, it } from "vitest";

/**
 * The unused social and linked-account auth routes, over HTTP against a real server: refused with
 * 404 however the path is spelled, while the routes Lexora uses keep answering. Payloads are small;
 * the point is that the body is never validated, not how large it is.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;

/** A random address in the benchmarking range (RFC 2544), so rate limits don't collide. */
const someIp = () => `198.${18 + randomInt(2)}.${randomInt(256)}.${randomInt(1, 255)}`;

const SCOPES_BODY = JSON.stringify({
  provider: "google",
  scopes: Array.from({ length: 1000 }, () => 0),
});

/** POST a path, following at most two redirects by hand, and return the final answer. */
async function finalAnswer(path: string, cookie?: string) {
  let url = `${BASE_URL}${path}`;
  const statuses: number[] = [];
  for (let hop = 0; hop < 3; hop++) {
    const response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        "x-forwarded-for": someIp(),
        ...(cookie && { cookie }),
      },
      body: SCOPES_BODY,
    });
    statuses.push(response.status);
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url).href;
      continue;
    }
    return { status: response.status, statuses, text: await response.text() };
  }
  throw new Error(`Too many redirects for ${path}: ${statuses.join(" → ")}`);
}

describe("unused social auth routes", () => {
  it("refuses social sign-in and account linking with 404, without validating the body", async () => {
    const [learner] = inject("learners");
    for (const [path, cookie] of [
      ["/api/auth/sign-in/social", undefined],
      ["/api/auth/link-social", learner.cookie],
      ["/api/auth/unlink-account", learner.cookie],
      ["/api/auth/get-access-token", learner.cookie],
      ["/api/auth/refresh-token", learner.cookie],
      ["/api/auth/account-info", learner.cookie],
    ] as const) {
      const result = await finalAnswer(path, cookie);
      expect(result.status, path).toBe(404);
      expect(result.text, path).not.toMatch(/scopes|Invalid input/);
    }
  });

  it("refuses alternate spellings of the disabled paths", async () => {
    for (const path of [
      "/api/auth/sign-in/social/",
      "/api/auth/sign-in/social?provider=google",
      "/api/auth//sign-in/social",
      "/api/auth/sign-in//social",
      "/api/auth/sign-in/Social",
      "/api/auth/sign-in%2Fsocial",
      "/api/auth/sign-in/soci%61l",
      "/api/auth/link-social/",
    ]) {
      const result = await finalAnswer(path);
      expect(result.status, `${path} (${result.statuses.join(" → ")})`).toBe(404);
      expect(result.text, path).not.toMatch(/scopes|Invalid input/);
    }
  });

  it("keeps the routes Lexora uses", async () => {
    const [learner] = inject("learners");
    const session = await fetch(`${BASE_URL}/api/auth/get-session`, {
      headers: { cookie: learner.cookie },
    });
    expect(session.status).toBe(200);
    expect(((await session.json()) as { user?: { email: string } }).user?.email).toBe(
      learner.email,
    );

    const wrongPassword = await fetch(`${BASE_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "x-forwarded-for": someIp() },
      body: JSON.stringify({ email: learner.email, password: "not-the-password" }),
    });
    expect(wrongPassword.status).toBe(401);
  });
});
