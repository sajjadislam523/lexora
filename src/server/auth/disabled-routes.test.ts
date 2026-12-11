import { describe, expect, it } from "vitest";

/**
 * The unused social and linked-account routes, through Better Auth's real HTTP handler. A disabled
 * route answers 404 before Better Auth touches the database, so this needs only the environment,
 * not a running PostgreSQL. The routes Lexora uses are checked over HTTP in
 * auth-routes.integration.test.ts and, against a production build, in e2e/auth-routes.e2e.ts.
 */
const hasEnv = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

/** The shape that made `/sign-in/social` expensive, kept small: 1,000 invalid scopes. */
const SCOPES_PAYLOAD = { provider: "google", scopes: Array.from({ length: 1000 }, () => 0) };

/** A JSON body that counts reads: `pull` runs only when something consumes the stream. */
function countedBody(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const reads = { count: 0 };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        reads.count += 1;
        controller.enqueue(bytes);
        controller.close();
      },
    },
    { highWaterMark: 0 },
  );
  return { stream, reads };
}

describe.skipIf(!hasEnv)("disabled Better Auth routes", () => {
  async function load() {
    return import("@/server/auth/auth");
  }

  async function send(path: string, method = "POST") {
    const { auth } = await load();
    const { stream, reads } = countedBody(SCOPES_PAYLOAD);
    const hasBody = method !== "GET" && method !== "HEAD";
    const response = await auth.handler(
      new Request(`${ORIGIN}${path}`, {
        method,
        headers: { "content-type": "application/json", origin: ORIGIN },
        ...(hasBody ? { body: stream, duplex: "half" } : {}),
      } as RequestInit),
    );
    return { status: response.status, text: await response.text(), reads: reads.count };
  }

  it("lists exactly the social and linked-account routes, and none Lexora uses", async () => {
    const { DISABLED_AUTH_PATHS } = await load();
    expect([...DISABLED_AUTH_PATHS].sort()).toEqual(
      [
        "/account-info",
        "/get-access-token",
        "/link-social",
        "/refresh-token",
        "/sign-in/social",
        "/unlink-account",
      ].sort(),
    );
    for (const used of [
      "/sign-up/email",
      "/sign-in/email",
      "/sign-out",
      "/get-session",
      "/list-sessions",
      "/list-accounts",
      "/update-user",
      "/verify-email",
      "/send-verification-email",
      "/request-password-reset",
      "/reset-password",
    ]) {
      expect(DISABLED_AUTH_PATHS).not.toContain(used);
    }
  });

  it("refuses a signed-out social sign-in with 404 and never reads the body", async () => {
    const result = await send("/api/auth/sign-in/social");
    expect(result.status).toBe(404);
    expect(result.reads).toBe(0);
    expect(result.text).not.toMatch(/scopes|Invalid input/);
  });

  it("refuses social account linking with 404 and never reads the body", async () => {
    const result = await send("/api/auth/link-social");
    expect(result.status).toBe(404);
    expect(result.reads).toBe(0);
  });

  it("refuses every disabled route with 404 before reading the body", async () => {
    const { DISABLED_AUTH_PATHS } = await load();
    for (const path of DISABLED_AUTH_PATHS) {
      for (const method of ["POST", "GET"]) {
        const result = await send(`/api/auth${path}`, method);
        expect(result.status, `${method} ${path}`).toBe(404);
        expect(result.reads, `${method} ${path}`).toBe(0);
      }
    }
  });

  it("refuses alternate spellings of the disabled paths before reading the body", async () => {
    const variants = [
      "/api/auth/sign-in/social/",
      "/api/auth/sign-in/social//",
      "/api/auth/sign-in/social?provider=google",
      "/api/auth/sign-in/./social",
      "/api/auth/sign-in/x/../social",
      "/api/auth//sign-in/social",
      "/api/auth/sign-in//social",
      "/api/auth/sign-in/Social",
      "/api/auth/SIGN-IN/SOCIAL",
      "/api/auth/sign-in%2Fsocial",
      "/api/auth/sign-in/soci%61l",
      "/api/auth/link-social/",
      "/api/auth/link-social?x=1",
      "/api/auth/Link-Social",
    ];
    for (const path of variants) {
      for (const method of ["POST", "PUT"]) {
        const result = await send(path, method);
        expect(result.status, `${method} ${path}`).toBe(404);
        expect(result.reads, `${method} ${path}`).toBe(0);
      }
    }
  });
});
